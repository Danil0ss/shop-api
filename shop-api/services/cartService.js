const { CartItem, Product, User, sequelize } = require('../models');
const { HttpError, positiveId } = require('../lib/http');
const { toCents } = require('../lib/money');

const MAX_LINES = 50;
const MAX_QUANTITY = 99;
const DELIVERY_CENTS = 1500;

function readQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    throw new HttpError(400, `Допустимое количество от 0 до ${MAX_QUANTITY}.`);
  }
  return quantity;
}

function readLines(lines) {
  if (!Array.isArray(lines) || lines.length > MAX_LINES) {
    throw new HttpError(400, `В корзине может быть до ${MAX_LINES} разных товаров.`);
  }
  const normalized = lines.map((line) => ({
    productId: positiveId(line?.productId),
    quantity: readQuantity(line?.quantity)
  }));
  if (new Set(normalized.map(({ productId }) => productId)).size !== normalized.length) {
    throw new HttpError(400, 'Один товар указан несколько раз.');
  }
  return normalized;
}

function availableQuantity(product) {
  return product?.inStock && !product.deletedAt && toCents(product.price) > 0
    ? Math.max(0, Math.min(MAX_QUANTITY, product.stockQuantity))
    : 0;
}

async function lockProducts(ids, transaction, paranoid = true) {
  const products = await Product.findAll({
    where: { id: ids },
    order: [['id', 'ASC']],
    lock: transaction.LOCK.UPDATE,
    transaction,
    paranoid
  });
  return new Map(products.map((product) => [product.id, product]));
}

function forUser(userId, action) {
  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(userId, { lock: transaction.LOCK.UPDATE, transaction });
    if (!user) throw new HttpError(401, 'Войдите в аккаунт.');
    return action(transaction);
  });
}

async function getCart(userId, transaction) {
  const rows = await CartItem.findAll({
    where: { userId },
    include: [{ association: 'product', paranoid: false }],
    order: [['productId', 'ASC']],
    transaction
  });
  const items = rows.map(({ product, quantity, productId }) => ({
    productId,
    quantity,
    title: product.title,
    imageUrl: product.imageUrl,
    category: product.category,
    priceCents: toCents(product.price),
    availableQuantity: availableQuantity(product)
  }));
  return {
    items,
    subtotalCents: items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    deliveryCents: DELIVERY_CENTS
  };
}

function setCartQuantity(userId, productId, quantity) {
  return forUser(userId, async (transaction) => {
    const where = { userId, productId };
    if (quantity === 0) {
      await CartItem.destroy({ where, transaction });
      return getCart(userId, transaction);
    }

    const existing = await CartItem.findOne({ where, transaction });
    const product = (await lockProducts([productId], transaction)).get(productId);
    if (!product) throw new HttpError(404, 'Товар больше не доступен.');
    if (quantity > availableQuantity(product)) {
      throw new HttpError(409, 'Такого количества товара сейчас нет в наличии.');
    }
    if (existing) {
      await existing.update({ quantity }, { transaction });
    } else {
      const count = await CartItem.count({ where: { userId }, transaction });
      if (count >= MAX_LINES) throw new HttpError(409, `В корзине уже ${MAX_LINES} разных товаров.`);
      await CartItem.create({ ...where, quantity }, { transaction });
    }
    return getCart(userId, transaction);
  });
}

function mergeCart(userId, lines) {
  return forUser(userId, async (transaction) => {
    const rows = await CartItem.findAll({ where: { userId }, transaction });
    const products = await lockProducts(lines.map(({ productId }) => productId), transaction);
    const existing = new Map(rows.map((item) => [item.productId, item]));
    const skipped = [];
    let count = rows.length;

    for (const { productId, quantity } of lines) {
      const current = existing.get(productId);
      const available = availableQuantity(products.get(productId));
      if (quantity > available || (!current && count >= MAX_LINES)) skipped.push(productId);
      const proposed = Math.min(quantity, available);
      if (current && proposed > current.quantity) {
        await current.update({ quantity: proposed }, { transaction });
      } else if (!current && proposed > 0 && count < MAX_LINES) {
        await CartItem.create({ userId, productId, quantity: proposed }, { transaction });
        count += 1;
      }
    }

    return { ...await getCart(userId, transaction), skipped };
  });
}

module.exports = {
  MAX_LINES, DELIVERY_CENTS, readQuantity, readLines,
  availableQuantity, lockProducts, forUser, getCart, setCartQuantity, mergeCart
};
