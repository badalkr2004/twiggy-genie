import { readFileSync, existsSync } from 'node:fs';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { auditEvents, conversations, orders, payments, restaurants, users } from '../../db/schema.js';

export const adminService = {
  async overview() {
    const [
      [userCount],
      [orderStats],
      [restCount],
      [convCount],
      [guardrailBlocks],
      [paidStats],
      recentAudit,
      recentPayments,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db
        .select({
          count: sql<number>`count(*)::int`,
          gmv: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
        })
        .from(orders),
      db.select({ count: sql<number>`count(*)::int` }).from(restaurants),
      db.select({ count: sql<number>`count(*)::int` }).from(conversations),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditEvents)
        .where(eq(auditEvents.action, 'guardrail.cart_blocked')),
      db
        .select({
          paidCount: sql<number>`count(*) filter (where ${payments.status} = 'PAID')::int`,
          refundedCount: sql<number>`count(*) filter (where ${payments.status} = 'REFUNDED')::int`,
          paidAmountPaise: sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.status} = 'PAID'), 0)::int`,
        })
        .from(payments),
      db.select().from(auditEvents).orderBy(desc(auditEvents.createdAt)).limit(20),
      db.select().from(payments).orderBy(desc(payments.createdAt)).limit(15),
    ]);

    return {
      kpis: {
        users: Number(userCount?.count ?? 0),
        restaurants: Number(restCount?.count ?? 0),
        orders: Number(orderStats?.count ?? 0),
        gmv: Number(orderStats?.gmv ?? 0),
        conversations: Number(convCount?.count ?? 0),
        guardrailBlocks: Number(guardrailBlocks?.count ?? 0),
        paidPayments: Number(paidStats?.paidCount ?? 0),
        refundedPayments: Number(paidStats?.refundedCount ?? 0),
        paidRevenue: Math.round(Number(paidStats?.paidAmountPaise ?? 0) / 100),
      },
      recentAudit,
      recentPayments,
    };
  },

  evals() {
    const path = 'evals/RESULTS.md';
    if (!existsSync(path)) {
      return { available: false, raw: null };
    }
    return { available: true, raw: readFileSync(path, 'utf8') };
  },
};
