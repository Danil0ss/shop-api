const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { request, loginAdmin, registerAccount } = require('./apiClient');

test('named product comments are public and support conversations are private to the buyer and staff', async (t) => {
  const admin = await loginAdmin();
  const marker = randomUUID();
  const post = (path, session, body) => request(path, { method: 'POST', session, body });
  const get = (path, session) => request(path, { session });
  const profile = (session, name) => request('/auth/profile', { method: 'PATCH', session, body: { name } });
  assert.equal((await profile(admin, 'Сотрудник VOLT')).status, 200);

  const first = await registerAccount({ email: `${marker}@volt.test`, password: 'LocalTest-Safe26' });
  assert.equal(first.status, 201);
  const second = await registerAccount({
    email: `second-${marker}@volt.test`, password: 'LocalTest-Safe26', name: 'Другой Покупатель'
  });
  assert.equal(second.status, 201);

  const product = await post('/products', admin, { title: marker, price: '9.99', stockQuantity: 2 });
  assert.equal(product.status, 201);
  const productPath = `/products/${product.result.data.id}`;
  t.after(() => request(productPath, { method: 'DELETE', session: admin }));

  const comments = productPath + '/comments';
  const chat = '/support/me/messages';
  assert.equal((await post(comments, undefined, { text: 'Комментарий' })).status, 401);
  assert.equal((await get(chat)).status, 401);
  assert.equal((await post(comments, first.session, { text: 'Комментарий' })).status, 409);
  assert.equal((await post(chat, first.session, { text: 'Вопрос' })).status, 409);
  assert.equal((await profile(first.session, 'Анна Волкова')).status, 200);
  assert.equal((await post(comments, first.session, { text: 'Комментарий', authorName: 'Чужое имя' })).status, 201);

  const published = (await get(comments)).result.data.entries[0];
  assert.equal(published.authorName, 'Анна Волкова');
  assert.equal(published.text, 'Комментарий');
  assert.equal(published.authorId, undefined);

  const question = await post(chat, first.session, { text: `Вопрос ${marker}`, customerId: second.result.data.id });
  assert.equal(question.status, 201);
  assert.equal(question.result.data.authorName, 'Анна Волкова');
  const customerId = first.result.data.id;
  const staffPath = `/support/customers/${customerId}/messages`;
  assert.equal((await get(staffPath, second.session)).status, 403);
  assert.equal((await post(staffPath, second.session, { text: 'Ответ' })).status, 403);
  assert.equal((await get('/support/inbox', first.session)).status, 403);
  assert.deepEqual((await get(chat, second.session)).result.data.entries, []);

  const inbox = (await get('/support/inbox', admin)).result.data;
  assert.ok(inbox.some((row) => row.customerId === customerId && row.customerName === 'Анна Волкова'));
  assert.equal((await get(staffPath, admin)).result.data.entries[0].id, question.result.data.id);
  const reply = await post(staffPath, admin, { text: 'Ответ поддержки' });
  assert.equal(reply.status, 201);
  assert.equal(reply.result.data.authorName, 'Сотрудник VOLT');

  assert.equal((await profile(first.session, 'Анна Орлова')).status, 200);
  assert.equal((await get(comments)).result.data.entries[0].authorName, 'Анна Орлова');
  const history = (await get(chat, first.session)).result.data.entries;
  assert.deepEqual(history.map(({ authorName, text }) => [authorName, text]), [
    ['Анна Орлова', `Вопрос ${marker}`], ['Сотрудник VOLT', 'Ответ поддержки']
  ]);
});

test('support throttles parallel messages from the same customer without delaying another account', async () => {
  const post = (path, session, body) => request(path, { method: 'POST', session, body });
  async function register() {
    const response = await registerAccount({
      email: `${randomUUID()}@volt.test`, password: 'LocalTest-Safe26', name: 'Покупатель VOLT'
    });
    assert.equal(response.status, 201);
    return response.session;
  }

  const [first, second] = await Promise.all([register(), register()]);
  const path = '/support/me/messages';
  const send = (session) => post(path, session, { text: 'Вопрос о доставке' });
  assert.equal((await post(path, first, { text: ' ' })).status, 400);

  const attempts = await Promise.all(Array.from({ length: 5 }, () => send(first)));
  const accepted = attempts.find(({ status }) => status === 201);
  assert.equal(accepted?.result.cooldownSeconds, 3);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 429, 429, 429, 429]);
  assert.ok(attempts.filter(({ status }) => status === 429)
    .every(({ retryAfter }) => Number(retryAfter) >= 1 && Number(retryAfter) <= 3));

  assert.equal((await send(second)).status, 201);
  const history = await request(path, { session: first });
  assert.equal(history.result.data.entries.length, 1);

  await delay(accepted.result.cooldownSeconds * 1000);
  assert.equal((await send(first)).status, 201);
});
