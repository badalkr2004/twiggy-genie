import { Router } from 'express';
import { env } from '../../config/env.js';
import { requireUser } from '../../shared/auth.middleware.js';
import { rateLimit } from '../../shared/rate-limit.js';
import { deleteConversation, getConversation, listConversations, postChat } from './agent.controller.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const chatBurstLimiter = rateLimit({
  name: 'chat-burst',
  max: 10,
  windowMs: 60_000,
});
const chatUserDailyLimiter = rateLimit({
  name: 'chat-user-daily',
  max: env.CHAT_DAILY_LIMIT,
  windowMs: DAY_MS,
  message: `Daily chat limit reached (${env.CHAT_DAILY_LIMIT} messages/day). Please try again tomorrow.`,
});
const chatGlobalDailyLimiter = rateLimit({
  name: 'chat-global-daily',
  max: env.CHAT_GLOBAL_DAILY_LIMIT,
  windowMs: DAY_MS,
  global: true,
  message: 'Global daily demo limit reached. You can still browse menus, cart, and /mcp directly.',
});

export const agentRoutes = Router()
  .post('/chat', requireUser, chatBurstLimiter, chatUserDailyLimiter, chatGlobalDailyLimiter, postChat)
  .get('/conversations', requireUser, listConversations)
  .get('/conversations/:id', requireUser, getConversation)
  .delete('/conversations/:id', requireUser, deleteConversation);
