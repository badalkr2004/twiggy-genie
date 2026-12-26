import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { conversationMessages, conversations } from '../../db/schema.js';
import { AppError } from '../../shared/errors.js';

export const conversationsService = {
  async ensure(userId: string, conversationId: string | undefined, firstUserMessage: string) {
    if (conversationId) {
      const [existing] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));
      if (existing) return existing;
    }
    const id = randomUUID();
    const title = firstUserMessage.trim().slice(0, 60) || 'New conversation';
    const [created] = await db
      .insert(conversations)
      .values({ id, userId, title })
      .returning();
    return created;
  },
  async append(conversationId: string, role: 'user' | 'assistant', content: string) {
    await db.insert(conversationMessages).values({
      id: randomUUID(),
      conversationId,
      role,
      content,
    });
    await db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
  },
  list(userId: string, limit = 25) {
    return db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt))
      .limit(limit);
  },
  async get(userId: string, conversationId: string) {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));
    if (!conv) throw new AppError(404, 'conversation not found');
    const messages = await db
      .select({ role: conversationMessages.role, content: conversationMessages.content, createdAt: conversationMessages.createdAt })
      .from(conversationMessages)
      .where(eq(conversationMessages.conversationId, conversationId))
      .orderBy(asc(conversationMessages.createdAt));
    return { ...conv, messages };
  },
  async remove(userId: string, conversationId: string) {
    const [deleted] = await db
      .delete(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
      .returning();
    if (!deleted) throw new AppError(404, 'conversation not found');
    return { ok: true };
  },
};
