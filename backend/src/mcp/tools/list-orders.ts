import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { order } from '../schemas.js';

export default defineTool({
  name: 'list_orders',
  description: 'List the user order history with status and items.',
  input: {},
  output: { orders: z.array(z.object(order)) },
  handler: async diner => ({ orders: await ordersService.list(diner) }),
});
