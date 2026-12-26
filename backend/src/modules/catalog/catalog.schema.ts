import { z } from 'zod';

export const searchInput = z.object({
  query: z.string().optional(),
  cuisine: z.string().optional(),
  veg: z.stringbool().optional(),
  max_price: z.coerce.number().optional(),
  max_eta: z.coerce.number().optional(),
  min_rating: z.coerce.number().optional(),
  min_spice: z.coerce.number().optional(),
});

export const restaurantsQuery = z.object({
  query: z.string().optional(),
  cuisine: z.string().optional(),
  min_rating: z.coerce.number().optional(),
  price_band: z.coerce.number().int().min(1).max(4).optional(),
  open_only: z.stringbool().optional(),
});

export type SearchInput = z.infer<typeof searchInput>;
export type RestaurantsQuery = z.infer<typeof restaurantsQuery>;
