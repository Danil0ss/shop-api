const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { HttpError } = require('../lib/http');

const sessionCookie = 'shop_session';
const sessionDuration = 8 * 60 * 60 * 1000;
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/'
};

function readCredentials(input, registering = false) {
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = input?.password;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Введите корректный email.');
  }
  if (typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password) > 72) {
    throw new HttpError(400, 'Введите пароль длиной не более 72 байт.');
  }
  if (registering && password.length < 8) {
    throw new HttpError(400, 'Пароль должен содержать минимум 8 символов.');
  }
  return { email, password };
}

function publicUser({ id, email, role, name, createdAt }) {
  return { id, email, role, name, createdAt };
}

function openSession(res, user) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: sessionDuration / 1000 });
  res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionDuration });
  return token;
}

function readSession(headers) {
  const bearer = headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  const cookie = (headers.cookie || '').split(/;\s*/).find((part) => part.startsWith(`${sessionCookie}=`));
  const token = bearer || cookie?.slice(sessionCookie.length + 1);
  if (!token) throw new HttpError(401, 'Войдите в аккаунт.');
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!Number.isInteger(id) || id < 1) throw new Error('Invalid account ID');
    return id;
  } catch {
    throw new HttpError(401, 'Сессия истекла. Войдите снова.');
  }
}

module.exports = {
  readCredentials, publicUser, openSession, readSession, sessionCookie, cookieOptions,
  hashPassword: (password) => bcrypt.hash(password, 12),
  checkPassword: (password, hash) => bcrypt.compare(password, hash)
};
