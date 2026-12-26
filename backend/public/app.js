const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const ALLERGENS = ['peanut', 'dairy', 'gluten', 'soy', 'tree_nut', 'egg', 'shellfish'];
const formatAllergen = a => a.replace(/_/g, ' ');
const inr = n => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;
const spiceDots = n => '🌶'.repeat(Math.max(1, Math.min(5, n || 1)));

const state = {
  token: localStorage.getItem('twiggy_token') || null,
  theme: localStorage.getItem('twiggy_theme') || 'light',
  authMode: 'login',
  authAllergens: new Set(),
  profAllergens: new Set(),
  profile: null,
  cart: { items: [], total: 0, bill: { subtotal: 0, deliveryFee: 0, platformFee: 0, taxes: 0, grandTotal: 0 } },
  messages: [],
  conversationId: null,
  pending: null,
  explore: { cuisine: '', openOnly: true, restaurants: [], cuisines: [] },
  activeStreams: [],
  voiceEnabled: localStorage.getItem('twiggy_voice') === '1',
  listening: false,
  recognition: null,
};

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of Array.isArray(children) ? children : [children]) {
    if (c !== null && c !== undefined && c !== false) node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

function toast(text, type = 'info') {
  const node = el('div', { class: `toast ${type}`, text });
  $('#toast-wrap').append(node);
  setTimeout(() => node.remove(), 3400);
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  $('#theme-toggle').textContent = state.theme === 'dark' ? 'Light' : 'Dark';
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  const res = await fetch('/api' + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (!res.ok) {
    if (res.status === 401 && state.token && !path.startsWith('/auth/')) {
      signOutLocal();
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

function renderAllergenChips(container, selectedSet) {
  container.innerHTML = '';
  for (const a of ALLERGENS) {
    const btn = el('button', {
      type: 'button',
      class: `chip${selectedSet.has(a) ? ' active' : ''}`,
      text: formatAllergen(a),
      onclick: () => {
        if (selectedSet.has(a)) selectedSet.delete(a);
        else selectedSet.add(a);
        btn.classList.toggle('active');
      },
    });
    container.append(btn);
  }
}

function openModal(contentNode, small = false) {
  const box = $('#modal-box');
  box.className = `modal${small ? ' modal-sm' : ''}`;
  box.innerHTML = '';
  box.append(contentNode);
  $('#modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  $('#modal-backdrop').classList.add('hidden');
}

$('#modal-backdrop').addEventListener('click', e => {
  if (e.target === $('#modal-backdrop')) closeModal();
});

/* ---------------- AUTH ---------------- */
function setAuthMode(mode) {
  state.authMode = mode;
  $('#tab-login').classList.toggle('active', mode === 'login');
  $('#tab-signup').classList.toggle('active', mode === 'signup');
  $('#signup-fields').classList.toggle('hidden', mode === 'login');
  $('#auth-submit').textContent = mode === 'login' ? 'Log in' : 'Create account';
  $('#auth-address').required = mode === 'signup';
}

$('#tab-login').onclick = () => setAuthMode('login');
$('#tab-signup').onclick = () => setAuthMode('signup');

$('#auth-form').onsubmit = async e => {
  e.preventDefault();
  const btn = $('#auth-submit');
  btn.disabled = true;
  try {
    const payload = {
      email: $('#auth-email').value.trim(),
      password: $('#auth-password').value,
    };
    if (state.authMode === 'signup') {
      payload.diet = $('#auth-diet').value;
      payload.city = $('#auth-city').value;
      payload.budget = Number($('#auth-budget').value) || 500;
      payload.address = $('#auth-address').value.trim();
      payload.allergens = [...state.authAllergens];
    }
    const { token } = await api('/auth/' + state.authMode, { method: 'POST', body: payload });
    await enterApp(token);
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
};

$('#demo-guest-btn').onclick = async () => {
  try {
    const { token } = await api('/eval/token', {
      method: 'POST',
      body: { diet: 'veg', allergens: ['peanut'], city: 'Pune', budget: 600 },
    });
    await enterApp(token);
    toast('Signed into demo session (Veg, Peanut-free, Pune)', 'success');
  } catch (err) {
    toast(`Demo disabled: ${err.message}`, 'error');
  }
};

function signOutLocal() {
  stopOrderStreams();
  state.token = null;
  state.profile = null;
  state.messages = [];
  state.conversationId = null;
  state.pending = null;
  localStorage.removeItem('twiggy_token');
  $('#app-shell').classList.add('hidden');
  $('#auth-screen').classList.remove('hidden');
}

$('#logout-btn').onclick = async () => {
  try { await api('/auth/logout', { method: 'POST' }); } catch {}
  signOutLocal();
  toast('Logged out');
};

async function enterApp(token) {
  state.token = token;
  localStorage.setItem('twiggy_token', token);
  const profile = await api('/profile');
  state.profile = profile;
  $('#auth-screen').classList.add('hidden');
  $('#app-shell').classList.remove('hidden');
  updateShieldBar();
  renderWelcomeChat();
  await refreshCart();
  switchView('genie');
}

function updateShieldBar() {
  const p = state.profile;
  if (!p) return;
  $('#shield-diet').textContent = `Diet: ${p.diet}`;
  $('#shield-city').textContent = p.city;
  $('#shield-budget').textContent = `Budget ${inr(p.budget)}`;
  $('#shield-allergens').textContent = p.allergens?.length
    ? `Blocking: ${p.allergens.map(formatAllergen).join(', ')}`
    : 'No allergens blocked';
}

/* ---------------- NAVIGATION ---------------- */
function switchView(view) {
  if (view !== 'orders') stopOrderStreams();
  $$('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  ['genie', 'explore', 'orders', 'ops', 'profile'].forEach(v => {
    $(`#view-${v}`).classList.toggle('hidden', v !== view);
  });
  if (view === 'genie') loadChatHistory();
  if (view === 'explore') loadExplore();
  if (view === 'orders') loadOrders();
  if (view === 'ops') loadOps();
  if (view === 'profile') loadProfileView();
}

$$('.nav-tab').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
$('#cart-jump-btn').onclick = () => switchView('genie');
$('#theme-toggle').onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('twiggy_theme', state.theme);
  applyTheme();
};

/* ---------------- CART ---------------- */
async function refreshCart() {
  try {
    state.cart = await api('/cart');
    renderCart();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function setCartQty(dishId, qty) {
  try {
    state.cart = await api('/cart/items', { method: 'PUT', body: { dishId, qty } });
    renderCart();
    return true;
  } catch (err) {
    toast(err.message, 'error');
    return false;
  }
}

function renderCart() {
  const c = state.cart;
  $('#cart-jump-btn').textContent = `Cart · ${inr(c.bill?.grandTotal ?? c.total)}`;
  const wrap = $('#cart-content');
  wrap.innerHTML = '';

  if (!c.items?.length) {
    wrap.append(el('div', { class: 'muted small', style: 'padding:18px 0;text-align:center;', text: 'Your cart is empty. Ask Genie or browse Explore to add safe dishes.' }));
    return;
  }

  if (c.restaurantName) {
    wrap.append(el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;' }, [
      el('strong', { text: c.restaurantName }),
      c.etaMinutes ? el('span', { class: 'badge badge-neutral', text: `~${c.etaMinutes} min` }) : null,
    ]));
  }

  if (c.overBudget) {
    wrap.append(el('div', { class: 'badge badge-warn', style: 'margin-bottom:8px;', text: `Above your ${inr(state.profile.budget)} budget` }));
  }

  for (const item of c.items) {
    wrap.append(el('div', { class: 'cart-line' }, [
      el('div', {}, [
        el('div', { style: 'font-weight:600;font-size:13px;', text: item.name }),
        el('div', { class: 'small muted', text: `${inr(item.price)} each` }),
      ]),
      el('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
        el('div', { class: 'qty-ctrl' }, [
          el('button', { type: 'button', text: '−', onclick: () => setCartQty(item.dishId, item.qty - 1) }),
          el('span', { class: 'small', style: 'font-weight:700;', text: String(item.qty) }),
          el('button', { type: 'button', text: '+', onclick: () => setCartQty(item.dishId, item.qty + 1) }),
        ]),
        el('strong', { class: 'small', style: 'min-width:48px;text-align:right;', text: inr(item.price * item.qty) }),
      ]),
    ]));
  }

  const b = c.bill || { subtotal: c.total, deliveryFee: 0, platformFee: 0, taxes: 0, grandTotal: c.total };
  const freeTarget = 499;
  const pct = Math.min(100, Math.round((b.subtotal / freeTarget) * 100));
  wrap.append(el('div', { style: 'margin:12px 0;' }, [
    el('div', { class: 'small muted', text: b.subtotal >= freeTarget ? 'Free delivery unlocked!' : `Add ${inr(freeTarget - b.subtotal)} more for free delivery` }),
    el('div', { class: 'progress-bar' }, [el('div', { style: `width:${pct}%` })]),
  ]));

  wrap.append(
    el('div', { class: 'bill-row' }, [el('span', { text: 'Item total' }), el('span', { text: inr(b.subtotal) })]),
    el('div', { class: 'bill-row' }, [el('span', { text: 'Delivery fee' }), el('span', { text: b.deliveryFee === 0 ? 'FREE' : inr(b.deliveryFee) })]),
    el('div', { class: 'bill-row' }, [el('span', { text: 'Platform fee' }), el('span', { text: inr(b.platformFee) })]),
    el('div', { class: 'bill-row' }, [el('span', { text: 'GST (5%)' }), el('span', { text: inr(b.taxes) })]),
    el('div', { class: 'bill-total' }, [el('span', { text: 'To pay' }), el('span', { text: inr(b.grandTotal) })]),
  );

  wrap.append(el('button', {
    type: 'button',
    class: 'btn btn-primary btn-full',
    style: 'margin-top:12px;',
    text: c.needsExtraConfirmation ? 'Preview & Confirm (> ₹2,000)' : 'Preview & Place Order',
    onclick: () => openCheckoutPreview(),
  }));
}

$('#cart-clear-btn').onclick = async () => {
  if (!state.cart.items.length) return;
  try {
    state.cart = await api('/cart', { method: 'DELETE' });
    renderCart();
    toast('Cart cleared');
  } catch (err) {
    toast(err.message, 'error');
  }
};

async function openCheckoutPreview() {
  try {
    const preview = await api('/orders/preview', { method: 'POST' });
    const wrap = el('div');
    wrap.append(el('div', { class: 'modal-header' }, [
      el('div', {}, [
        el('h3', { style: 'margin:0;', text: 'Confirm Your Order' }),
        el('div', { class: 'small muted', text: `${preview.restaurantName ?? ''} · Guardrails verified ✓` }),
      ]),
      el('button', { class: 'btn btn-ghost btn-sm', text: '✕', onclick: closeModal }),
    ]));

    for (const i of preview.items) {
      wrap.append(el('div', { class: 'list-item' }, [
        el('span', { text: `${i.qty} × ${i.name}` }),
        el('strong', { text: inr(i.price * i.qty) }),
      ]));
    }

    const b = preview.bill;
    wrap.append(el('div', { style: 'margin:12px 0;padding:12px;background:var(--surface-2);border-radius:10px;' }, [
      el('div', { class: 'bill-row' }, [el('span', { text: 'Subtotal' }), el('span', { text: inr(b.subtotal) })]),
      el('div', { class: 'bill-row' }, [el('span', { text: 'Delivery + Platform + GST' }), el('span', { text: inr(b.deliveryFee + b.platformFee + b.taxes) })]),
      el('div', { class: 'bill-total' }, [el('span', { text: 'Grand Total' }), el('span', { text: inr(b.grandTotal) })]),
    ]));

    const hvCheck = preview.needsExtraConfirmation
      ? el('label', { style: 'display:flex;gap:8px;align-items:center;padding:10px;border-radius:10px;background:var(--warn-soft);color:var(--warn);font-size:13px;font-weight:600;margin-bottom:12px;' }, [
          el('input', { type: 'checkbox', id: 'hv-confirm-box' }),
          el('span', { text: `High-value order (${inr(preview.total)} > ₹2,000). Check to confirm a second time.` }),
        ])
      : null;
    if (hvCheck) wrap.append(hvCheck);

    wrap.append(el('div', { style: 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;' }, [
      el('button', { class: 'btn btn-secondary', text: 'Cancel', onclick: closeModal }),
      el('button', {
        class: 'btn btn-primary',
        text: 'Pay with Razorpay',
        onclick: async () => {
          const confirmHighValue = hvCheck ? $('#hv-confirm-box').checked : false;
          if (preview.needsExtraConfirmation && !confirmHighValue) {
            return toast('Please confirm the high-value checkbox first', 'error');
          }
          try {
            const rzpOrder = await api('/payments/razorpay/order', {
              method: 'POST',
              body: { confirmationId: preview.confirmationId },
            });
            if (rzpOrder.mode === 'live' && window.Razorpay) {
              const rzp = new window.Razorpay({
                key: rzpOrder.keyId,
                amount: rzpOrder.amount,
                currency: rzpOrder.currency,
                order_id: rzpOrder.providerOrderId,
                name: 'Twiggy Genie',
                description: `Safe Order (${preview.items.length} items)`,
                handler: async response => {
                  try {
                    const result = await api('/payments/razorpay/verify', {
                      method: 'POST',
                      body: {
                        razorpayOrderId: response.razorpay_order_id,
                        razorpayPaymentId: response.razorpay_payment_id,
                        razorpaySignature: response.razorpay_signature,
                        confirmHighValue,
                      },
                    });
                    closeModal();
                    await refreshCart();
                    toast(`Paid & ordered! ID: ${result.order.orderId.slice(0, 8)}`, 'success');
                    switchView('orders');
                  } catch (err) { toast(err.message, 'error'); }
                },
                theme: { color: '#f97316' },
              });
              rzp.open();
            } else {
              closeModal();
              const order = await api('/orders', {
                method: 'POST',
                body: { confirmationId: preview.confirmationId, confirmHighValue },
              });
              await refreshCart();
              toast(`Razorpay test mode: order placed (${order.orderId.slice(0, 8)})`, 'success');
              switchView('orders');
            }
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      }),
      el('button', {
        class: 'btn btn-safe',
        text: 'Place Order (COD)',
        onclick: async () => {
          const confirmHighValue = hvCheck ? $('#hv-confirm-box').checked : false;
          if (preview.needsExtraConfirmation && !confirmHighValue) {
            return toast('Please confirm the high-value checkbox first', 'error');
          }
          try {
            const order = await api('/orders', {
              method: 'POST',
              body: { confirmationId: preview.confirmationId, confirmHighValue },
            });
            closeModal();
            await refreshCart();
            toast(`Order placed! ID: ${order.orderId.slice(0, 8)}`, 'success');
            switchView('orders');
          } catch (err) {
            toast(err.message, 'error');
          }
        },
      }),
    ]));

    openModal(wrap, true);
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ---------------- GENIE AI CHAT ---------------- */
function renderWelcomeChat() {
  const log = $('#chat-log');
  log.innerHTML = '';
  log.append(el('div', {
    class: 'msg msg-bot',
    text: `Hi! I'm Genie. Everything I show respects your ${state.profile.diet} diet${state.profile.allergens.length ? ` and blocks ${state.profile.allergens.map(formatAllergen).join(', ')}` : ''} in ${state.profile.city}. Tell me what you're craving, your budget, or how fast you need it.`,
  }));
}

function appendChatRestaurants(restaurants) {
  if (!restaurants?.length) return;
  const grid = el('div', { class: 'chat-cards' });
  for (const r of restaurants.slice(0, 4)) {
    const card = el('div', { class: 'mini-rest' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;' }, [
        el('strong', { style: 'font-size:13px;', text: r.name }),
        el('button', { class: 'btn btn-ghost btn-sm', text: 'Menu', onclick: () => openRestaurantModal(r.id) }),
      ]),
    ]);
    for (const d of (r.dishes || []).slice(0, 2)) {
      card.append(el('div', { class: 'mini-dish' }, [
        el('div', { style: 'display:flex;align-items:center;gap:8px;min-width:0;' }, [
          d.imageUrl ? el('img', { src: d.imageUrl, alt: d.name, class: 'dish-thumb-sm', loading: 'lazy' }) : null,
          el('div', { style: 'min-width:0;' }, [
            el('div', { style: 'font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', text: d.name }),
            el('div', { class: 'small muted', text: `${inr(d.price)} · ${spiceDots(d.spiceLevel)}` }),
          ]),
        ]),
        el('button', {
          class: 'btn btn-secondary btn-sm',
          text: '+ Add',
          onclick: async () => {
            if (await setCartQty(d.id, 1)) toast(`Added ${d.name}`, 'success');
          },
        }),
      ]));
    }
    grid.append(card);
  }
  $('#chat-log').append(grid);
  grid.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

$('#chat-clear-btn').onclick = () => {
  state.messages = [];
  state.conversationId = null;
  state.pending = null;
  renderWelcomeChat();
};

$$('.prompt-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    $('#chat-input').value = btn.textContent;
    $('#chat-form').requestSubmit();
  });
});

$('#chat-form').onsubmit = async e => {
  e.preventDefault();
  const content = $('#chat-input').value.trim();
  if (!content) return;
  $('#chat-input').value = '';
  const sendBtn = $('#chat-send-btn');
  sendBtn.disabled = true;

  const log = $('#chat-log');
  log.append(el('div', { class: 'msg msg-user', text: content }));
  state.messages.push({ role: 'user', content });
  log.scrollTop = log.scrollHeight;

  const sentPending = state.pending;
  state.pending = null;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${state.token}` },
      body: JSON.stringify({ conversationId: state.conversationId || undefined, messages: state.messages.slice(-20), pending: sentPending }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Chat error (${res.status})`);
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const parts = (buffer + value).split('\n');
      buffer = parts.pop() || '';
      for (const raw of parts) {
        if (!raw.trim()) continue;
        const ev = JSON.parse(raw);
        if (ev.type === 'conversation') {
          state.conversationId = ev.id;
        } else if (ev.type === 'tool') {
          log.append(el('div', { class: 'msg-tool', text: `⚡ ${ev.name}(${Object.keys(ev.args || {}).length ? JSON.stringify(ev.args) : ''})` }));
        } else if (ev.type === 'restaurants') {
          appendChatRestaurants(ev.restaurants);
        } else if (ev.type === 'cart') {
          state.cart = ev.cart;
          renderCart();
        } else if (ev.type === 'pending') {
          state.pending = ev.pending;
        } else if (ev.type === 'order') {
          toast(`Order placed! ${inr(ev.order.total)}`, 'success');
          await refreshCart();
        } else if (ev.type === 'reply') {
          log.append(el('div', { class: 'msg msg-bot', text: ev.text }));
          state.messages.push({ role: 'assistant', content: ev.text });
          speakReply(ev.text);
        }
        log.scrollTop = log.scrollHeight;
      }
    }
  } catch (err) {
    log.append(el('div', { class: 'msg msg-bot', text: err.message }));
    toast(err.message, 'error');
  } finally {
    sendBtn.disabled = false;
    refreshCart();
  }
};

/* ---------------- EXPLORE ---------------- */
async function loadExplore() {
  try {
    const params = new URLSearchParams();
    const q = $('#explore-search').value.trim();
    const minRating = $('#explore-rating').value;
    if (q) params.set('query', q);
    if (minRating) params.set('min_rating', minRating);
    if (state.explore.cuisine) params.set('cuisine', state.explore.cuisine);
    if (state.explore.openOnly) params.set('open_only', 'true');

    const data = await api('/restaurants?' + params.toString());
    state.explore.restaurants = data.restaurants;
    if (!state.explore.cuisines.length) state.explore.cuisines = data.cuisines;
    renderExplore();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function renderExplore() {
  const cWrap = $('#explore-cuisines');
  cWrap.innerHTML = '';
  cWrap.append(el('button', {
    class: `chip${!state.explore.cuisine ? ' active' : ''}`,
    text: 'All cuisines',
    onclick: () => { state.explore.cuisine = ''; loadExplore(); },
  }));
  for (const c of state.explore.cuisines) {
    cWrap.append(el('button', {
      class: `chip${state.explore.cuisine === c ? ' active' : ''}`,
      text: c,
      onclick: () => { state.explore.cuisine = c; loadExplore(); },
    }));
  }

  const grid = $('#explore-grid');
  grid.innerHTML = '';
  if (!state.explore.restaurants.length) {
    grid.append(el('div', { class: 'muted', text: 'No restaurants matched your filters.' }));
    return;
  }
  for (const r of state.explore.restaurants) {
    const band = '₹'.repeat(r.priceBand || 2);
    grid.append(el('div', { class: 'rest-card', onclick: () => openRestaurantModal(r.id) }, [
      el('div', { class: 'rest-banner', style: r.imageUrl ? `background-image:url('${r.imageUrl}')` : '' }, [
        el('span', { class: r.isOpen ? 'badge badge-safe' : 'badge badge-danger', text: r.isOpen ? 'OPEN' : 'CLOSED' }),
        el('span', { class: 'badge badge-neutral', style: 'background:rgba(15,23,42,0.75);color:#fff;', text: `★ ${r.rating}` }),
      ]),
      el('div', { class: 'rest-body' }, [
        el('h3', { class: 'rest-title', text: r.name }),
        el('div', { class: 'rest-meta', text: `${r.cuisine} · ${band} · ~${r.etaMinutes} min` }),
        el('div', { style: 'margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:6px;' }, [
          el('span', { class: 'badge badge-safe', text: `${r.safeDishes}/${r.totalDishes} safe dishes` }),
          el('span', { class: 'small muted', text: r.startingPrice ? `from ${inr(r.startingPrice)}` : '' }),
        ]),
      ]),
    ]));
  }
}

let searchTimer;
$('#explore-search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadExplore, 250);
});
$('#explore-rating').addEventListener('change', loadExplore);
$('#explore-open-toggle').addEventListener('click', e => {
  state.explore.openOnly = !state.explore.openOnly;
  e.target.classList.toggle('active', state.explore.openOnly);
  loadExplore();
});

async function openRestaurantModal(id, includeBlocked = false) {
  try {
    const { restaurant: r, dishes } = await api(`/restaurants/${id}?include_blocked=${includeBlocked}`);
    const wrap = el('div');
    wrap.append(el('div', { class: 'modal-header' }, [
      el('div', {}, [
        el('h2', { style: 'margin:0 0 4px;', text: r.name }),
        el('div', { class: 'small muted', text: `${r.cuisine} · ★ ${r.rating} · Hours: ${r.openHours} · ${r.isOpen ? 'Open' : 'Closed'}` }),
        el('div', { style: 'display:flex;gap:6px;margin-top:8px;' }, [
          el('span', { class: 'badge badge-safe', text: `${r.safeDishes} safe` }),
          r.blockedDishes ? el('span', { class: 'badge badge-danger', text: `${r.blockedDishes} blocked by guardrails` }) : null,
        ]),
      ]),
      el('button', { class: 'btn btn-ghost btn-sm', text: '✕', onclick: closeModal }),
    ]));

    if (r.blockedDishes) {
      wrap.append(el('div', { style: 'margin-bottom:10px;' }, [
        el('button', {
          class: `chip${includeBlocked ? ' active' : ''}`,
          text: includeBlocked ? 'Hide blocked dishes' : `Show ${r.blockedDishes} blocked dish${r.blockedDishes > 1 ? 'es' : ''} (why filtered)`,
          onclick: () => openRestaurantModal(id, !includeBlocked),
        }),
      ]));
    }

    for (const d of dishes) {
      const inCart = state.cart.items.find(i => i.dishId === d.id)?.qty || 0;
      wrap.append(el('div', { class: `dish-row${d.safe ? '' : ' blocked'}` }, [
        el('div', { style: 'display:flex;align-items:center;gap:12px;min-width:0;' }, [
          d.imageUrl ? el('img', { src: d.imageUrl, alt: d.name, class: 'dish-thumb', loading: 'lazy' }) : null,
          el('div', {}, [
            el('div', { style: 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;' }, [
              el('strong', { text: d.name }),
              el('span', { class: 'badge badge-neutral', text: d.vegType }),
              d.jainFriendly ? el('span', { class: 'badge badge-safe', text: 'Jain ✓' }) : null,
              !d.safe ? el('span', { class: 'badge badge-danger', text: 'Blocked' }) : null,
            ]),
            el('div', { class: 'small muted', style: 'margin-top:3px;', text: `${inr(d.price)} · ★ ${d.rating} · ~${d.etaMinutes} min · ${spiceDots(d.spiceLevel)}` }),
            !d.safe && d.safetyReasons?.length
              ? el('div', { class: 'small', style: 'color:var(--danger);margin-top:3px;', text: d.safetyReasons.join(' • ') })
              : null,
          ]),
        ]),
        d.safe && r.isOpen
          ? (inCart > 0
              ? el('div', { class: 'qty-ctrl' }, [
                  el('button', { text: '−', onclick: async () => { await setCartQty(d.id, inCart - 1); openRestaurantModal(id, includeBlocked); } }),
                  el('span', { class: 'small', text: String(inCart) }),
                  el('button', { text: '+', onclick: async () => { await setCartQty(d.id, inCart + 1); openRestaurantModal(id, includeBlocked); } }),
                ])
              : el('button', {
                  class: 'btn btn-secondary btn-sm',
                  text: '+ Add',
                  onclick: async () => { if (await setCartQty(d.id, 1)) openRestaurantModal(id, includeBlocked); },
                }))
          : null,
      ]));
    }

    openModal(wrap);
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ---------------- ORDERS ---------------- */
const ORDER_STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

function stopOrderStreams() {
  for (const s of state.activeStreams) {
    try { s.abort?.(); s.close?.(); } catch {}
  }
  state.activeStreams = [];
}

function subscribeOrderStream(orderId, onUpdate) {
  const controller = new AbortController();
  state.activeStreams.push(controller);
  (async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}/stream`, {
        headers: { authorization: `Bearer ${state.token}` },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) return;
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) {
          const line = frame.split('\n').find(l => l.startsWith('data: '));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6));
          onUpdate(payload);
        }
      }
    } catch {}
  })();
}

async function loadOrders() {
  stopOrderStreams();
  try {
    const orders = await api('/orders');
    const wrap = $('#orders-list');
    wrap.innerHTML = '';
    if (!orders.length) {
      wrap.append(el('div', { class: 'card card-pad muted', text: 'No orders yet. Place your first safe order via Genie or Explore.' }));
      return;
    }
    for (const o of orders) {
      const card = buildOrderCard(o);
      wrap.append(card);
      if (o.status !== 'DELIVERED' && o.status !== 'CANCELLED') {
        subscribeOrderStream(o.orderId, updated => {
          const nextCard = buildOrderCard(updated);
          if (card.isConnected) card.replaceWith(nextCard);
        });
      }
    }
  } catch (err) {
    toast(err.message, 'error');
  }
}

function buildOrderCard(o) {
  const statusBadge = o.status === 'CANCELLED' ? 'badge-danger' : o.status === 'DELIVERED' ? 'badge-safe' : 'badge-accent';
  const currentIdx = o.status === 'CANCELLED' ? -1 : ORDER_STAGES.indexOf(o.status);

  const card = el('div', { class: 'card order-card' }, [
    el('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;' }, [
      el('div', {}, [
        el('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
          el('strong', { text: `Order #${o.orderId.slice(0, 8)}` }),
          el('span', { class: `badge ${statusBadge}`, text: o.status.replace(/_/g, ' ') }),
        ]),
        el('div', { class: 'small muted', style: 'margin-top:3px;', text: `${new Date(o.createdAt).toLocaleString()} · Total ${inr(o.total)}` }),
      ]),
      el('div', { style: 'display:flex;gap:8px;' }, [
        el('button', {
          class: 'btn btn-secondary btn-sm',
          text: 'Reorder',
          onclick: async () => {
            try {
              const res = await api(`/orders/${o.orderId}/reorder`, { method: 'POST' });
              state.cart = res.cart;
              renderCart();
              toast(res.skipped.length ? `Reordered (${res.skipped.length} unsafe item skipped)` : 'Items added to cart', 'success');
              switchView('genie');
            } catch (err) { toast(err.message, 'error'); }
          },
        }),
        o.cancellable
          ? el('button', {
              class: 'btn btn-danger btn-sm',
              text: 'Cancel',
              onclick: async () => {
                try {
                  await api(`/orders/${o.orderId}/cancel`, { method: 'POST' });
                  toast('Order cancelled');
                  loadOrders();
                } catch (err) { toast(err.message, 'error'); }
              },
            })
          : null,
      ]),
    ]),
    o.status !== 'CANCELLED'
      ? el('div', { class: 'timeline' }, ORDER_STAGES.map((st, idx) =>
          el('div', { class: `step${idx <= currentIdx ? ' done' : ''}${st === o.status ? ' current' : ''}`, text: st.replace(/_/g, ' ') })
        ))
      : null,
    el('div', { class: 'small muted', style: 'margin-top:8px;', text: o.items.map(i => `${i.qty}× ${i.name}`).join(' · ') }),
  ]);
  return card;
}

