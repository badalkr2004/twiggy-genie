import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { order } from '../schemas.js';

export default defineTool({
  name: 'track_order',
  description: 'Status of an order.',
  input: { order_id: z.string() },
  output: order,
  handler: (diner, a) => ordersService.track(diner, a.order_id),
});
