const express = require('express');
const { authenticateToken, isAdmin } = require('../middlewares/authMiddleware');
const { positiveId } = require('../lib/http');
const { readCheckout, placeOrder, listOrders, changeStatus } = require('../services/orderService');
const { getOrderReceipt } = require('../services/receiptService');

const router = express.Router();
router.use(authenticateToken);

function sendOrderStatus(req, res, { order, changed }) {
  if (changed) {
    if (order.status === 'cancelled') req.app.locals.publishCatalog();
    req.app.locals.publishOrder(order.userId, { id: order.id, status: order.status });
  }
  res.json({ success: true, data: order });
}

router.get('/', async (req, res) => {
  res.json({ success: true, data: await listOrders(req.user.id) });
});

router.post('/', async (req, res) => {
  const { order, created } = await placeOrder(req.user.id, readCheckout(req.body));
  if (created) req.app.locals.publishCatalog();
  res.status(created ? 201 : 200).json({ success: true, data: order });
});

router.get('/manage', isAdmin, async (req, res) => {
  res.json({ success: true, data: await listOrders(req.user.id, true) });
});

router.get('/:id/receipt', async (req, res) => {
  const data = await getOrderReceipt(req.user.id, positiveId(req.params.id));
  res.json({ success: true, data });
});

router.post('/:id/cancel', async (req, res) => {
  const result = await changeStatus(positiveId(req.params.id), req.user, 'cancelled');
  sendOrderStatus(req, res, result);
});

router.patch('/manage/:id', isAdmin, async (req, res) => {
  const result = await changeStatus(positiveId(req.params.id), req.user, req.body?.status, true);
  sendOrderStatus(req, res, result);
});

module.exports = router;
