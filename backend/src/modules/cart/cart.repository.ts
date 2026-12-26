import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { cartItems, dishes, restaurants } from '../../db/schema.js';

const key = (userId: string, dishId: string) => and(eq(cartItems.userId, userId), eq(cartItems.dishId, dishId));

export const cartRepository = {
  lines(userId: string) {
    return db.select().from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(dishes.id));
  },
  async findDish(dishId: string) {
    const [row] = await db.select().from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(dishes.id, dishId));
    return row;
  },
  set(userId: string, dishId: string, qty: number) {
    return db.insert(cartItems).values({ userId, dishId, qty })
      .onConflictDoUpdate({ target: [cartItems.userId, cartItems.dishId], set: { qty } });
  },
  remove(userId: string, dishId: string) {
    return db.delete(cartItems).where(key(userId, dishId));
  },
  clear(userId: string) {
    return db.delete(cartItems).where(eq(cartItems.userId, userId));
  },
};
