import type { Rule } from '../index.js';

const allowed: Rule = (diner, dish) => {
  switch (diner.diet) {
    case 'veg': return dish.vegType === 'veg';
    case 'jain': return dish.jainFriendly;
    case 'eggetarian': return dish.vegType !== 'nonveg';
    default: return true;
  }
};
export default allowed;
