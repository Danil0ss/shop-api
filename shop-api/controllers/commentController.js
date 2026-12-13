const { UniqueConstraintError } = require('sequelize');
const { HttpError } = require('../lib/http');
const { readMessage, requireProfileName } = require('../lib/conversation');
const {
  findProductId, findComment, listComments, reviewSummary, addComment, updateLike
} = require('../services/reviewService');

exports.list = async (req, res) => {
  const productId = await findProductId(req.params.id);
  const [page, summary] = await Promise.all([
    listComments(productId, null, req.query.before, req.user?.id),
    reviewSummary(productId, req.user?.id)
  ]);
  res.json({ success: true, data: { ...page, summary } });
};

exports.create = async (req, res) => {
  requireProfileName(req.user);
  const productId = await findProductId(req.params.id);
  const data = await addComment(productId, req.user, readMessage(req.body?.text));
  res.status(201).json({ success: true, data });
};

exports.review = async (req, res) => {
  requireProfileName(req.user);
  const productId = await findProductId(req.params.id);
  const rating = req.body?.rating;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Выберите оценку от 1 до 5.');
  try {
    const data = await addComment(productId, req.user, readMessage(req.body?.text), { rating });
    req.app.locals.publishCatalog();
    res.status(201).json({ success: true, data });
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new HttpError(409, 'Вы уже оставили оценку этому товару.');
    throw error;
  }
};

async function rootComment(productId, commentId) {
  const comment = await findComment(productId, commentId);
  if (comment.parentId !== null) throw new HttpError(400, 'Ответ можно добавить к основному комментарию.');
  return comment;
}

exports.listReplies = async (req, res) => {
  const productId = await findProductId(req.params.id);
  const { id } = await rootComment(productId, req.params.commentId);
  const data = await listComments(productId, id, req.query.before, req.user?.id);
  res.json({ success: true, data });
};

exports.reply = async (req, res) => {
  requireProfileName(req.user);
  const productId = await findProductId(req.params.id);
  const { id } = await rootComment(productId, req.params.commentId);
  const data = await addComment(productId, req.user, readMessage(req.body?.text), { parentId: id });
  res.status(201).json({ success: true, data });
};

exports.like = async (req, res) => {
  const productId = await findProductId(req.params.id);
  const { id } = await findComment(productId, req.params.commentId);
  const data = await updateLike(id, req.user.id, req.method === 'PUT');
  res.json({ success: true, data });
};
