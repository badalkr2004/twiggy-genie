import type { dishes, profiles } from '../db/schema.js';
import diet from './rules/diet.js';
import allergen from './rules/allergen.js';

export type Diner = typeof profiles.$inferSelect;
export type Dish = typeof dishes.$inferSelect;
export type Rule = (diner: Diner, dish: Dish) => boolean;

export type SafetyVerdict = {
  allowed: boolean;
  reasons: string[];
};

const rules: { name: string; check: Rule; reason: (diner: Diner, dish: Dish) => string }[] = [
  {
    name: 'diet',
    check: diet,
    reason: (diner, dish) =>
      diner.diet === 'jain'
        ? 'Not Jain-friendly'
        : `Contains ${dish.vegType === 'egg' ? 'egg' : 'non-veg'} (${diner.diet} profile)`,
  },
  {
    name: 'allergen',
    check: allergen,
    reason: (diner, dish) => {
      const conflicts = dish.allergens.filter(a => diner.allergens.includes(a));
      return `Contains allergen${conflicts.length > 1 ? 's' : ''}: ${conflicts.join(', ')}`;
    },
  },
];

export const isSafe = (diner: Diner, dish: Dish) => rules.every(r => r.check(diner, dish));

export function explainSafety(diner: Diner, dish: Dish): SafetyVerdict {
  const reasons = rules.filter(r => !r.check(diner, dish)).map(r => r.reason(diner, dish));
  return { allowed: reasons.length === 0, reasons };
}
