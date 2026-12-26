import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { cart } from '../schemas.js';

export default defineTool({
  name: 'preview_order',
  description: 'Price the cart and get a confirmation id. Show the result to the user and wait for a yes.',
  input: {},
  output: { ...cart, confirmationId: z.string(), expiresAt: z.string() },
  handler: diner => ordersService.preview(diner),
});
