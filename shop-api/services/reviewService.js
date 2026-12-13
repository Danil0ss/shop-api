const { Op, QueryTypes, col, fn } = require('sequelize');
const { Product, ProductComment, ProductCommentLike, sequelize } = require('../models');
const { HttpError, positiveId } = require('../lib/http');
const { PAGE_SIZE, pageOf } = require('../lib/conversation');

async function findProductId(value) {
  const id = positiveId(value);
  if (!(await Product.findByPk(id, { attributes: ['id'] }))) throw new HttpError(404, 'Товар не найден.');
  return id;
}

async function findComment(productId, value) {
  const id = positiveId(value);
  const comment = await ProductComment.findOne({ where: { id, productId }, attributes: ['id', 'parentId'] });
  if (!comment) throw new HttpError(404, 'Комментарий не найден.');
  return comment;
}

async function reactionStats(ids, viewerId) {
  if (!ids.length) return new Map();
  const [counts, liked] = await Promise.all([
    ProductCommentLike.findAll({
      where: { commentId: ids },
      attributes: ['commentId', [fn('COUNT', col('userId')), 'count']],
      group: ['commentId'], raw: true
    }),
    viewerId ? ProductCommentLike.findAll({ where: { commentId: ids, userId: viewerId }, attributes: ['commentId'], raw: true }) : []
  ]);
  const likedIds = new Set(liked.map(({ commentId }) => commentId));
  return new Map(counts.map(({ commentId, count }) => [
    commentId, { likeCount: Number(count), liked: likedIds.has(commentId) }
  ]));
}

function serialize({ id, text, createdAt, rating, parentId, author }, reaction, replyCount = 0) {
  return {
    id, text, createdAt, rating: rating ?? null, parentId: parentId ?? null,
    authorName: author.name, likeCount: reaction?.likeCount ?? 0, liked: reaction?.liked ?? false, replyCount
  };
}

async function listComments(productId, parentId, before, viewerId) {
  const where = { productId, parentId };
  if (before !== undefined) where.id = { [Op.lt]: positiveId(before) };
  const rows = await ProductComment.findAll({
    where, include: [{ association: 'author', attributes: ['name'] }],
    order: [['id', 'DESC']], limit: PAGE_SIZE + 1
  });
  const ids = rows.slice(0, PAGE_SIZE).map(({ id }) => id);
  const [reactions, replies] = await Promise.all([
    reactionStats(ids, viewerId),
    parentId === null && ids.length ? ProductComment.findAll({
      where: { parentId: ids }, attributes: ['parentId', [fn('COUNT', col('id')), 'count']],
      group: ['parentId'], raw: true
    }) : []
  ]);
  const replyCounts = new Map(replies.map((row) => [row.parentId, Number(row.count)]));
  const page = pageOf(rows);
  return {
    ...page,
    entries: page.entries.map((entry) => serialize(entry, reactions.get(entry.id), replyCounts.get(entry.id)))
  };
}

async function reviewSummary(productId, viewerId) {
  const [summary] = await sequelize.query(`
    SELECT AVG("rating") AS average, COUNT("rating") AS "ratingCount", COUNT(*) AS "commentCount",
           BOOL_OR("authorId" = :viewerId AND "rating" IS NOT NULL) AS "hasReview"
    FROM "ProductComments" WHERE "productId" = :productId AND "parentId" IS NULL
  `, { replacements: { productId, viewerId: viewerId ?? null }, type: QueryTypes.SELECT });
  return {
    average: summary.average === null ? null : Number(summary.average),
    ratingCount: Number(summary.ratingCount), commentCount: Number(summary.commentCount),
    hasReview: Boolean(summary.hasReview)
  };
}

async function addComment(productId, author, text, { rating = null, parentId = null } = {}) {
  const row = await ProductComment.create({ productId, authorId: author.id, text, rating, parentId });
  return serialize({ ...row.get(), author });
}

async function updateLike(commentId, userId, liked) {
  const where = { commentId, userId };
  if (liked) await ProductCommentLike.findOrCreate({ where });
  else await ProductCommentLike.destroy({ where });
  return { liked, likeCount: await ProductCommentLike.count({ where: { commentId } }) };
}

async function withProductRatings(products) {
  if (!products.length) return [];

  const ratings = await ProductComment.findAll({
    where: { productId: products.map(({ id }) => id), rating: { [Op.ne]: null } },
    attributes: ['productId', [fn('AVG', col('rating')), 'average'], [fn('COUNT', col('rating')), 'count']],
    group: ['productId'],
    raw: true
  });
  const byProduct = new Map(ratings.map(({ productId, average, count }) => [
    productId, { ratingAverage: Number(average), ratingCount: Number(count) }
  ]));
  return products.map((product) => ({
    ...product.get({ plain: true }),
    ...(byProduct.get(product.id) ?? { ratingAverage: null, ratingCount: 0 })
  }));
}

module.exports = { findProductId, findComment, listComments, reviewSummary, addComment, updateLike, withProductRatings };
