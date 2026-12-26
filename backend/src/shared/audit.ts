import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { auditEvents } from '../db/schema.js';

export const auditService = {
  async record(userId: string | null, action: string, metadata: Record<string, unknown> = {}) {
    try {
      await db.insert(auditEvents).values({
        id: randomUUID(),
        userId,
        action,
        metadata,
      });
    } catch {
      // Never break the user flow if audit persistence fails transiently.
    }
  },
  listForUser(userId: string, limit = 50) {
    return db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.userId, userId))
      .orderBy(desc(auditEvents.createdAt))
      .limit(limit);
  },
};
