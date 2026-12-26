import { auditService } from '../../shared/audit.js';
import { AppError } from '../../shared/errors.js';
import type { Diner } from '../../guardrails/index.js';
import { assertOrderable } from '../../guardrails/orderable.js';
import { etaMinutes } from '../catalog/eta.js';
import { cartRepository } from './cart.repository.js';

export const HIGH_VALUE = 2000;

export function buildBill(subtotal: number) {
  if (subtotal <= 0) {
    return { subtotal: 0, deliveryFee: 0, platformFee: 0, taxes: 0, grandTotal: 0 };
  }
  const deliveryFee = subtotal >= 499 ? 0 : 29;
  const platformFee = 9;
  const taxes = Math.round(subtotal * 0.05);
  return {
    subtotal,
    deliveryFee,
    platformFee,
    taxes,
    grandTotal: subtotal + deliveryFee + platformFee + taxes,
  };
}

export const cartService = {
  async view(diner: Diner) {
    const rows = await cartRepository.lines(diner.userId);
    const items = rows.map(({ cart_items, dishes }) => ({
      dishId: dishes.id,
      name: dishes.name,
      price: dishes.price,
      qty: cart_items.qty,
      vegType: dishes.vegType,
      spiceLevel: dishes.spiceLevel,
      allergens: dishes.allergens,
    }));
    const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const rest = rows[0]?.restaurants ?? null;
    const maxPrep = rows.reduce((m, r) => Math.max(m, r.dishes.prepMinutes), 0);
    return {
      items,
      total,
      restaurantId: rest?.id ?? null,
      restaurantName: rest?.name ?? null,
      etaMinutes: rest ? etaMinutes(diner, rest, maxPrep) : null,
      bill: buildBill(total),
      overBudget: total > diner.budget,
      needsExtraConfirmation: total > HIGH_VALUE,
    };
  },

  /** Sets the quantity of a dish. Zero removes it. */
  async setItem(diner: Diner, dishId: string, qty: number) {
    if (qty === 0) {
      await cartRepository.remove(diner.userId, dishId);
      return this.view(diner);
    }
    const row = await cartRepository.findDish(dishId);
    if (!row) throw new AppError(404, 'unknown dish');
    try {
      assertOrderable(diner, row.dishes, row.restaurants);
    } catch (err) {
      await auditService.record(diner.userId, 'guardrail.cart_blocked', {
        dishId,
        dishName: row.dishes.name,
        reason: (err as Error).message,
      });
      throw err;
    }

    const lines = await cartRepository.lines(diner.userId);
    if (lines.some(l => l.restaurants.id !== row.restaurants.id)) {
      throw new AppError(409, 'cart has items from another restaurant; remove them first');
    }
    await cartRepository.set(diner.userId, dishId, qty);
    return this.view(diner);
  },

  async clear(diner: Diner) {
    await cartRepository.clear(diner.userId);
    return this.view(diner);
  },

  /** Re-checks every line: the profile or restaurant may have changed. */
  async assertValid(diner: Diner) {
    const lines = await cartRepository.lines(diner.userId);
    if (!lines.length) throw new AppError(422, 'cart is empty');
    lines.forEach(l => assertOrderable(diner, l.dishes, l.restaurants));
  },
};
