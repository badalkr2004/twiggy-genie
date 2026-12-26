import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import * as c from './orders.controller.js';

export const ordersRoutes = Router()
  .get('/orders', requireUser, c.list)
  .post('/orders/preview', requireUser, c.preview)
  .post('/orders', requireUser, c.place)
  .get('/orders/:id', requireUser, c.track)
  .get('/orders/:id/stream', requireUser, c.stream)
  .post('/orders/:id/cancel', requireUser, c.cancel)
  .post('/orders/:id/reorder', requireUser, c.reorder);
