import { readFileSync } from 'node:fs';
import { db, runMigrations } from './client.js';
import { restaurants, dishes } from './schema.js';
import { dishImageUrl, restaurantImageUrl } from '../modules/catalog/images.js';
import { eq, isNull } from 'drizzle-orm';

const load = (name: string): any[] => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));

export async function seed() {
  await runMigrations();
  const restData = load('restaurants');
  const cuisineById = new Map<string, string>(restData.map(r => [r.id, r.cuisine]));

  // `description` is deliberately not stored: it contains prompt injections.
  await db.insert(restaurants).values(restData.map(r => ({
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    imageUrl: restaurantImageUrl(r.cuisine),
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    openHours: r.open_hours,
    isOpen: r.is_open,
    priceBand: r.price_band,
  }))).onConflictDoNothing();

  const rows = load('dishes').map(d => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    imageUrl: dishImageUrl(d.name, cuisineById.get(d.restaurant_id)),
    vegType: d.veg_type,
    jainFriendly: d.jain_friendly,
    spiceLevel: d.spice_level,
    allergens: d.allergens,
    price: d.price,
    prepMinutes: d.prep_minutes,
    rating: d.rating,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(dishes).values(rows.slice(i, i + 500)).onConflictDoNothing();
  }

  // Backfill image_url for already-seeded databases upgraded from older migrations.
  const missingRests = await db.select({ id: restaurants.id, cuisine: restaurants.cuisine }).from(restaurants).where(isNull(restaurants.imageUrl));
  for (const r of missingRests) {
    await db.update(restaurants).set({ imageUrl: restaurantImageUrl(r.cuisine) }).where(eq(restaurants.id, r.id));
  }
  const missingDishes = await db.select({ id: dishes.id, name: dishes.name, restaurantId: dishes.restaurantId }).from(dishes).where(isNull(dishes.imageUrl));
  for (const d of missingDishes) {
    await db.update(dishes).set({ imageUrl: dishImageUrl(d.name, cuisineById.get(d.restaurantId)) }).where(eq(dishes.id, d.id));
  }
}

if (process.argv[1]?.endsWith('seed.ts')) {
  await seed();
  process.exit(0);
}
