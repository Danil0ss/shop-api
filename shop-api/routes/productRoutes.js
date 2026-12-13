const express = require('express');
const productController = require('../controllers/productController');
const commentController = require('../controllers/commentController');
const { authenticateToken, optionalAuthentication, isAdmin } = require('../middlewares/authMiddleware');

const router = express.Router();
router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);
router.get('/:id/comments', optionalAuthentication, commentController.list);
router.post('/:id/comments', authenticateToken, commentController.create);
router.post('/:id/reviews', authenticateToken, commentController.review);
router.get('/:id/comments/:commentId/replies', optionalAuthentication, commentController.listReplies);
router.post('/:id/comments/:commentId/replies', authenticateToken, commentController.reply);
router.put('/:id/comments/:commentId/like', authenticateToken, commentController.like);
router.delete('/:id/comments/:commentId/like', authenticateToken, commentController.like);

router.post('/', authenticateToken, isAdmin, productController.createProduct);
router.put('/:id', authenticateToken, isAdmin, productController.updateProduct);
router.delete('/:id', authenticateToken, isAdmin, productController.deleteProduct);

module.exports = router;
