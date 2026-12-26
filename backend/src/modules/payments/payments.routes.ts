import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import * as c from './payments.controller.js';

export const paymentsRoutes = Router()
  .get('/payments/config', requireUser, c.getConfig)
  .get('/payments', requireUser, c.list)
  .post('/payments/razorpay/order', requireUser, c.createOrder)
  .post('/payments/razorpay/verify', requireUser, c.verify)
  .post('/payments/razorpay/webhook', c.webhook);
