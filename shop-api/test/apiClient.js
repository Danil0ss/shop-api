const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
require('dotenv').config({ quiet: true });

const base = process.env.SHOP_TEST_API;
const inbox = process.env.SHOP_TEST_INBOX;
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

async function request(path, { method = 'GET', body, session, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session) headers.Cookie = session;
  if (origin) headers.Origin = origin;
  const api = new URL(base);
  const apiPath = api.pathname.replace(/\/$/, '') + path;
  const response = await fetch(new URL(apiPath, api), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
  const result = response.status === 204 ? null : await response.json();
  return {
    status: response.status,
    result,
    session: response.headers.get('set-cookie')?.split(';')[0],
    retryAfter: response.headers.get('retry-after')
  };
}

async function readEmailCode({ email, challengeId }) {
  assert.ok(inbox, 'Set SHOP_TEST_INBOX to the test Mailpit inbox.');
  const search = new URL('/api/v1/search', inbox);
  search.searchParams.set('query', 'to:' + email);

  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(search, { signal: AbortSignal.timeout(3000) });
    assert.equal(response.status, 200);
    const { messages } = await response.json();
    for (const { ID } of messages) {
      const headers = await fetch(new URL(`/api/v1/message/${ID}/headers`, inbox)).then((item) => item.json());
      const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === 'x-volt-challenge');
      if (!entry || ![].concat(entry[1]).includes(challengeId)) continue;

      const message = await fetch(new URL(`/api/v1/message/${ID}`, inbox)).then((item) => item.json());
      const code = message.Text.match(/^Код: (\d{6})/m)?.[1];
      assert.ok(code, 'The verification email contains a six-digit code.');
      return code;
    }
    await delay(100);
  }
  assert.fail('Verification email did not arrive in the test inbox.');
}

function confirmEmail(challengeId, code) {
  return request('/auth/confirm', { method: 'POST', body: { challengeId, code } });
}

async function verifiedAccount(path, body) {
  const started = await request(path, { method: 'POST', body });
  assert.equal(started.status, 202, JSON.stringify(started.result));
  assert.equal(started.session, undefined);
  const challenge = started.result.data;
  return confirmEmail(challenge.challengeId, await readEmailCode(challenge));
}

async function loginAdmin() {
  assert.ok(base && ADMIN_EMAIL && ADMIN_PASSWORD, 'Set SHOP_TEST_API, ADMIN_EMAIL and ADMIN_PASSWORD for disposable databases.');
  const admin = await verifiedAccount('/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert.equal(admin.status, 200);
  assert.equal(admin.result.data.role, 'admin');
  return admin.session;
}

const registerAccount = (body) => verifiedAccount('/auth/register', body);

module.exports = { request, loginAdmin, registerAccount, readEmailCode, confirmEmail };
