import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { cart } from '../schemas.js';

export default defineTool({
  name: 'reorder',
  description: 'Clear the cart and re-add safe items from a previous order.',
  input: { order_id: z.string() },
  output: {
    cart: z.object(cart),
    skipped: z.array(z.object({ dishId: z.string(), name: z.string(), reason: z.string() })),
  },
  handler: (diner, a) => ordersService.reorder(diner, a.order_id),
});
