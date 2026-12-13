const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middlewares/authMiddleware');

const router = express.Router();
const limit = (requests) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: requests,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, error: 'Слишком много запросов. Попробуйте позже.' }
});
const sendLimit = limit(40);
const confirmLimit = limit(120);

router.post('/register', sendLimit, authController.register);
router.post('/login', sendLimit, authController.login);
router.post('/confirm', confirmLimit, authController.confirm);
router.post('/resend-code', sendLimit, authController.resend);
router.post('/logout', authController.logout);
router.get('/profile', authenticateToken, authController.getProfile);
router.patch('/profile', authenticateToken, authController.updateProfile);

module.exports = router;
