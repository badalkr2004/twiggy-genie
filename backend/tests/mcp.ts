import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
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
console.log('mcp test passed');
process.exit(0);
