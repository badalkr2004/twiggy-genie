import type { Rule } from '../index.js';

const allowed: Rule = (diner, dish) => !dish.allergens.some(a => diner.allergens.includes(a));
export default allowed;
