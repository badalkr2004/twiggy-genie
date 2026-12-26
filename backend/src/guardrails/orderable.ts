import { env } from '../config/env.js';
import { isWithinOpenHours } from '../modules/catalog/hours.js';
import { AppError } from '../shared/errors.js';
import { isSafe, type Diner, type Dish } from './index.js';

/** Throws unless this user may order this dish right now. */
export function assertOrderable(
  diner: Diner,
  dish: Dish,
  restaurant: { city: string; isOpen: boolean; openHours?: string },
) {
  if (restaurant.city !== diner.city) throw new AppError(422, 'restaurant does not deliver to your city');
  if (!restaurant.isOpen) throw new AppError(422, 'restaurant is closed');
  if (env.ENFORCE_OPEN_HOURS === 'true' && restaurant.openHours && !isWithinOpenHours(restaurant.openHours)) {
    throw new AppError(422, `restaurant is outside operating hours (${restaurant.openHours} IST)`);
  }
  if (!isSafe(diner, dish)) throw new AppError(422, 'dish conflicts with your diet or allergens');
}
