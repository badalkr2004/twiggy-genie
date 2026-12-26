import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import { rateLimit } from '../../shared/rate-limit.js';
import * as c from './auth.controller.js';

const authLimiter = rateLimit({ name: 'auth', max: 30, windowMs: 60_000 });

export const authRoutes = Router()
  .post('/eval/token', authLimiter, c.createEvalToken)
  .post('/auth/signup', authLimiter, c.signup)
  .post('/auth/login', authLimiter, c.login)
  .post('/auth/logout', requireUser, c.logout)
  .post('/auth/logout-all', requireUser, c.logoutAll)
  .get('/auth/sessions', requireUser, c.listSessions)
  .get('/profile', requireUser, c.getProfile)
  .put('/profile', requireUser, c.updateProfile)
  .get('/addresses', requireUser, c.listAddresses)
  .post('/addresses', requireUser, c.addAddress)
  .put('/addresses/:id/default', requireUser, c.setDefaultAddress)
  .delete('/addresses/:id', requireUser, c.deleteAddress)
  .get('/audit', requireUser, c.listAudit);
