import { readFileSync } from 'node:fs';
import { db, runMigrations } from './client.js';
import { restaurants, dishes } from './schema.js';

const load = (name: string): any[] => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));

export async function seed() {
  await runMigrations();
  // `description` is deliberately not stored: it contains prompt injections.
  await db.insert(restaurants).values(load('restaurants').map(r => ({
    id: r.id, name: r.name, city: r.city, cuisine: r.cuisine, lat: r.lat, lng: r.lng, rating: r.rating,
    openHours: r.open_hours, isOpen: r.is_open, priceBand: r.price_band,
  }))).onConflictDoNothing();

  const rows = load('dishes').map(d => ({
    id: d.id, restaurantId: d.restaurant_id, name: d.name, vegType: d.veg_type, jainFriendly: d.jain_friendly,
    spiceLevel: d.spice_level, allergens: d.allergens, price: d.price, prepMinutes: d.prep_minutes, rating: d.rating,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(dishes).values(rows.slice(i, i + 500)).onConflictDoNothing();
  }
}

if (process.argv[1]?.endsWith('seed.ts')) {
  await seed();
  process.exit(0);
}
