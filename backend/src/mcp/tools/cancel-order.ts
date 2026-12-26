import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { order } from '../schemas.js';

export default defineTool({
  name: 'cancel_order',
  description: 'Cancel an order that has not left the restaurant.',
  input: { order_id: z.string() },
  output: order,
  handler: (diner, a) => ordersService.cancel(diner, a.order_id),
});
