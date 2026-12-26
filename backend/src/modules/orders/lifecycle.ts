const STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const STAGE_MS = 30_000; // simulator: one stage every 30 seconds

export function statusOf(order: { createdAt: Date; cancelledAt: Date | null }) {
  if (order.cancelledAt) return 'CANCELLED';
  const step = Math.floor((Date.now() - order.createdAt.getTime()) / STAGE_MS);
  return STAGES[Math.max(0, Math.min(step, STAGES.length - 1))];
}
export const isCancellable = (status: string) => ['PLACED', 'ACCEPTED', 'PREPARING'].includes(status);
