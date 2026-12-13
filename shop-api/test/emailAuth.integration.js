const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { request, readEmailCode, confirmEmail } = require('./apiClient');

test('signup and login require an emailed code, prevent replay and limit incorrect attempts', async () => {
  const credentials = { email: `${randomUUID()}@volt.test`, password: 'EmailCode-Test26', name: 'Покупатель VOLT' };
  const post = (path, body) => request(path, { method: 'POST', body });
  const register = await post('/auth/register', credentials);
  assert.equal(register.status, 202, JSON.stringify(register.result));
  assert.equal(register.session, undefined);
  const signup = register.result.data;
  assert.equal(signup.code, undefined);
  assert.equal((await post('/auth/login', credentials)).status, 401);
  const earlyResend = await post('/auth/resend-code', { challengeId: signup.challengeId });
  assert.equal(earlyResend.status, 429);
  assert.ok(Number(earlyResend.retryAfter) > 0);
  const originalCode = await readEmailCode(signup);

  const activated = await confirmEmail(signup.challengeId, originalCode);
  assert.equal(activated.status, 201);
  assert.ok(activated.session);
  assert.equal(activated.result.data.email, credentials.email);
  assert.equal((await confirmEmail(signup.challengeId, originalCode)).status, 410);

  assert.equal((await post('/auth/login', { ...credentials, password: 'wrong-password' })).status, 401);
  const login = await post('/auth/login', credentials);
  assert.equal(login.status, 202);
  assert.equal(login.session, undefined);
  const pending = login.result.data;
  const code = await readEmailCode(pending);
  const wrong = code === '000000' ? '000001' : '000000';
  assert.equal((await confirmEmail(pending.challengeId, wrong)).status, 400);
  const loggedIn = await confirmEmail(pending.challengeId, code);
  assert.equal(loggedIn.status, 200);
  assert.ok(loggedIn.session);
  assert.equal((await request('/auth/profile', { session: loggedIn.session })).result.data.email, credentials.email);

  const locked = (await post('/auth/login', credentials)).result.data;
  const lockedCode = await readEmailCode(locked);
  const incorrect = lockedCode === '000000' ? '000001' : '000000';
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal((await confirmEmail(locked.challengeId, incorrect)).status, 400);
  }
  assert.equal((await confirmEmail(locked.challengeId, lockedCode)).status, 429);
});