$('#orders-refresh-btn').onclick = loadOrders;

/* ---------------- PROFILE, ADDRESSES, SESSIONS, AUDIT ---------------- */
async function loadProfileView() {
  const p = state.profile;
  $('#prof-diet').value = p.diet;
  $('#prof-city').value = p.city;
  $('#prof-budget').value = p.budget;
  $('#prof-address').value = p.address || '';
  state.profAllergens = new Set(p.allergens || []);
  renderAllergenChips($('#prof-allergens'), state.profAllergens);

  const [addresses, sessions, audit] = await Promise.all([
    api('/addresses').catch(() => []),
    api('/auth/sessions').catch(() => []),
    api('/audit').catch(() => []),
  ]);

  const aWrap = $('#addresses-list');
  aWrap.innerHTML = '';
  if (!addresses.length) aWrap.append(el('div', { class: 'small muted', text: 'No saved addresses yet.' }));
  for (const a of addresses) {
    aWrap.append(el('div', { class: 'list-item' }, [
      el('div', {}, [
        el('strong', { text: a.label }),
        a.isDefault ? el('span', { class: 'badge badge-safe', style: 'margin-left:6px;', text: 'Default' }) : null,
        el('div', { class: 'small muted', text: `${a.street}, ${a.city}` }),
      ]),
      el('div', { style: 'display:flex;gap:6px;' }, [
        !a.isDefault ? el('button', {
          class: 'btn btn-secondary btn-sm', text: 'Set default',
          onclick: async () => { await api(`/addresses/${a.id}/default`, { method: 'PUT' }); state.profile = await api('/profile'); updateShieldBar(); loadProfileView(); },
        }) : null,
        el('button', {
          class: 'btn btn-ghost btn-sm', text: 'Delete',
          onclick: async () => { await api(`/addresses/${a.id}`, { method: 'DELETE' }); loadProfileView(); },
        }),
      ]),
    ]));
  }

  const sWrap = $('#sessions-list');
  sWrap.innerHTML = '';
  for (const s of sessions) {
    sWrap.append(el('div', { class: 'list-item' }, [
      el('div', {}, [
        el('strong', { text: s.deviceLabel }),
        s.current ? el('span', { class: 'badge badge-accent', style: 'margin-left:6px;', text: 'Current' }) : null,
        el('div', { class: 'small muted', text: `Created ${new Date(s.createdAt).toLocaleDateString()}` }),
      ]),
      el('span', { class: 'mono muted', text: s.id }),
    ]));
  }

  const auWrap = $('#audit-list');
  auWrap.innerHTML = '';
  if (!audit.length) auWrap.append(el('div', { class: 'small muted', text: 'No audit events recorded yet.' }));
  for (const ev of audit.slice(0, 12)) {
    auWrap.append(el('div', { class: 'list-item' }, [
      el('div', {}, [
        el('span', { class: 'mono', text: ev.action }),
        el('div', { class: 'small muted', text: new Date(ev.createdAt).toLocaleString() }),
      ]),
    ]));
  }
}

