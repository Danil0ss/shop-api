const express = require('express');
const mongoose = require('mongoose');
const { authenticateToken, isAdmin } = require('../middlewares/authMiddleware');
const { HttpError, positiveId } = require('../lib/http');
const { listMessages, inbox, verifyCustomer, writeMessage, requireProfileName } = require('../services/supportService');

const router = express.Router();
router.use(authenticateToken);
router.use((req, res, next) => {
  if (mongoose.connection.readyState !== 1) throw new HttpError(503, 'Поддержка временно недоступна.');
  next();
});

function customerOnly(req, res, next) {
  if (req.user.role !== 'user') throw new HttpError(403, 'Откройте диалог из списка обращений.');
  next();
}

router.get('/me/messages', customerOnly, async (req, res) => {
  res.json({ success: true, data: await listMessages(req.user.id, req.query.before) });
});

router.post('/me/messages', customerOnly, async (req, res) => {
  requireProfileName(req.user);
  const { data, cooldownSeconds } = await writeMessage(req.user.id, req.user, req.body?.text);
  req.app.locals.publishSupport(req.user.id);
  res.status(201).json({ success: true, data, cooldownSeconds });
});

router.get('/inbox', isAdmin, async (req, res) => {
  res.json({ success: true, data: await inbox() });
});

router.get('/customers/:id/messages', isAdmin, async (req, res) => {
  const id = positiveId(req.params.id);
  await verifyCustomer(id);
  res.json({ success: true, data: await listMessages(id, req.query.before) });
});

router.post('/customers/:id/messages', isAdmin, async (req, res) => {
  requireProfileName(req.user);
  const id = positiveId(req.params.id);
  await verifyCustomer(id);
  const { data, cooldownSeconds } = await writeMessage(id, req.user, req.body?.text);
  req.app.locals.publishSupport(id);
  res.status(201).json({ success: true, data, cooldownSeconds });
});

module.exports = router;
