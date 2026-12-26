import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';
import type { Diner } from '../../guardrails/index.js';
import { auditService } from '../../shared/audit.js';
import { AppError } from '../../shared/errors.js';
import { cartService } from '../cart/cart.service.js';
import { ordersService } from '../orders/orders.service.js';
import { paymentsRepository } from './payments.repository.js';

const MOCK_SECRET = 'twiggy_mock_razorpay_secret';
const isLiveConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
const activeSecret = () => env.RAZORPAY_KEY_SECRET || MOCK_SECRET;

export function signRazorpayPayload(orderId: string, paymentId: string, secret = activeSecret()) {
  return createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function safeEqualHex(a: string, b: string) {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export const paymentsService = {
  getConfig() {
    const live = isLiveConfigured();
    return {
      provider: 'razorpay' as const,
      mode: live ? ('live' as const) : ('mock' as const),
      keyId: live ? env.RAZORPAY_KEY_ID! : 'rzp_test_mock',
      currency: 'INR',
    };
  },

  async createRazorpayOrder(diner: Diner, confirmationId: string) {
    await cartService.assertValid(diner);
    const cart = await cartService.view(diner);
    const amountPaise = Math.max(100, cart.bill.grandTotal * 100);
    const live = isLiveConfigured();

    let providerOrderId: string;
    if (live) {
      const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          authorization: `Basic ${auth}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `tg_${confirmationId.slice(0, 24)}`,
          notes: { userId: diner.userId, confirmationId },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new AppError(502, `Razorpay order creation failed (${res.status}): ${msg.slice(0, 120)}`);
      }
      const data = (await res.json()) as { id: string };
      providerOrderId = data.id;
    } else {
      providerOrderId = `order_mock_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    }

    const row = await paymentsRepository.create({
      id: randomUUID(),
      userId: diner.userId,
      confirmationId,
      provider: 'razorpay',
      providerOrderId,
      amount: amountPaise,
      currency: 'INR',
      status: 'CREATED',
    });

    await auditService.record(diner.userId, 'payment.razorpay_order_created', {
      paymentId: row.id,
      providerOrderId,
      amountPaise,
      mode: live ? 'live' : 'mock',
    });

    return {
      paymentId: row.id,
      providerOrderId,
      amount: amountPaise,
      currency: 'INR',
      keyId: this.getConfig().keyId,
      mode: this.getConfig().mode,
      confirmationId,
    };
  },

  async verifyAndPlace(
    diner: Diner,
    input: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      confirmHighValue?: boolean;
    },
  ) {
    const payment = await paymentsRepository.findForUserByProviderOrder(diner.userId, input.razorpayOrderId);
    if (!payment) throw new AppError(404, 'payment order not found');
    if (payment.status === 'PAID' && payment.orderId) {
      return { order: await ordersService.track(diner, payment.orderId), payment };
    }

    const expected = signRazorpayPayload(input.razorpayOrderId, input.razorpayPaymentId);
    if (!safeEqualHex(expected, input.razorpaySignature)) {
      await paymentsRepository.markFailed(input.razorpayOrderId);
      await auditService.record(diner.userId, 'payment.signature_invalid', {
        providerOrderId: input.razorpayOrderId,
      });
      throw new AppError(400, 'invalid Razorpay payment signature');
    }

    const order = await ordersService.place(diner, payment.confirmationId, input.confirmHighValue);
    const updatedPayment = await paymentsRepository.markPaid(payment.id, input.razorpayPaymentId, order.orderId);
    await auditService.record(diner.userId, 'payment.verified', {
      paymentId: payment.id,
      orderId: order.orderId,
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
    });
    return { order, payment: updatedPayment };
  },

  async handleWebhook(payload: any, signature: string) {
    const secret = env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new AppError(503, 'Razorpay webhook secret not configured');
    const expected = createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
    if (!safeEqualHex(expected, signature)) {
      throw new AppError(400, 'invalid webhook signature');
    }
    const event = payload?.event;
    const entity = payload?.payload?.payment?.entity;
    if (event === 'payment.failed' && entity?.order_id) {
      await paymentsRepository.markFailed(entity.order_id);
    }
    return { ok: true, event };
  },

  async refundForOrder(userId: string, orderId: string) {
    const refunded = await paymentsRepository.markRefundedByOrder(orderId);
    if (refunded) {
      await auditService.record(userId, 'payment.refunded', {
        orderId,
        paymentId: refunded.id,
        amountPaise: refunded.amount,
      });
    }
    return refunded;
  },

  listForUser(userId: string) {
    return paymentsRepository.listForUser(userId);
  },
};
