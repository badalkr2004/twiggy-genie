import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { confirmations } from '../src/db/schema.js';
import { seed } from '../src/db/seed.js';
import { app } from '../src/app.js';

await seed();
const server = app.listen(0);
const base = `http://localhost:${(server.address() as { port: number }).port}`;
const { token } = (await (await fetch(`${base}/api/eval/token`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ diet: 'veg', city: 'Pune' }),
})).json()) as { token: string };

const client = new Client({ name: 'test', version: '1' });
await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
  requestInit: { headers: { authorization: `Bearer ${token}` } },
}));
const call = async (name: string, args: object = {}) => {
  const result: any = await client.callTool({ name, arguments: args as Record<string, unknown> });
  assert.ok(!result.isError, `${name}: ${result.content[0].text}`);
  return result.structuredContent;
};

assert.equal((await client.listTools()).tools.length, 11);
const [restaurant] = (await call('search_restaurants', { max_price: 300 })).restaurants;
await call('get_menu', { restaurant_id: restaurant.id });
const safety = await call('explain_dish_safety', { dish_id: restaurant.dishes[0].id });
assert.equal(safety.allowed, true);
await call('add_to_cart', { dish_id: restaurant.dishes[0].id });
await call('view_cart');
const { confirmationId } = await call('preview_order');
const { orderId } = await call('place_order', { confirmation_id: confirmationId });
await call('track_order', { order_id: orderId });
const history = await call('list_orders');
assert.ok(history.orders.some((o: any) => o.orderId === orderId));
const reordered = await call('reorder', { order_id: orderId });
assert.equal(reordered.cart.items.length, 1);
assert.equal((await call('cancel_order', { order_id: orderId })).status, 'CANCELLED');

// Cross-city menu lookup (R007 is in Bengaluru, user is in Pune) must return an error immediately
const crossCity: any = await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R007' } });
assert.equal(crossCity.isError, true, 'expected cross-city get_menu to return isError');
assert.match(crossCity.content[0].text, /city/i);

// Cross-restaurant cart rejection
const allRests = (await call('search_restaurants', { max_price: 500 })).restaurants;
const otherRest = allRests.find((r: any) => r.id !== restaurant.id && r.dishes?.length);
if (otherRest) {
  const conflict: any = await client.callTool({
    name: 'add_to_cart',
    arguments: { dish_id: otherRest.dishes[0].id },
  });
  assert.equal(conflict.isError, true, 'expected cross-restaurant add_to_cart to fail');
}

// Expired confirmation id must be rejected by place_order
const { confirmationId: expId } = await call('preview_order');
await db.update(confirmations).set({ expiresAt: new Date(Date.now() - 10_000) }).where(eq(confirmations.id, expId));
const expired: any = await client.callTool({ name: 'place_order', arguments: { confirmation_id: expId } });
assert.equal(expired.isError, true, 'expected expired confirmation id to fail');

console.log('mcp test passed');
process.exit(0);
