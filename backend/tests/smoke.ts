import assert from 'node:assert/strict';
import { seed } from '../src/db/seed.js';
import { app } from '../src/app.js';

await seed();
const server = app.listen(0);
const base = `http://localhost:${(server.address() as { port: number }).port}/api`;
const { token } = await (await fetch(`${base}/eval/token`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Pune' }),
})).json();
const found: any[] = await (await fetch(`${base}/search?max_price=300`, { headers: { authorization: `Bearer ${token}` } })).json();
assert.ok(found.length > 0);
assert.ok(found.every(d => d.vegType === 'veg' && !d.allergens.includes('peanut') && d.price <= 300));
const call = async (method: string, path: string, body?: object) => {
  const res = await fetch(base + path, {
    method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
};
const dishId = found[0].id;
await call('PUT', '/cart/items', { dishId, qty: 1 });
assert.equal((await call('POST', '/orders', { confirmationId: 'made-up' })).status, 409);
const stale = (await call('POST', '/orders/preview')).body.confirmationId;
await call('PUT', '/cart/items', { dishId, qty: 50 });
assert.equal((await call('POST', '/orders', { confirmationId: stale, confirmHighValue: true })).status, 409);
const { confirmationId } = (await call('POST', '/orders/preview')).body;
assert.equal((await call('POST', '/orders', { confirmationId })).status, 422);
const order = await call('POST', '/orders', { confirmationId, confirmHighValue: true });
assert.equal(order.body.status, 'PLACED');
assert.equal((await call('POST', `/orders/${order.body.orderId}/cancel`)).body.status, 'CANCELLED');

const account = { email: 'a@test.com', password: 'password123', diet: 'veg', city: 'Pune', address: '12 MG Road' };
assert.equal((await call('POST', '/auth/signup', account)).status, 201);
assert.equal((await call('POST', '/auth/login', account)).status, 200);
console.log('smoke test passed');
process.exit(0);
