const { User } = require('../models');
const { HttpError } = require('../lib/http');
const { readProfileName } = require('../lib/conversation');
const {
  readCredentials, publicUser, openSession, sessionCookie, cookieOptions, hashPassword, checkPassword
} = require('../services/authService');
const { issueCode, resendCode, verifyCode } = require('../services/emailAuthService');

exports.register = async (req, res) => {
  const { email, password } = readCredentials(req.body, true);
  const name = req.body.name === undefined ? null : readProfileName(req.body.name);
  const data = await issueCode({ purpose: 'register', email, name, passwordHash: await hashPassword(password) });
  res.status(202).json({ success: true, data });
};

exports.login = async (req, res) => {
  const { email, password } = readCredentials(req.body);
  const user = await User.findOne({ where: { email } });
  if (!user || !(await checkPassword(password, user.passwordHash))) {
    throw new HttpError(401, 'Неверный email или пароль.');
  }
  const data = await issueCode({ purpose: 'login', email, userId: user.id });
  res.status(202).json({ success: true, data });
};

exports.confirm = async (req, res) => {
  const { user, purpose } = await verifyCode(req.body?.challengeId, req.body?.code);
  openSession(res, user);
  res.status(purpose === 'register' ? 201 : 200).json({ success: true, data: publicUser(user) });
};

exports.resend = async (req, res) => {
  const data = await resendCode(req.body?.challengeId);
  res.status(202).json({ success: true, data });
};

exports.logout = (req, res) => {
  res.clearCookie(sessionCookie, cookieOptions);
  res.status(204).end();
};

exports.getProfile = (req, res) => {
  res.json({ success: true, data: publicUser(req.user) });
};

exports.updateProfile = async (req, res) => {
  await req.user.update({ name: readProfileName(req.body?.name) });
  res.json({ success: true, data: publicUser(req.user) });
};
