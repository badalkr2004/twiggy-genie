import assert from 'node:assert/strict';
import { seed } from '../src/db/seed.js';
import { app } from '../src/app.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { cartService } from '../src/modules/cart/cart.service.js';
import { ordersService } from '../src/modules/orders/orders.service.js';
import { signRazorpayPayload } from '../src/modules/payments/payments.service.js';
import { conversationsService } from '../src/modules/agent/conversations.service.js';
import { chat } from '../src/modules/agent/agent.service.js';
import { isWithinOpenHours } from '../src/modules/catalog/hours.js';

// Open hours (IST) unit checks
assert.equal(isWithinOpenHours('10:00-23:00', new Date('2026-01-01T06:00:00Z')), true);  // 11:30 IST
assert.equal(isWithinOpenHours('10:00-23:00', new Date('2026-01-01T18:00:00Z')), false); // 23:30 IST
assert.equal(isWithinOpenHours('18:00-02:00', new Date('2026-01-01T19:00:00Z')), true);  // 00:30 IST
assert.equal(isWithinOpenHours('18:00-02:00', new Date('2026-01-01T06:00:00Z')), false); // 11:30 IST

await seed();
const server = app.listen(0);
const base = `http://localhost:${(server.address() as { port: number }).port}/api`;

const signupRes = await fetch(`${base}/auth/signup`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    email: 'ent@test.com',
    password: 'password123',
    diet: 'veg',
    allergens: ['peanut'],
    city: 'Pune',
    budget: 600,
    address: '42 Koregaon Park',
  }),
});
assert.equal(signupRes.status, 201);
assert.ok(signupRes.headers.get('x-request-id'));
assert.equal(signupRes.headers.get('x-content-type-options'), 'nosniff');
assert.equal(signupRes.headers.get('x-frame-options'), 'DENY');
const { token } = (await signupRes.json()) as { token: string };