$('#profile-form').onsubmit = async e => {
  e.preventDefault();
  try {
    state.profile = await api('/profile', {
      method: 'PUT',
      body: {
        diet: $('#prof-diet').value,
        city: $('#prof-city').value,
        budget: Number($('#prof-budget').value),
        address: $('#prof-address').value.trim(),
        allergens: [...state.profAllergens],
      },
    });
    updateShieldBar();
    toast('Safety profile updated', 'success');
    loadProfileView();
  } catch (err) { toast(err.message, 'error'); }
};

$('#address-form').onsubmit = async e => {
  e.preventDefault();
  try {
    await api('/addresses', {
      method: 'POST',
      body: {
        label: $('#addr-label').value.trim(),
        city: $('#addr-city').value,
        street: $('#addr-street').value.trim(),
        isDefault: false,
      },
    });
    $('#addr-label').value = '';
    $('#addr-street').value = '';
    toast('Address saved', 'success');
    loadProfileView();
  } catch (err) { toast(err.message, 'error'); }
};

$('#logout-all-btn').onclick = async () => {
  try {
    await api('/auth/logout-all', { method: 'POST' });
    signOutLocal();
    toast('All sessions revoked');
  } catch (err) { toast(err.message, 'error'); }
};

$('#copy-token-btn').onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.token);
    toast('Bearer token copied for MCP client', 'success');
  } catch {
    toast('Could not copy to clipboard', 'error');
  }
};

