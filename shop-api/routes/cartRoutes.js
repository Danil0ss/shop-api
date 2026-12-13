const express = require('express');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { positiveId } = require('../lib/http');
const { getCart, setCartQuantity, mergeCart, readQuantity, readLines } = require('../services/cartService');

const router = express.Router();
router.use(authenticateToken);

router.get('/', async (req, res) => {
  res.json({ success: true, data: await getCart(req.user.id) });
});

router.put('/items/:id', async (req, res) => {
  const cart = await setCartQuantity(req.user.id, positiveId(req.params.id), readQuantity(req.body?.quantity));
  res.json({ success: true, data: cart });
});

router.delete('/items/:id', async (req, res) => {
  const cart = await setCartQuantity(req.user.id, positiveId(req.params.id), 0);
  res.json({ success: true, data: cart });
});

router.post('/merge', async (req, res) => {
  const cart = await mergeCart(req.user.id, readLines(req.body?.items));
  res.json({ success: true, data: cart });
});

module.exports = router;
