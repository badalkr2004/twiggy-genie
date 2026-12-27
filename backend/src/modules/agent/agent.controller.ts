import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { ChatBlock, StoredRestaurantCard } from '../../db/schema.js';
import { AppError } from '../../shared/errors.js';
import { chat } from './agent.service.js';
import { conversationsService } from './conversations.service.js';

const chatInput = z.object({
  conversationId: z.string().optional(),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).min(1).max(50),
  pending: z.object({ confirmationId: z.string(), askedTwice: z.boolean().optional() }).nullish(),
});

/** Shrink restaurant payloads to only the fields rendered in chat cards (keeps JSONB lean & fast). */
function compactRestaurants(raw: unknown[]): StoredRestaurantCard[] {
  return raw.slice(0, 4).map((item) => {
    const r = item as { id: string; name: string; dishes?: Record<string, unknown>[] };
    return {
      id: r.id,
      name: r.name,
      dishes: (r.dishes ?? []).slice(0, 2).map((d) => ({
        id: d.id as string,
        restaurantId: (d.restaurantId as string) ?? r.id,
        restaurantName: (d.restaurantName as string) ?? r.name,
        name: d.name as string,
        imageUrl: (d.imageUrl as string | null | undefined) ?? null,
        vegType: d.vegType as 'veg' | 'egg' | 'nonveg',
        jainFriendly: Boolean(d.jainFriendly),
        spiceLevel: Number(d.spiceLevel ?? 1),
        price: Number(d.price ?? 0),
        rating: Number(d.rating ?? 0),
        etaMinutes: typeof d.etaMinutes === 'number' ? d.etaMinutes : undefined,
      })),
    };
  });
}

/** Streams one JSON event per line and persists conversation history + rich UI blocks. */
export const postChat: RequestHandler = async (req, res) => {
  const input = chatInput.parse(req.body);
  const lastUserMsg = input.messages.filter(m => m.role === 'user').at(-1)?.content ?? '';
  const conv = await conversationsService.ensure(res.locals.user.userId, input.conversationId, lastUserMsg);
  await conversationsService.append(conv.id, 'user', lastUserMsg);

  res.setHeader('content-type', 'application/x-ndjson');
  const ac = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) ac.abort();
  };
  req.on('close', onClose);
  res.on('close', onClose);

  let lastReply = '';
  const blocks: ChatBlock[] = [];
  const emit = (event: object) => {
    if (ac.signal.aborted || res.writableEnded) return;
    const e = event as {
      type?: string;
      text?: string;
      restaurants?: unknown[];
      preview?: Record<string, unknown>;
      order?: Record<string, unknown>;
    };
    if (e.type === 'reply' && e.text) {
      lastReply = e.text;
    } else if (e.type === 'restaurants' && e.restaurants?.length) {
      blocks.push({ kind: 'restaurants', restaurants: compactRestaurants(e.restaurants) });
    } else if (e.type === 'preview' && e.preview) {
      blocks.push({ kind: 'preview', preview: e.preview });
    } else if (e.type === 'order' && e.order) {
      blocks.push({ kind: 'order', order: e.order });
    }
    res.write(JSON.stringify(event) + '\n');
  };
  emit({ type: 'conversation', id: conv.id, title: conv.title });

  try {
    await chat(res.locals.user, input, emit, undefined, ac.signal);
  } catch (error) {
    if (!ac.signal.aborted) {
      if (!(error instanceof AppError)) console.error(error);
      emit({ type: 'reply', text: error instanceof AppError ? error.message : 'Something went wrong.' });
    }
  } finally {
    req.off('close', onClose);
    res.off('close', onClose);
  }
  if (lastReply || blocks.length > 0) {
    await conversationsService.append(conv.id, 'assistant', lastReply, blocks);
  }
  if (!res.writableEnded) res.end();
};

export const listConversations: RequestHandler = async (_req, res) => {
  res.json(await conversationsService.list(res.locals.user.userId));
};

export const getConversation: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await conversationsService.get(res.locals.user.userId, req.params.id));
};

export const deleteConversation: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await conversationsService.remove(res.locals.user.userId, req.params.id));
};
