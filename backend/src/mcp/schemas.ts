import { z } from 'zod';

export const dish = z.looseObject({
  id: z.string(), name: z.string(), price: z.number(), vegType: z.string(),
  spiceLevel: z.number(), allergens: z.array(z.string()),
});
const line = z.looseObject({
  dishId: z.string(),
  name: z.string(),
  price: z.number(),
  qty: z.number(),
  vegType: z.string().optional(),
  spiceLevel: z.number().optional(),
  allergens: z.array(z.string()).optional(),
});
const bill = z.object({
  subtotal: z.number(),
  deliveryFee: z.number(),
  platformFee: z.number(),
  taxes: z.number(),
  grandTotal: z.number(),
});
export const cart = {
  items: z.array(line),
  total: z.number(),
  overBudget: z.boolean(),
  needsExtraConfirmation: z.boolean(),
  restaurantId: z.string().nullable().optional(),
  restaurantName: z.string().nullable().optional(),
  etaMinutes: z.number().nullable().optional(),
  bill: bill.optional(),
};
export const order = {
  orderId: z.string(),
  status: z.string(),
  total: z.number(),
  cancellable: z.boolean().optional(),
  createdAt: z.string().optional(),
  cancelledAt: z.string().nullable().optional(),
  items: z.array(line).optional(),
  bill: bill.optional(),
  timeline: z.array(z.object({ stage: z.string(), done: z.boolean(), current: z.boolean() })).optional(),
};
