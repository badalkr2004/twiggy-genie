import { z } from 'zod';
import { ordersService } from '../../modules/orders/orders.service.js';
import { defineTool } from '../tool.js';
import { order } from '../schemas.js';

export default defineTool({
  name: 'place_order',
  description: 'Place the order only after the user says yes. Above ₹2,000 ask a second time, then set confirm_high_value.',
  input: { confirmation_id: z.string(), confirm_high_value: z.boolean().optional() },
  output: order,
  handler: (diner, a) => ordersService.place(diner, a.confirmation_id, a.confirm_high_value),
});
