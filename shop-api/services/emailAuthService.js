const { createHmac, randomInt, randomUUID, timingSafeEqual } = require('node:crypto');
const { Op } = require('sequelize');
const { EmailChallenge, User, sequelize } = require('../models');
const { HttpError } = require('../lib/http');
const { sendEmailCode } = require('./mailService');

const lifetime = 10 * 60 * 1000;
const retention = 30 * 60 * 1000;
const resendDelay = 60 * 1000;
const maximumAttempts = 5;

function readChallengeId(id) {
  if (typeof id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    throw new HttpError(400, 'Некорректный запрос подтверждения.');
  }
  return id;
}

function codeHash(id, code) {
  return createHmac('sha256', process.env.JWT_SECRET).update(`email-auth:${id}:${code}`).digest('hex');
}

function expired() {
  return new HttpError(410, 'Код истёк. Запросите новый.');
}

function unavailable() {
  return new HttpError(410, 'Запрос подтверждения больше недействителен. Введите данные ещё раз.');
}

async function issueCode(details, previousId) {
  const id = randomUUID();
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  await EmailChallenge.destroy({ where: { expiresAt: { [Op.lt]: new Date(Date.now() - retention) } } });

  const row = await sequelize.transaction(async (transaction) => {
    await sequelize.query('SELECT pg_advisory_xact_lock(hashtext(:email))', {
      replacements: { email: details.email }, transaction
    });
    const current = await EmailChallenge.findOne({
      where: { email: details.email }, lock: transaction.LOCK.UPDATE, transaction
    });
    if (previousId && current?.id !== previousId) throw unavailable();

    const now = Date.now();
    const seconds = current ? Math.ceil((current.createdAt.getTime() + resendDelay - now) / 1000) : 0;
    if (seconds > 0) {
      throw new HttpError(429, 'Запросите новый код через минуту.', { 'Retry-After': String(seconds) });
    }
    if (details.purpose === 'register' && await User.findOne({ where: { email: details.email }, transaction })) {
      throw new HttpError(409, 'Аккаунт с таким email уже существует.');
    }
    if (current) await current.destroy({ transaction });
    return EmailChallenge.create({
      ...details, id, codeHash: codeHash(id, code), expiresAt: new Date(now + lifetime)
    }, { transaction });
  });

  try {
    await sendEmailCode(row, code);
  } catch (failure) {
    await EmailChallenge.destroy({ where: { id } });
    throw failure;
  }
  return { challengeId: id, email: row.email, resendAfter: resendDelay / 1000, expiresAt: row.expiresAt };
}

async function resendCode(value) {
  const id = readChallengeId(value);
  const old = await EmailChallenge.findByPk(id);
  if (!old || Date.now() >= old.expiresAt.getTime() + retention) throw unavailable();
  const { purpose, email, passwordHash, name, userId } = old;
  return issueCode({ purpose, email, passwordHash, name, userId }, id);
}

async function verifyCode(value, code) {
  const id = readChallengeId(value);
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new HttpError(400, 'Введите шесть цифр из письма.');

  const result = await sequelize.transaction(async (transaction) => {
    const row = await EmailChallenge.findByPk(id, { lock: transaction.LOCK.UPDATE, transaction });
    if (!row) return { error: unavailable() };
    if (row.expiresAt.getTime() <= Date.now()) return { error: expired() };
    if (row.attempts >= maximumAttempts) {
      return { error: new HttpError(429, 'Слишком много попыток. Запросите новый код.') };
    }

    if (!timingSafeEqual(Buffer.from(row.codeHash, 'hex'), Buffer.from(codeHash(id, code), 'hex'))) {
      await row.increment('attempts', { transaction });
      return { error: new HttpError(400, 'Код не совпадает. Проверьте письмо.') };
    }

    const adminEmail = process.env.SHOP_ADMIN_EMAIL?.trim().toLowerCase();
    const user = row.purpose === 'register'
      ? await User.create({
        email: row.email, name: row.name, passwordHash: row.passwordHash,
        role: row.email === adminEmail ? 'admin' : 'user'
      }, { transaction })
      : await User.findOne({ where: { id: row.userId, email: row.email }, transaction });
    await row.destroy({ transaction });
    return user ? { user, purpose: row.purpose } : { error: unavailable() };
  });
  if (result.error) throw result.error;
  return result;
}

module.exports = { issueCode, resendCode, verifyCode };
