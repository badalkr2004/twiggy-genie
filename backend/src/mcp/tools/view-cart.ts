import { cartService } from '../../modules/cart/cart.service.js';
import { defineTool } from '../tool.js';
import { cart } from '../schemas.js';

export default defineTool({
  name: 'view_cart', description: 'Show the current cart.', input: {}, output: cart,
  handler: diner => cartService.view(diner),
});
