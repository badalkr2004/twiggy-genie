import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import { rateLimit } from '../../shared/rate-limit.js';
import { deleteConversation, getConversation, listConversations, postChat } from './agent.controller.js';

const chatLimiter = rateLimit({ name: 'chat', max: 40, windowMs: 60_000 });

export const agentRoutes = Router()
  .post('/chat', requireUser, chatLimiter, postChat)
  .get('/conversations', requireUser, listConversations)
  .get('/conversations/:id', requireUser, getConversation)
  .delete('/conversations/:id', requireUser, deleteConversation);
