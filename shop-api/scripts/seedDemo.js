require('dotenv').config({ quiet: true });
const { randomBytes } = require('node:crypto');
const { Op } = require('sequelize');
const { Product, ProductComment, User, sequelize } = require('../models');
const { hashPassword } = require('../services/authService');
const { products, reviewers, reviews } = require('../data/showcase');

const day = 24 * 60 * 60 * 1000;
const daysBefore = (date, days) => new Date(date.getTime() - days * day);

async function seedProducts(now, transaction) {
  const existing = await Product.findAll({
    where: { title: products.map(({ title }) => title) },
    attributes: ['title'], paranoid: false, transaction
  });
  const existingTitles = new Set(existing.map(({ title }) => title));
  const pending = products.filter(({ title }) => !existingTitles.has(title)).map(({ image, ...product }) => ({
    ...product,
    inStock: product.stockQuantity > 0,
    imageUrl: '/products-media/' + image,
    createdAt: daysBefore(now, 60)
  }));
  await Product.bulkCreate(pending, { transaction, validate: true });
  return pending.length;
}

async function seedReviewers(now, transaction) {
  const identities = Object.entries(reviewers).map(([key, name]) => ({
    key, name: name + ' · демо', email: `${key}@reviews.volt-demo.invalid`
  }));
  const existing = await User.findAll({ where: { email: identities.map(({ email }) => email) }, transaction });
  const byEmail = new Map(existing.map((user) => [user.email, user]));
  const pending = await Promise.all(identities.filter(({ email }) => !byEmail.has(email)).map(async ({ name, email }) => ({
    name, email, role: 'user', createdAt: daysBefore(now, 90),
    passwordHash: await hashPassword(randomBytes(32).toString('base64url'))
  })));
  const created = await User.bulkCreate(pending, { transaction, validate: true });
  for (const user of created) byEmail.set(user.email, user);

  const authors = new Map();
  for (const { key, name, email } of identities) {
    const user = byEmail.get(email);
    if (user.name === name && user.role === 'user') authors.set(key, user);
  }
  return authors;
}

async function seedReviews(now, transaction) {
  const authors = await seedReviewers(now, transaction);
  const items = await Product.findAll({
    where: { title: Object.keys(reviews) }, order: [['id', 'ASC']], transaction
  });
  const existing = await ProductComment.findAll({
    where: {
      productId: items.map(({ id }) => id),
      authorId: Array.from(authors.values(), ({ id }) => id),
      rating: { [Op.ne]: null }
    },
    attributes: ['productId', 'authorId'],
    transaction
  });
  const seeded = new Set(existing.map(({ productId, authorId }) => `${productId}:${authorId}`));

  const pending = [];
  for (const product of items) {
    for (const [authorKey, rating, age, text] of reviews[product.title]) {
      const author = authors.get(authorKey);
      if (!author || seeded.has(`${product.id}:${author.id}`)) continue;
      const createdAt = new Date(Math.max(daysBefore(now, age).getTime(), product.createdAt.getTime(), author.createdAt.getTime()));
      pending.push({ productId: product.id, authorId: author.id, rating, text, createdAt });
    }
  }
  pending.sort((first, second) => first.createdAt - second.createdAt);
  await ProductComment.bulkCreate(pending, { transaction, validate: true });
  return pending.length;
}

async function seedDemo() {
  const now = new Date();
  const result = await sequelize.transaction(async (transaction) => {
    await sequelize.query('SELECT pg_advisory_xact_lock(6041206)', { transaction });
    return { products: await seedProducts(now, transaction), reviews: await seedReviews(now, transaction) };
  });
  console.log(`Добавлено демонстрационных товаров — ${result.products}, отзывов с оценками — ${result.reviews}.`);
}

seedDemo().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sequelize.close());
