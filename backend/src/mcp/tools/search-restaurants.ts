import { z } from 'zod';
import { catalogService } from '../../modules/catalog/catalog.service.js';
import { defineTool } from '../tool.js';
import { dish } from '../schemas.js';

export default defineTool({
  name: 'search_restaurants',
  description: 'Search open restaurants in the user city. Results already respect diet and allergens.',
  input: {
    query: z.string().optional().describe('part of a dish name'),
    cuisine: z.string().optional(),
    veg: z.boolean().optional(),
    max_price: z.number().optional(),
    max_eta: z.number().optional().describe('minutes'),
    min_rating: z.number().optional(),
    min_spice: z.number().int().min(1).max(5).optional(),
  },
  output: {
    restaurants: z.array(z.object({ id: z.string(), name: z.string(), dishes: z.array(dish) })),
  },
  async handler(diner, args) {
    const found = new Map<string, { id: string; name: string; dishes: object[] }>();
    for (const { restaurantName, ...item } of await catalogService.search(diner, args)) {
      const entry = found.get(item.restaurantId) ?? { id: item.restaurantId, name: restaurantName, dishes: [] };
      entry.dishes.push(item);
      found.set(entry.id, entry);
    }
    return { restaurants: [...found.values()] };
  },
});
