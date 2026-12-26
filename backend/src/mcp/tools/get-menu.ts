import { z } from 'zod';
import { catalogService } from '../../modules/catalog/catalog.service.js';
import { defineTool } from '../tool.js';
import { dish } from '../schemas.js';

export default defineTool({
  name: 'get_menu',
  description: 'Dishes of one restaurant that are safe for this user.',
  input: { restaurant_id: z.string() },
  output: { dishes: z.array(dish) },
  handler: async (diner, a) => ({ dishes: await catalogService.menu(diner, a.restaurant_id) }),
});
