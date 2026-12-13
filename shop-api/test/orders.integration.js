const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { request, loginAdmin, registerAccount } = require('./apiClient');

test('checkout serializes stock, keeps the price snapshot and restores stock once on cancellation', async (t) => {
  const admin = await loginAdmin();

  async function register() {
    const buyer = await registerAccount({ email: `${randomUUID()}@volt.test`, password: 'LocalTest-Safe26', role: 'admin' });
    assert.equal(buyer.status, 201);
    assert.equal(buyer.result.data.role, 'user');
    assert.ok(buyer.session);
    return buyer.session;
  }

  const sessions = await Promise.all([register(), register()]);
  const { status, result } = await request('/products', {
    method: 'POST', session: admin,
    body: { title: `Проверка ${randomUUID()}`, price: '9.99', stockQuantity: 1, inStock: true }
  });
  assert.equal(status, 201);
  const product = result.data;
  const itemPath = `/cart/items/${product.id}`;
  t.after(() => request(`/products/${product.id}`, { method: 'DELETE', session: admin }));

  const unauthorized = await request('/orders/manage', { session: sessions[0] });
  assert.equal(unauthorized.status, 403);
  const forbiddenOrigin = await request('/auth/logout', {
    method: 'POST', origin: 'https://other.invalid', session: sessions[0]
  });
  assert.equal(forbiddenOrigin.status, 403);

  const added = await Promise.all(sessions.map((session) =>
    request(itemPath, { method: 'PUT', session, body: { quantity: 1 } })
  ));
  assert.deepEqual(added.map((entry) => entry.status), [200, 200]);

  const payloads = sessions.map(() => ({
    requestId: randomUUID(), customerName: 'Покупатель', phone: '+375291234567',
    deliveryMethod: 'delivery', address: 'Минск, ул. Тестовая, 1',
    items: [{ productId: product.id, quantity: 1, priceCents: 999 }]
  }));
  function checkout(session, body) {
    return request('/orders', { method: 'POST', session, body });
  }

  const changedPrice = await checkout(sessions[0], {
    ...payloads[0], items: [{ ...payloads[0].items[0], priceCents: 998 }]
  });
  assert.equal(changedPrice.status, 409);

  const parallel = await Promise.all(sessions.map((session, index) => checkout(session, payloads[index])));
  assert.deepEqual(parallel.map((entry) => entry.status).sort(), [201, 409]);
  const winner = parallel.findIndex((entry) => entry.status === 201);
  const { id, items, total } = parallel[winner].result.data;
  assert.equal(total, '24.99');
  assert.equal(items[0].unitPrice, '9.99');

  const duplicate = await checkout(sessions[winner], payloads[winner]);
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.result.data.id, id);
  const winningCart = await request('/cart', { session: sessions[winner] });
  const losingCart = await request('/cart', { session: sessions[1 - winner] });
  assert.equal(winningCart.result.data.items.length, 0);
  assert.equal(losingCart.result.data.items[0].availableQuantity, 0);
  assert.equal((await request(`/products/${product.id}`)).result.data.stockQuantity, 0);

  const cancel = (session) => request(`/orders/${id}/cancel`, { method: 'POST', session });
  const anotherBuyer = await cancel(sessions[1 - winner]);
  assert.equal(anotherBuyer.status, 404);
  assert.deepEqual((await request('/orders', { session: sessions[1 - winner] })).result.data, []);

  const cancellations = await Promise.all([cancel(sessions[winner]), cancel(sessions[winner])]);
  assert.deepEqual(cancellations.map((entry) => entry.status), [200, 200]);
  assert.equal((await request(`/products/${product.id}`)).result.data.stockQuantity, 1);

  const anotherOrder = await checkout(sessions[1 - winner], payloads[1 - winner]);
  assert.equal(anotherOrder.status, 201);
  const manage = (status) => request(`/orders/manage/${anotherOrder.result.data.id}`, {
    method: 'PATCH', session: admin, body: { status }
  });
  assert.equal((await manage('processing')).status, 200);
  assert.equal((await request(`/products/${product.id}`)).result.data.stockQuantity, 0);
  assert.equal((await manage('cancelled')).status, 200);
  assert.equal((await manage('cancelled')).status, 200);
  assert.equal((await request(`/products/${product.id}`)).result.data.stockQuantity, 1);

  assert.equal((await request(`/orders/${id}/receipt`, { session: sessions[winner] })).status, 409);
  const archived = await request(`/products/${product.id}`, { method: 'DELETE', session: admin });
  assert.equal(archived.status, 200);
  assert.equal((await request(`/products/${product.id}`)).status, 404);
  assert.equal((await request('/orders', { session: sessions[winner] })).result.data[0].items[0].title, product.title);
});
