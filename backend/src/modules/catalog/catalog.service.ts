import { AppError } from '../../shared/errors.js';
import { explainSafety, isSafe, type Diner } from '../../guardrails/index.js';
import { catalogRepository } from './catalog.repository.js';
import type { RestaurantsQuery, SearchInput } from './catalog.schema.js';
import { etaMinutes } from './eta.js';
import { isWithinOpenHours } from './hours.js';
import { dishImageUrl, restaurantImageUrl } from './images.js';

export const catalogService = {
  async search(diner: Diner, filters: SearchInput) {
    const rows = await catalogRepository.findDishes(diner.city, filters);
    return rows
      .filter(row => isSafe(diner, row.dishes))
      .map(({ dishes, restaurants }) => ({
        ...dishes,
        imageUrl: dishes.imageUrl ?? dishImageUrl(dishes.name, restaurants.cuisine),
        restaurantName: restaurants.name,
        cuisine: restaurants.cuisine,
        restaurantRating: restaurants.rating,
        etaMinutes: etaMinutes(diner, restaurants, dishes.prepMinutes),
      }))
      .filter(dish => !filters.max_eta || dish.etaMinutes <= filters.max_eta)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 15);
  },
  async listRestaurants(diner: Diner, filters: RestaurantsQuery) {
    const [rests, allDishes] = await Promise.all([
      catalogRepository.findRestaurants(diner.city, filters),
      catalogRepository.findDishesByCity(diner.city),
    ]);
    const stats = new Map<string, { total: number; safe: number; minPrice: number; minPrep: number }>();
    for (const { dishes } of allDishes) {
      const s = stats.get(dishes.restaurantId) ?? { total: 0, safe: 0, minPrice: Infinity, minPrep: Infinity };
      s.total += 1;
      if (isSafe(diner, dishes)) {
        s.safe += 1;
        s.minPrice = Math.min(s.minPrice, dishes.price);
      }
      s.minPrep = Math.min(s.minPrep, dishes.prepMinutes);
      stats.set(dishes.restaurantId, s);
    }
    const cuisines = [...new Set(rests.map(r => r.cuisine))].sort();
    return {
      cuisines,
      restaurants: rests.map(r => {
        const s = stats.get(r.id) ?? { total: 0, safe: 0, minPrice: 0, minPrep: 20 };
        return {
          ...r,
          imageUrl: r.imageUrl ?? restaurantImageUrl(r.cuisine),
          isOpenNow: r.isOpen && isWithinOpenHours(r.openHours),
          totalDishes: s.total,
          safeDishes: s.safe,
          startingPrice: Number.isFinite(s.minPrice) ? s.minPrice : null,
          etaMinutes: etaMinutes(diner, r, Number.isFinite(s.minPrep) ? s.minPrep : 20),
        };
      }),
    };
  },
  async getRestaurantDetail(diner: Diner, restaurantId: string, includeBlocked = false) {
    const restaurant = await catalogRepository.findRestaurant(restaurantId);
    if (!restaurant || restaurant.city !== diner.city) throw new AppError(404, 'restaurant not found in your city');
    const menu = await catalogRepository.findMenu(restaurantId);
    const enriched = menu.map(dish => {
      const verdict = explainSafety(diner, dish);
      return {
        ...dish,
        imageUrl: dish.imageUrl ?? dishImageUrl(dish.name, restaurant.cuisine),
        safe: verdict.allowed,
        safetyReasons: verdict.reasons,
        etaMinutes: etaMinutes(diner, restaurant, dish.prepMinutes),
      };
    });
    const visible = includeBlocked ? enriched : enriched.filter(d => d.safe);
    return {
      restaurant: {
        ...restaurant,
        imageUrl: restaurant.imageUrl ?? restaurantImageUrl(restaurant.cuisine),
        isOpenNow: restaurant.isOpen && isWithinOpenHours(restaurant.openHours),
        totalDishes: enriched.length,
        safeDishes: enriched.filter(d => d.safe).length,
        blockedDishes: enriched.filter(d => !d.safe).length,
      },
      dishes: visible.sort((a, b) => Number(b.safe) - Number(a.safe) || b.rating - a.rating),
    };
  },
  async menu(diner: Diner, restaurantId: string) {
    const restaurant = await catalogRepository.findRestaurant(restaurantId);
    if (!restaurant || restaurant.city !== diner.city) throw new AppError(404, 'restaurant not found in your city');
    const menu = await catalogRepository.findMenu(restaurantId);
    return menu.filter(dish => isSafe(diner, dish));
  },
};
