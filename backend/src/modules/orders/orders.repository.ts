import { and, desc, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { cartItems, confirmations, orderItems, orders } from '../../db/schema.js';

type Line = { dishId: string; name: string; price: number; qty: number };

export const ordersRepository = {
  saveConfirmation(row: typeof confirmations.$inferInsert) {
    return db.insert(confirmations).values(row);
  },
  async findConfirmation(userId: string, confirmationId: string) {
    const [row] = await db
      .select()
      .from(confirmations)
      .where(and(eq(confirmations.id, confirmationId), eq(confirmations.userId, userId)));
    return row;
  },
  async markAskedTwice(userId: string, confirmationId: string) {
    const [row] = await db
      .update(confirmations)
      .set({ askedTwiceAt: new Date() })
      .where(
        and(
          eq(confirmations.id, confirmationId),
          eq(confirmations.userId, userId),
          isNull(confirmations.usedAt),
          gt(confirmations.expiresAt, new Date()),
        ),
      )
      .returning();
    return row;
  },
  /** Consumes the confirmation and creates the order atomically, so one id places one order. */
  place(userId: string, confirmationId: string, cartHash: string, orderId: string, total: number, lines: Line[]) {
    return db.transaction(async tx => {
      const used = await tx.update(confirmations).set({ usedAt: new Date() })
        .where(and(
          eq(confirmations.id, confirmationId),
          eq(confirmations.userId, userId),
          eq(confirmations.cartHash, cartHash),
          isNull(confirmations.usedAt),
          gt(confirmations.expiresAt, new Date()),
        ))
        .returning();
      if (!used.length) return false;
      await tx.insert(orders).values({ id: orderId, userId, total });
      await tx.insert(orderItems).values(lines.map(l => ({ ...l, orderId })));
      await tx.delete(cartItems).where(eq(cartItems.userId, userId));
      return true;
    });
  },
  async find(userId: string, orderId: string) {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.userId, userId)));
    return order;
  },
  findItems(orderId: string) {
    return db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  },
  async list(userId: string, limit = 30) {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt))
      .limit(limit);
    if (!rows.length) return [];
    const items = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, rows.map(r => r.id)));
    const byOrder = new Map<string, typeof items>();
    for (const item of items) {
      const list = byOrder.get(item.orderId) ?? [];
      list.push(item);
      byOrder.set(item.orderId, list);
    }
    return rows.map(order => ({ order, items: byOrder.get(order.id) ?? [] }));
  },
  async cancel(userId: string, orderId: string) {
    const [updated] = await db
      .update(orders)
      .set({ cancelledAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId), isNull(orders.cancelledAt)))
      .returning();
    return updated;
  },
};
