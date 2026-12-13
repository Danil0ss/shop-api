const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { request, loginAdmin, registerAccount } = require('./apiClient');

test('only the customer can retrieve a completed receipt with the prices from checkout', async (t) => {
  const admin = await loginAdmin();
  const post = (path, session, body) => request(path, { method: 'POST', session, body });
  const put = (path, session, body) => request(path, { method: 'PUT', session, body });

  async function register() {
    const response = await registerAccount({
      email: `${randomUUID()}@volt.test`, password: 'LocalTest-Safe26', name: 'Покупатель VOLT'
    });
    assert.equal(response.status, 201);
    return response.session;
  }

  const [customer, outsider] = await Promise.all([register(), register()]);
  const title = `Товар ${randomUUID()}`;
  const description = 'Беспроводное подключение.\nКабель в комплекте.';
  const draft = { title, description, price: '9.99', stockQuantity: 3, inStock: true };
  const created = await post('/products', admin, draft);
  assert.equal(created.status, 201);
  const product = created.result.data;
  const productPath = `/products/${product.id}`;
  t.after(() => request(productPath, { method: 'DELETE', session: admin }));

  assert.equal((await request(productPath)).result.data.description, description);
  assert.equal((await put(productPath, customer, { ...draft, description: 'Чужое изменение' })).status, 403);
  assert.equal((await put(`/cart/items/${product.id}`, customer, { quantity: 2 })).status, 200);
  const deliveryAddress = 'Минск, ул. Тестовая, 1';
  const orderResponse = await post('/orders', customer, {
    requestId: randomUUID(), customerName: 'Покупатель VOLT', phone: '+375291234567',
    deliveryMethod: 'delivery', address: deliveryAddress,
    items: [{ productId: product.id, quantity: 2, priceCents: 999 }]
  });
  assert.equal(orderResponse.status, 201);
  const { id } = orderResponse.result.data;
  const receiptPath = `/orders/${id}/receipt`;
  const receipt = (session) => request(receiptPath, { session });
  assert.equal((await receipt()).status, 401);
  assert.equal((await receipt(outsider)).status, 404);
  assert.equal((await receipt(customer)).status, 409);

  const revised = await put(productPath, admin, {
    title: 'Новое название', description: 'Обновлённое описание', price: '19.99'
  });
  assert.equal(revised.status, 200);
  assert.equal((await request(productPath)).result.data.description, 'Обновлённое описание');

  const status = (value) => request(`/orders/manage/${id}`, { method: 'PATCH', session: admin, body: { status: value } });
  assert.equal((await status('processing')).status, 200);
  assert.equal((await receipt(customer)).status, 409);
  const completed = await status('completed');
  assert.equal(completed.status, 200);
  assert.ok(completed.result.data.completedAt);
  assert.equal((await status('completed')).result.data.completedAt, completed.result.data.completedAt);
  assert.equal((await receipt(outsider)).status, 404);
  assert.equal((await receipt(admin)).status, 404);

  const response = await receipt(customer);
  assert.equal(response.status, 200);
  const { qrCode, items, ...details } = response.result.data;
  assert.deepEqual(details, {
    orderId: id, issuedAt: completed.result.data.completedAt, currency: 'BYN',
    total: '34.98', deliveryMethod: 'delivery', deliveryFee: '15.00'
  });
  assert.deepEqual(items.map(({ title, quantity, unitPrice }) => ({ title, quantity, unitPrice })), [
    { title, quantity: 2, unitPrice: '9.99' }
  ]);
  assert.match(qrCode, /^data:image\/png;base64,iVBORw0KGgo/);
});