const call = async (method: string, path: string, body?: object, authToken = token) => {
  const res = await fetch(base + path, {
    method,
    headers: { authorization: `Bearer ${authToken}`, 'content-type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as any };
};

// Multi-address CRUD
const addrAdded = await call('POST', '/addresses', { label: 'Work', street: '99 Hinjewadi Phase 1', city: 'Pune' });
assert.equal(addrAdded.status, 201);
assert.equal((await call('PUT', `/addresses/${addrAdded.body.id}/default`)).status, 200);
const addrs = await call('GET', '/addresses');
assert.ok(addrs.body.length >= 2);
assert.equal((await call('DELETE', `/addresses/${addrAdded.body.id}`)).status, 200);

// Catalog restaurants & blocked dish explanations
const listRes = await call('GET', '/restaurants?open_only=true');
assert.equal(listRes.status, 200);
assert.ok(listRes.body.restaurants.length > 0);
const firstRest = listRes.body.restaurants[0];
assert.ok(firstRest.imageUrl?.startsWith('/images/'));
const detail = await call('GET', `/restaurants/${firstRest.id}?include_blocked=true`);
assert.equal(detail.status, 200);
assert.ok(detail.body.restaurant.imageUrl?.startsWith('/images/'));
assert.ok(detail.body.dishes.length > 0);
assert.ok(detail.body.dishes.every((d: any) => d.imageUrl?.startsWith('/images/')));
const safeDish = detail.body.dishes.find((d: any) => d.safe);
assert.ok(safeDish);

// Partial cuisine wildcard match
const partialCuisine = await call('GET', `/restaurants?cuisine=${encodeURIComponent(firstRest.cuisine.slice(0, 3))}`);
assert.ok(partialCuisine.body.restaurants.some((r: any) => r.id === firstRest.id));

// Cart itemized bill & clear
const cartAdd = await call('PUT', '/cart/items', { dishId: safeDish.id, qty: 2 });
assert.equal(cartAdd.status, 200);
assert.ok(cartAdd.body.bill.grandTotal >= cartAdd.body.bill.subtotal);
assert.equal(cartAdd.body.restaurantId, firstRest.id);
assert.equal((await call('DELETE', '/cart')).body.items.length, 0);

// Server-side high-value confirmation: client CANNOT bypass askedTwice
const diner = await authService.authenticate(token);
await cartService.setItem(diner, safeDish.id, 50); // guaranteed > ₹2,000
const preview = await ordersService.preview(diner);
assert.ok(preview.total > 2000);
const events1: any[] = [];
await chat(
  diner,
  { messages: [{ role: 'user', content: 'yes' }], pending: { confirmationId: preview.confirmationId, askedTwice: true } },
  e => void events1.push(e),
);
assert.match(events1.at(-1).text, /above ₹2,000/i);
const events2: any[] = [];
await chat(
  diner,
  { messages: [{ role: 'user', content: 'yes' }], pending: { confirmationId: preview.confirmationId, askedTwice: false } },
  e => void events2.push(e),
);
assert.match(events2.at(-1).text, /Order placed/i);

// Order history, reorder, atomic double-cancel
const ordersRes = await call('GET', '/orders');
assert.equal(ordersRes.body.length, 1);
const orderId = ordersRes.body[0].orderId;
assert.equal((await call('POST', `/orders/${orderId}/cancel`)).body.status, 'CANCELLED');
assert.equal((await call('POST', `/orders/${orderId}/cancel`)).status, 409);
const reorderRes = await call('POST', `/orders/${orderId}/reorder`);
assert.equal(reorderRes.status, 200);
assert.equal(reorderRes.body.cart.items.length, 1);

// Audit log populated
const audit = await call('GET', '/audit');
assert.ok(audit.body.some((e: any) => e.action === 'order.high_value_stepup'));
assert.ok(audit.body.some((e: any) => e.action === 'order.placed'));
assert.ok(audit.body.some((e: any) => e.action === 'order.cancelled'));

// Razorpay order creation, HMAC signature verification & refund on cancel
const rzpCfg = await call('GET', '/payments/config');
assert.equal(rzpCfg.body.provider, 'razorpay');
const rzpPreview = await call('POST', '/orders/preview');
const rzpOrder = await call('POST', '/payments/razorpay/order', { confirmationId: rzpPreview.body.confirmationId });
assert.equal(rzpOrder.status, 201);
assert.ok(rzpOrder.body.providerOrderId.startsWith('order_mock_'));
const badSig = await call('POST', '/payments/razorpay/verify', {
  razorpayOrderId: rzpOrder.body.providerOrderId,
  razorpayPaymentId: 'pay_mock_1',
  razorpaySignature: '0000',
});
assert.equal(badSig.status, 400);
const goodSig = signRazorpayPayload(rzpOrder.body.providerOrderId, 'pay_mock_1');
const verified = await call('POST', '/payments/razorpay/verify', {
  razorpayOrderId: rzpOrder.body.providerOrderId,
  razorpayPaymentId: 'pay_mock_1',
  razorpaySignature: goodSig,
  confirmHighValue: true,
});
assert.equal(verified.status, 201);
assert.equal(verified.body.payment.status, 'PAID');
const paidOrderId = verified.body.order.orderId;
assert.equal((await call('POST', `/orders/${paidOrderId}/cancel`)).body.status, 'CANCELLED');
const paymentsList = await call('GET', '/payments');
assert.ok(paymentsList.body.some((p: any) => p.orderId === paidOrderId && p.status === 'REFUNDED'));

// Persistent chat conversations
const conv = await conversationsService.ensure(diner.userId, undefined, 'Best veg biryani in Pune');
await conversationsService.append(conv.id, 'user', 'Best veg biryani in Pune');
await conversationsService.append(conv.id, 'assistant', 'Here are top safe options.');
const convList = await call('GET', '/conversations');
assert.ok(convList.body.some((c: any) => c.id === conv.id));
const convDetail = await call('GET', `/conversations/${conv.id}`);
assert.equal(convDetail.body.messages.length, 2);
assert.equal((await call('DELETE', `/conversations/${conv.id}`)).status, 200);

// Ops & evals analytics
const opsRes = await call('GET', '/admin/overview');
assert.equal(opsRes.status, 200);
assert.ok(opsRes.body.kpis.restaurants >= 120);
assert.ok(opsRes.body.kpis.orders >= 2);
assert.ok(opsRes.body.kpis.refundedPayments >= 1);
const evalsRes = await call('GET', '/admin/evals');
assert.equal(evalsRes.status, 200);
assert.equal(typeof evalsRes.body.available, 'boolean');

// Sessions & logout revokes token
const sessions = await call('GET', '/auth/sessions');
assert.ok(sessions.body.length >= 1);
assert.equal((await call('POST', '/auth/logout')).status, 200);
assert.equal((await call('GET', '/profile')).status, 401);

console.log('enterprise test passed');
process.exit(0);