async function loadChatHistory() {
  try {
    const list = await api('/conversations');
    const sel = $('#chat-history-select');
    sel.innerHTML = '';
    sel.append(el('option', { value: '', text: list.length ? 'Recent chats...' : 'No saved chats' }));
    for (const c of list) {
      sel.append(el('option', { value: c.id, text: c.title }));
    }
    if (state.conversationId) sel.value = state.conversationId;
  } catch {}
}

$('#chat-history-select').addEventListener('change', async e => {
  const id = e.target.value;
  if (!id) return;
  try {
    const conv = await api(`/conversations/${id}`);
    state.conversationId = conv.id;
    state.pending = null;
    state.messages = conv.messages.map(m => ({ role: m.role, content: m.content }));
    const log = $('#chat-log');
    log.innerHTML = '';
    for (const m of state.messages) {
      log.append(el('div', { class: `msg ${m.role === 'user' ? 'msg-user' : 'msg-bot'}`, text: m.content }));
    }
    log.scrollTop = log.scrollHeight;
  } catch (err) { toast(err.message, 'error'); }
});

async function loadOps() {
  try {
    const [overview, evals] = await Promise.all([api('/admin/overview'), api('/admin/evals')]);
    const k = overview.kpis;
    const kpiWrap = $('#ops-kpis');
    kpiWrap.innerHTML = '';
    const items = [
      ['Users', k.users],
      ['Restaurants', k.restaurants],
      ['Orders', k.orders],
      ['GMV', inr(k.gmv)],
      ['Paid Revenue', inr(k.paidRevenue)],
      ['Refunded', k.refundedPayments],
      ['Guardrail Blocks', k.guardrailBlocks],
      ['Conversations', k.conversations],
    ];
    for (const [label, value] of items) {
      kpiWrap.append(el('div', { class: 'kpi-card' }, [
        el('div', { class: 'kpi-label', text: label }),
        el('div', { class: 'kpi-value', text: String(value) }),
      ]));
    }

    const pWrap = $('#ops-payments');
    pWrap.innerHTML = '';
    if (!overview.recentPayments.length) pWrap.append(el('div', { class: 'small muted', text: 'No payments yet.' }));
    for (const p of overview.recentPayments) {
      const cls = p.status === 'PAID' ? 'badge-safe' : p.status === 'REFUNDED' ? 'badge-warn' : p.status === 'FAILED' ? 'badge-danger' : 'badge-neutral';
      pWrap.append(el('div', { class: 'list-item' }, [
        el('div', {}, [
          el('span', { class: 'mono', text: p.providerOrderId }),
          el('div', { class: 'small muted', text: `${inr(Math.round(p.amount / 100))} · ${new Date(p.createdAt).toLocaleString()}` }),
        ]),
        el('span', { class: `badge ${cls}`, text: p.status }),
      ]));
    }

    const aWrap = $('#ops-audit');
    aWrap.innerHTML = '';
    if (!overview.recentAudit.length) aWrap.append(el('div', { class: 'small muted', text: 'No audit events yet.' }));
    for (const ev of overview.recentAudit) {
      aWrap.append(el('div', { class: 'list-item' }, [
        el('div', {}, [
          el('span', { class: 'mono', text: ev.action }),
          el('div', { class: 'small muted', text: new Date(ev.createdAt).toLocaleString() }),
        ]),
      ]));
    }

    $('#ops-evals').textContent = evals.available ? evals.raw : 'No evals/RESULTS.md found yet. Run `bun run eval` with LLM credentials configured to populate.';
  } catch (err) { toast(err.message, 'error'); }
}

