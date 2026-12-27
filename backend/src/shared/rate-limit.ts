import type { RequestHandler } from 'express';
import { AppError } from './errors.js';

type Bucket = { count: number; resetAt: number };

/**
 * Simple in-memory sliding-window rate limiter keyed by IP + optional user.
 * Swap the backing Map for Redis when scaling to multiple API instances.
 */
export function rateLimit(options: {
  name: string;
  max: number;
  windowMs: number;
  global?: boolean;
  message?: string;
}): RequestHandler {
  const buckets = new Map<string, Bucket>();

  return (req, res, next) => {
    const now = Date.now();
    const userId = res.locals.user?.userId;
    const key = options.global
      ? `${options.name}:global`
      : `${options.name}:${userId ?? req.ip ?? 'unknown'}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('x-ratelimit-limit', String(options.max));
      res.setHeader('x-ratelimit-remaining', String(options.max - 1));
      return next();
    }

    if (existing.count >= options.max) {
      const retryAfter = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('retry-after', String(Math.max(1, retryAfter)));
      return next(
        new AppError(
          429,
          options.message ?? `too many requests; retry in ${retryAfter}s`,
        ),
      );
    }

    existing.count += 1;
    res.setHeader('x-ratelimit-limit', String(options.max));
    res.setHeader('x-ratelimit-remaining', String(options.max - existing.count));
    return next();
  };
}
