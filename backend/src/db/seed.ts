import { readFileSync } from 'node:fs';
import { db, runMigrations } from './client.js';
import { restaurants, dishes } from './schema.js';
import { dishImageUrl, restaurantImageUrl } from '../modules/catalog/images.js';
import { inArray, isNull } from 'drizzle-orm';

const load = (name: string): any[] => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));

export async function seed() {
  const verbose = process.argv[1]?.endsWith('seed.ts');
  if (verbose) console.log('Running migrations...');
  await runMigrations();

  const restData = load('restaurants');
  const cuisineById = new Map<string, string>(restData.map(r => [r.id, r.cuisine]));

  // `description` is deliberately not stored: it contains prompt injections.
  if (verbose) console.log(`Seeding ${restData.length} restaurants...`);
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
  if (verbose) console.log(`Seeding ${rows.length} dishes...`);
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(dishes).values(rows.slice(i, i + 500)).onConflictDoNothing();
  }

  // Fast batched backfill grouped by imageUrl (max 8 queries instead of 3,000 sequential updates).
  const missingRests = await db.select({ id: restaurants.id, cuisine: restaurants.cuisine }).from(restaurants).where(isNull(restaurants.imageUrl));
  if (missingRests.length) {
    if (verbose) console.log(`Backfilling image_url for ${missingRests.length} restaurants...`);
    const restByUrl = new Map<string, string[]>();
    for (const r of missingRests) {
      const url = restaurantImageUrl(r.cuisine);
      const list = restByUrl.get(url) ?? [];
      list.push(r.id);
      restByUrl.set(url, list);
    }
    for (const [url, ids] of restByUrl) {
      await db.update(restaurants).set({ imageUrl: url }).where(inArray(restaurants.id, ids));
    }
  }

  const missingDishes = await db.select({ id: dishes.id, name: dishes.name, restaurantId: dishes.restaurantId }).from(dishes).where(isNull(dishes.imageUrl));
  if (missingDishes.length) {
    if (verbose) console.log(`Backfilling image_url for ${missingDishes.length} dishes...`);
    const dishByUrl = new Map<string, string[]>();
    for (const d of missingDishes) {
      const url = dishImageUrl(d.name, cuisineById.get(d.restaurantId));
      const list = dishByUrl.get(url) ?? [];
      list.push(d.id);
      dishByUrl.set(url, list);
    }
    for (const [url, ids] of dishByUrl) {
      for (let i = 0; i < ids.length; i += 500) {
        await db.update(dishes).set({ imageUrl: url }).where(inArray(dishes.id, ids.slice(i, i + 500)));
      }
    }
  }

  if (verbose) console.log('Seed complete!');
}

if (process.argv[1]?.endsWith('seed.ts')) {
  await seed();
  process.exit(0);
}
