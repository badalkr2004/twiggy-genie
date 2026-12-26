import { and, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { dishes, restaurants } from '../../db/schema.js';
import type { RestaurantsQuery, SearchInput } from './catalog.schema.js';

export const catalogRepository = {
  findDishes(city: string, f: SearchInput) {
    return db.select().from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(and(
        eq(restaurants.city, city),
        eq(restaurants.isOpen, true),
        f.query ? ilike(dishes.name, `%${f.query}%`) : undefined,
        f.cuisine ? ilike(restaurants.cuisine, `%${f.cuisine}%`) : undefined,
        f.veg ? eq(dishes.vegType, 'veg') : undefined,
        f.max_price ? lte(dishes.price, f.max_price) : undefined,
        f.min_rating ? gte(restaurants.rating, f.min_rating) : undefined,
        f.min_spice ? gte(dishes.spiceLevel, f.min_spice) : undefined,
      ));
  },
  findRestaurants(city: string, f: RestaurantsQuery) {
    return db
      .select()
      .from(restaurants)
      .where(
        and(
          eq(restaurants.city, city),
          f.open_only ? eq(restaurants.isOpen, true) : undefined,
          f.cuisine ? ilike(restaurants.cuisine, `%${f.cuisine}%`) : undefined,
          f.min_rating ? gte(restaurants.rating, f.min_rating) : undefined,
          f.price_band ? lte(restaurants.priceBand, f.price_band) : undefined,
          f.query
            ? or(ilike(restaurants.name, `%${f.query}%`), ilike(restaurants.cuisine, `%${f.query}%`))
            : undefined,
        ),
      )
      .orderBy(desc(restaurants.isOpen), desc(restaurants.rating));
  },
  findDishesByCity(city: string) {
    return db
      .select()
      .from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(restaurants.city, city));
  },
  async findRestaurant(id: string) {
    const [row] = await db.select().from(restaurants).where(eq(restaurants.id, id));
    return row;
  },
  findMenu(restaurantId: string) {
    return db.select().from(dishes).where(eq(dishes.restaurantId, restaurantId));
  },
};
