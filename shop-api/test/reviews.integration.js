const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { request, loginAdmin, registerAccount } = require('./apiClient');

test('existing comments, ratings, replies and per-user likes share a product discussion', async (t) => {
  const admin = await loginAdmin();
  const post = (path, session, body) => request(path, { method: 'POST', session, body });
  const get = (path, session) => request(path, { session });

  async function createProduct() {
    const response = await post('/products', admin, { title: randomUUID(), price: '9.99', stockQuantity: 2 });
    assert.equal(response.status, 201);
    const path = `/products/${response.result.data.id}`;
    t.after(() => request(path, { method: 'DELETE', session: admin }));
    return path;
  }

  async function register(name) {
    const response = await registerAccount({
      email: `${randomUUID()}@volt.test`, password: 'LocalTest-Safe26', name
    });
    assert.equal(response.status, 201);
    return response.session;
  }

  const [product, otherProduct, first, second] = await Promise.all([
    createProduct(), createProduct(), register('Алина Волкова'), register('Олег Петров')
  ]);
  const comments = product + '/comments';
  const review = product + '/reviews';
  const old = await post(comments, first, { text: 'Комментарий без оценки' });
  assert.equal(old.status, 201);
  assert.equal(old.result.data.rating, null);
  assert.equal((await post(review, undefined, { rating: 5, text: 'Гость' })).status, 401);
  assert.equal((await post(review, first, { rating: 6, text: 'Неверная оценка' })).status, 400);

  const firstReview = await post(review, first, { rating: 5, text: 'Понравился звук' });
  const secondReview = await post(review, second, { rating: 4, text: 'Удобные наушники' });
  assert.equal(firstReview.status, 201);
  assert.equal(secondReview.status, 201);
  assert.equal((await post(review, first, { rating: 1, text: 'Повторная оценка' })).status, 409);

  const id = firstReview.result.data.id;
  const like = (method, session, path = comments) => request(`${path}/${id}/like`, { method, session });
  assert.equal((await like('PUT', undefined)).status, 401);
  const responses = await Promise.all([like('PUT', second), like('PUT', second)]);
  assert.ok(responses.every((response) => response.status === 200 && response.result.data.likeCount === 1));
  assert.equal((await like('PUT', second, otherProduct + '/comments')).status, 404);

  const replies = `${comments}/${id}/replies`;
  assert.equal((await post(replies, undefined, { text: 'Без входа' })).status, 401);
  const reply = await post(replies, second, { text: 'Согласен с отзывом' });
  assert.equal(reply.status, 201);
  assert.equal(reply.result.data.parentId, id);
  const returnedReply = (await get(replies, first)).result.data.entries[0];
  assert.equal(returnedReply.authorName, 'Олег Петров');
  assert.equal(returnedReply.rating, null);
  assert.equal((await post(`${comments}/${returnedReply.id}/replies`, first, { text: 'Вложенный ответ' })).status, 400);
  const replyLike = await request(`${comments}/${returnedReply.id}/like`, { method: 'PUT', session: first });
  assert.equal(replyLike.result.data.likeCount, 1);

  const personal = (await get(comments, second)).result.data;
  assert.deepEqual(personal.summary, { average: 4.5, ratingCount: 2, commentCount: 3, hasReview: true });
  assert.equal(personal.entries.find((entry) => entry.id === id).liked, true);
  assert.equal(personal.entries.find((entry) => entry.id === id).replyCount, 1);
  assert.equal(personal.entries.find((entry) => entry.id === old.result.data.id).rating, null);
  const catalog = (await get('/products')).result.data;
  const rated = catalog.find(({ id }) => product === `/products/${id}`);
  const unrated = catalog.find(({ id }) => otherProduct === `/products/${id}`);
  assert.equal(rated.ratingAverage, personal.summary.average);
  assert.equal(rated.ratingCount, personal.summary.ratingCount);
  assert.equal(unrated.ratingAverage, null);
  assert.equal(unrated.ratingCount, 0);

  const guest = (await get(comments)).result.data;
  assert.equal(guest.summary.hasReview, false);
  assert.equal(guest.entries.find((entry) => entry.id === id).liked, false);
  assert.equal(guest.entries.find((entry) => entry.id === id).likeCount, 1);
  assert.deepEqual((await like('DELETE', second)).result.data, { liked: false, likeCount: 0 });
  assert.deepEqual((await like('DELETE', second)).result.data, { liked: false, likeCount: 0 });
});
