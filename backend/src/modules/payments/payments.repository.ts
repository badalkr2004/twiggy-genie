import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { payments } from '../../db/schema.js';

export const paymentsRepository = {
  async create(row: typeof payments.$inferInsert) {
    const [inserted] = await db.insert(payments).values(row).returning();
    return inserted;
  },
  async findByProviderOrderId(providerOrderId: string) {
    const [row] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerOrderId, providerOrderId));
    return row;
  },
  async findForUserByProviderOrder(userId: string, providerOrderId: string) {
    const [row] = await db
      .select()
      .from(payments)
      .where(and(eq(payments.userId, userId), eq(payments.providerOrderId, providerOrderId)));
    return row;
  },
  async markPaid(id: string, providerPaymentId: string, orderId?: string) {
    const [updated] = await db
      .update(payments)
      .set({
        providerPaymentId,
        orderId: orderId ?? undefined,
        status: 'PAID',
        updatedAt: new Date(),
      })
      .where(eq(payments.id, id))
      .returning();
    return updated;
  },
  async markFailed(providerOrderId: string) {
    const [updated] = await db
      .update(payments)
      .set({ status: 'FAILED', updatedAt: new Date() })
      .where(eq(payments.providerOrderId, providerOrderId))
      .returning();
    return updated;
  },
  async markRefundedByOrder(orderId: string) {
    const [updated] = await db
      .update(payments)
      .set({ status: 'REFUNDED', updatedAt: new Date() })
      .where(and(eq(payments.orderId, orderId), eq(payments.status, 'PAID')))
      .returning();
    return updated;
  },
  listForUser(userId: string, limit = 30) {
    return db
      .select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(limit);
  },
};