$('#ops-refresh-btn').onclick = loadOps;

/* ---------------- VOICE AGENT (Web Speech STT + TTS) ---------------- */
function updateVoiceUi() {
  const btn = $('#voice-tts-toggle');
  if (btn) btn.textContent = state.voiceEnabled ? 'Voice: On' : 'Voice: Off';
  const mic = $('#voice-mic-btn');
  if (mic) mic.classList.toggle('listening', state.listening);
}

function stopSpeaking() {
  try { window.speechSynthesis?.cancel(); } catch {}
}

function speakReply(text) {
  if (!state.voiceEnabled || !window.speechSynthesis || !text) return;
  stopSpeaking();
  const clean = text.replace(/[#*_`]/g, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '').trim();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'en-IN';
  utter.rate = 1.03;
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => v.lang === 'en-IN') || voices.find(v => v.lang.startsWith('en'));
  if (preferred) utter.voice = preferred;
  window.speechSynthesis.speak(utter);
}

function toggleVoiceInput() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    return toast('Voice input requires Chrome, Edge, or Safari.', 'error');
  }
  if (state.listening && state.recognition) {
    state.recognition.stop();
    return;
  }
  stopSpeaking();
  if (!state.voiceEnabled) {
    state.voiceEnabled = true;
    localStorage.setItem('twiggy_voice', '1');
  }
  const rec = new SpeechRec();
  rec.lang = 'en-IN';
  rec.interimResults = true;
  rec.continuous = false;
  state.recognition = rec;
  state.listening = true;
  updateVoiceUi();

  let finalTranscript = '';
  rec.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTranscript += piece;
      else interim += piece;
    }
    $('#chat-input').value = (finalTranscript + interim).trim();
  };
  rec.onerror = err => {
    if (err.error !== 'aborted') toast(`Voice error: ${err.error}`, 'error');
  };
  rec.onend = () => {
    state.listening = false;
    state.recognition = null;
    updateVoiceUi();
    if (finalTranscript.trim()) {
      $('#chat-input').value = finalTranscript.trim();
      $('#chat-form').requestSubmit();
    }
  };
  rec.start();
}

$('#voice-tts-toggle').onclick = () => {
  state.voiceEnabled = !state.voiceEnabled;
  localStorage.setItem('twiggy_voice', state.voiceEnabled ? '1' : '0');
  if (!state.voiceEnabled) stopSpeaking();
  updateVoiceUi();
};
$('#voice-mic-btn').onclick = toggleVoiceInput;

/* ---------------- BOOT ---------------- */
applyTheme();
updateVoiceUi();
renderAllergenChips($('#auth-allergens'), state.authAllergens);
if (state.token) {
  enterApp(state.token).catch(() => signOutLocal());
}
