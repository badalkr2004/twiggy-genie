import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ordersService } from './orders.service.js';

const placeInput = z.object({ confirmationId: z.string(), confirmHighValue: z.boolean().optional() });
type ById = RequestHandler<{ id: string }>;

export const list: RequestHandler = async (_req, res) => {
  res.json(await ordersService.list(res.locals.user));
};
export const preview: RequestHandler = async (_req, res) => {
  res.json(await ordersService.preview(res.locals.user));
};
export const place: RequestHandler = async (req, res) => {
  const { confirmationId, confirmHighValue } = placeInput.parse(req.body);
  res.status(201).json(await ordersService.place(res.locals.user, confirmationId, confirmHighValue));
};
export const track: ById = async (req, res) => {
  res.json(await ordersService.track(res.locals.user, req.params.id));
};
export const cancel: ById = async (req, res) => {
  res.json(await ordersService.cancel(res.locals.user, req.params.id));
};
export const reorder: ById = async (req, res) => {
  res.json(await ordersService.reorder(res.locals.user, req.params.id));
};
export const stream: ById = async (req, res) => {
  const initial = await ordersService.track(res.locals.user, req.params.id);
  res.setHeader('content-type', 'text/event-stream');
  res.setHeader('cache-control', 'no-cache');
  res.setHeader('connection', 'keep-alive');
  res.flushHeaders?.();

  const send = (payload: object) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  send(initial);
  if (initial.status === 'DELIVERED' || initial.status === 'CANCELLED') {
    return void res.end();
  }

  const timer = setInterval(async () => {
    try {
      const next = await ordersService.track(res.locals.user, req.params.id);
      send(next);
      if (next.status === 'DELIVERED' || next.status === 'CANCELLED') {
        clearInterval(timer);
        res.end();
      }
    } catch {
      clearInterval(timer);
      res.end();
    }
  }, 5000);

  req.on('close', () => clearInterval(timer));
};
