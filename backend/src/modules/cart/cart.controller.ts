import type { RequestHandler } from 'express';
import { z } from 'zod';
import { cartService } from './cart.service.js';

const itemInput = z.object({ dishId: z.string(), qty: z.number().int().min(0).max(50) });

export const view: RequestHandler = async (_req, res) => {
  res.json(await cartService.view(res.locals.user));
};
export const setItem: RequestHandler = async (req, res) => {
  const { dishId, qty } = itemInput.parse(req.body);
  res.json(await cartService.setItem(res.locals.user, dishId, qty));
};
export const clear: RequestHandler = async (_req, res) => {
  res.json(await cartService.clear(res.locals.user));
};
