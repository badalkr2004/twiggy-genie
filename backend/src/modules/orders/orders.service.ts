import { createHash, randomUUID } from 'node:crypto';
import { auditService } from '../../shared/audit.js';
import { AppError } from '../../shared/errors.js';
import type { Diner } from '../../guardrails/index.js';
import { buildBill, cartService } from '../cart/cart.service.js';
import { paymentsRepository } from '../payments/payments.repository.js';
import { ordersRepository } from './orders.repository.js';
import { isCancellable, statusOf } from './lifecycle.js';

const TTL_MS = 5 * 60_000;
const STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const fingerprint = (diner: Diner, items: { dishId: string; price: number; qty: number }[]) =>
  createHash('sha256')
    .update(JSON.stringify([
      items.map(i => [i.dishId, i.price, i.qty]),
      diner.diet,
      [...diner.allergens].sort(),
      diner.city,
    ]))
    .digest('hex');

export const ordersService = {
  async preview(diner: Diner) {
    await cartService.assertValid(diner);
    const cart = await cartService.view(diner);
    const confirmationId = randomUUID();
    const expiresAt = new Date(Date.now() + TTL_MS);
    await ordersRepository.saveConfirmation({
      id: confirmationId,
      userId: diner.userId,
      cartHash: fingerprint(diner, cart.items),
      total: cart.total,
      expiresAt,
    });
    await auditService.record(diner.userId, 'order.preview_created', {
      confirmationId,
      total: cart.total,
      itemCount: cart.items.length,
      needsExtraConfirmation: cart.needsExtraConfirmation,
    });
    return { ...cart, confirmationId, expiresAt };
  },

  async confirmHighValuePrompt(diner: Diner, confirmationId: string) {
    const updated = await ordersRepository.markAskedTwice(diner.userId, confirmationId);
    if (!updated) throw new AppError(409, 'invalid or expired confirmation; preview the order again');
    await auditService.record(diner.userId, 'order.high_value_stepup', { confirmationId, total: updated.total });
    return updated;
  },

  async isHighValueConfirmed(diner: Diner, confirmationId: string) {
    const row = await ordersRepository.findConfirmation(diner.userId, confirmationId);
    return Boolean(row?.askedTwiceAt);
  },

  async place(diner: Diner, confirmationId: string, confirmHighValue = false) {
    await cartService.assertValid(diner);
    const cart = await cartService.view(diner);
    if (cart.needsExtraConfirmation && !confirmHighValue) {
      throw new AppError(422, 'total is above ₹2,000: ask the user again, then set confirmHighValue');
    }
    const orderId = randomUUID();
    const placed = await ordersRepository.place(
      diner.userId, confirmationId, fingerprint(diner, cart.items), orderId, cart.total, cart.items,
    );
    if (!placed) throw new AppError(409, 'invalid or expired confirmation; preview the order again');
    await auditService.record(diner.userId, 'order.placed', {
      orderId,
      total: cart.total,
      itemCount: cart.items.length,
    });
    return this.track(diner, orderId);
  },

  async list(diner: Diner) {
    const rows = await ordersRepository.list(diner.userId);
    return rows.map(({ order, items }) => {
      const status = statusOf(order);
      return {
        orderId: order.id,
        total: order.total,
        status,
        cancellable: isCancellable(status),
        createdAt: order.createdAt,
        cancelledAt: order.cancelledAt,
        items: items.map(i => ({ dishId: i.dishId, name: i.name, price: i.price, qty: i.qty })),
        bill: buildBill(order.total),
      };
    });
  },

  async track(diner: Diner, orderId: string) {
    const order = await ordersRepository.find(diner.userId, orderId);
    if (!order) throw new AppError(404, 'order not found');
    const items = await ordersRepository.findItems(orderId);
    const status = statusOf(order);
    const currentIdx = status === 'CANCELLED' ? -1 : STAGES.indexOf(status);
    return {
      orderId,
      total: order.total,
      status,
      cancellable: isCancellable(status),
      createdAt: order.createdAt,
      cancelledAt: order.cancelledAt,
      items: items.map(i => ({ dishId: i.dishId, name: i.name, price: i.price, qty: i.qty })),
      bill: buildBill(order.total),
      timeline: STAGES.map((stage, idx) => ({
        stage,
        done: status !== 'CANCELLED' && idx <= currentIdx,
        current: stage === status,
      })),
    };
  },

  async cancel(diner: Diner, orderId: string) {
    const { status } = await this.track(diner, orderId);
    if (!isCancellable(status)) throw new AppError(409, 'order can no longer be cancelled');
    const updated = await ordersRepository.cancel(diner.userId, orderId);
    if (!updated) throw new AppError(409, 'order is already cancelled');
    const refunded = await paymentsRepository.markRefundedByOrder(orderId);
    if (refunded) {
      await auditService.record(diner.userId, 'payment.refunded', {
        orderId,
        paymentId: refunded.id,
        amountPaise: refunded.amount,
      });
    }
    await auditService.record(diner.userId, 'order.cancelled', { orderId, previousStatus: status });
    return this.track(diner, orderId);
  },

  async reorder(diner: Diner, orderId: string) {
    const order = await ordersRepository.find(diner.userId, orderId);
    if (!order) throw new AppError(404, 'order not found');
    const items = await ordersRepository.findItems(orderId);
    await cartService.clear(diner);
    const skipped: { dishId: string; name: string; reason: string }[] = [];
    for (const item of items) {
      try {
        await cartService.setItem(diner, item.dishId, item.qty);
      } catch (err) {
        skipped.push({ dishId: item.dishId, name: item.name, reason: (err as Error).message });
      }
    }
    await auditService.record(diner.userId, 'order.reordered', { orderId, skippedCount: skipped.length });
    return { cart: await cartService.view(diner), skipped };
  },
};
