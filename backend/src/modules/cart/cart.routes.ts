import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import * as c from './cart.controller.js';

export const cartRoutes = Router()
  .get('/cart', requireUser, c.view)
  .put('/cart/items', requireUser, c.setItem)
  .delete('/cart', requireUser, c.clear);
