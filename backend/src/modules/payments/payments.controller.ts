import type { RequestHandler } from 'express';
import { z } from 'zod';
import { paymentsService } from './payments.service.js';

const createOrderInput = z.object({
  confirmationId: z.string().min(1),
});

const verifyInput = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  confirmHighValue: z.boolean().optional(),
});

export const getConfig: RequestHandler = (_req, res) => {
  res.json(paymentsService.getConfig());
};

export const list: RequestHandler = async (_req, res) => {
  res.json(await paymentsService.listForUser(res.locals.user.userId));
};

export const createOrder: RequestHandler = async (req, res) => {
  const { confirmationId } = createOrderInput.parse(req.body);
  res.status(201).json(await paymentsService.createRazorpayOrder(res.locals.user, confirmationId));
};

export const verify: RequestHandler = async (req, res) => {
  const input = verifyInput.parse(req.body);
  res.status(201).json(await paymentsService.verifyAndPlace(res.locals.user, input));
};

export const webhook: RequestHandler = async (req, res) => {
  const signature = String(req.headers['x-razorpay-signature'] ?? '');
  res.json(await paymentsService.handleWebhook(req.body, signature));
};
