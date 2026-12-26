import { z } from 'zod';
import { explainSafety } from '../../guardrails/index.js';
import { AppError } from '../../shared/errors.js';
import { cartRepository } from '../../modules/cart/cart.repository.js';
import { defineTool } from '../tool.js';

export default defineTool({
  name: 'explain_dish_safety',
  description: 'Explain whether a specific dish is safe for the user diet and allergens.',
  input: { dish_id: z.string() },
  output: {
    dishId: z.string(),
    name: z.string(),
    allowed: z.boolean(),
    reasons: z.array(z.string()),
    vegType: z.string(),
    jainFriendly: z.boolean(),
    allergens: z.array(z.string()),
    cityMatch: z.boolean(),
    isOpen: z.boolean(),
  },
  async handler(diner, a) {
    const row = await cartRepository.findDish(a.dish_id);
    if (!row) throw new AppError(404, 'unknown dish');
    const verdict = explainSafety(diner, row.dishes);
    return {
      dishId: row.dishes.id,
      name: row.dishes.name,
      allowed: verdict.allowed,
      reasons: verdict.reasons,
      vegType: row.dishes.vegType,
      jainFriendly: row.dishes.jainFriendly,
      allergens: row.dishes.allergens,
      cityMatch: row.restaurants.city === diner.city,
      isOpen: row.restaurants.isOpen,
    };
  },
});
