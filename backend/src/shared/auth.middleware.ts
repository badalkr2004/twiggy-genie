import type { RequestHandler } from 'express';
import { authService } from '../modules/auth/auth.service.js';

export const requireUser: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /i, '').trim() ?? '';
  res.locals.token = token;
  res.locals.user = await authService.authenticate(token);
  next();
};
