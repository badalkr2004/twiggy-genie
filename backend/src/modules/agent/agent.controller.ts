import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/errors.js';
import { chat } from './agent.service.js';
import { conversationsService } from './conversations.service.js';

const chatInput = z.object({
  conversationId: z.string().optional(),
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).min(1).max(50),
  pending: z.object({ confirmationId: z.string(), askedTwice: z.boolean().optional() }).nullish(),
});

/** Streams one JSON event per line and persists conversation history. */
export const postChat: RequestHandler = async (req, res) => {
  const input = chatInput.parse(req.body);
  const lastUserMsg = input.messages.filter(m => m.role === 'user').at(-1)?.content ?? '';
  const conv = await conversationsService.ensure(res.locals.user.userId, input.conversationId, lastUserMsg);
  await conversationsService.append(conv.id, 'user', lastUserMsg);

  res.setHeader('content-type', 'application/x-ndjson');
  let lastReply = '';
  const emit = (event: object) => {
    const e = event as { type?: string; text?: string };
    if (e.type === 'reply' && e.text) lastReply = e.text;
    res.write(JSON.stringify(event) + '\n');
  };
  emit({ type: 'conversation', id: conv.id, title: conv.title });

  try {
    await chat(res.locals.user, input, emit);
  } catch (error) {
    if (!(error instanceof AppError)) console.error(error);
    emit({ type: 'reply', text: error instanceof AppError ? error.message : 'Something went wrong.' });
  }
  if (lastReply) {
    await conversationsService.append(conv.id, 'assistant', lastReply);
  }
  res.end();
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
