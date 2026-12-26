import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';

export const securityHeaders: RequestHandler = (req, res, next) => {
  const requestId = (req.headers['x-request-id'] as string) || randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.setHeader('permissions-policy', 'camera=(), microphone=(self), geolocation=()');

  const origin = req.headers.origin;
  if (origin) {
    const allowed = env.CORS_ORIGIN
      ? env.CORS_ORIGIN.split(',').map(s => s.trim())
      : env.NODE_ENV !== 'production'
        ? [origin]
        : [];
    if (allowed.includes('*') || allowed.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('access-control-allow-credentials', 'true');
      res.setHeader('access-control-allow-headers', 'authorization, content-type, x-request-id, x-eval-key, idempotency-key');
      res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
  }
  if (req.method === 'OPTIONS') return void res.status(204).end();
  next();
};
