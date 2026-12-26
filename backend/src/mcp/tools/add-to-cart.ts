import { z } from 'zod';
import { cartService } from '../../modules/cart/cart.service.js';
import { defineTool } from '../tool.js';
import { cart } from '../schemas.js';

export default defineTool({
  name: 'add_to_cart',
  description: 'Put a dish in the cart. qty is the final quantity for that dish; 0 removes it.',
  input: { dish_id: z.string(), qty: z.number().int().min(0).max(50).default(1) },
  output: cart,
  handler: (diner, a) => cartService.setItem(diner, a.dish_id, a.qty),
});
