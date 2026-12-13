const { User } = require('../models');
const { HttpError } = require('../lib/http');
const { readSession } = require('../services/authService');

async function sessionUser(req) {
  const id = readSession(req.headers);
  const user = await User.findByPk(id, { attributes: { exclude: ['passwordHash'] } });
  if (!user) throw new HttpError(401, 'Войдите в аккаунт.');
  return user;
}

async function authenticateToken(req, res, next) {
  req.user = await sessionUser(req);
  next();
}

async function optionalAuthentication(req, res, next) {
  if (req.headers.cookie || req.headers.authorization) {
    try {
      req.user = await sessionUser(req);
    } catch (error) {
      if (!(error instanceof HttpError) || error.status !== 401) throw error;
    }
  }
  next();
}

function isAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Действие доступно администратору.');
  next();
}

module.exports = { authenticateToken, optionalAuthentication, isAdmin };
