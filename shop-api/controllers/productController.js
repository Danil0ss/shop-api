const { Product, sequelize } = require('../models');
const { HttpError, positiveId, readText } = require('../lib/http');
const { fromCents, toCents } = require('../lib/money');
const { withProductRatings } = require('../services/reviewService');

function productValues(body, current) {
  const { title, price, category = 'Общее', stockQuantity = current?.stockQuantity ?? 0, inStock = true } = body || {};
  const description = body?.description ?? current?.description ?? '';
  const imageUrl = body?.imageUrl ?? current?.imageUrl ?? '';
  if (typeof price !== 'number' && typeof price !== 'string') {
    throw new HttpError(400, 'Укажите цену товара.');
  }
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(price)) || toCents(price) < 1) {
    throw new HttpError(400, 'Цена должна быть положительным числом с точностью до двух знаков.');
  }
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1_000_000) {
    throw new HttpError(400, 'Остаток должен быть целым числом от 0 до 1 000 000.');
  }
  if (typeof inStock !== 'boolean') throw new HttpError(400, 'Укажите доступность товара.');
  if (typeof description !== 'string' || description.length > 2000) {
    throw new HttpError(400, 'Описание может содержать до 2000 символов.');
  }
  if (typeof imageUrl !== 'string' || imageUrl.length > 2048 ||
      (imageUrl && !/^\/products-media\/[\w.-]+$/.test(imageUrl) && !/^https:\/\/[^\s]+$/i.test(imageUrl))) {
    throw new HttpError(400, 'Для изображения укажите HTTPS-адрес.');
  }
  return {
    title: readText(title, 'Название товара', 1, 150),
    category: readText(category, 'Категория', 1, 60),
    price: fromCents(toCents(price)), stockQuantity, inStock,
    description: description.trim(), imageUrl
  };
}

async function findProduct(id, options) {
  const product = await Product.findByPk(positiveId(id), options);
  if (!product) throw new HttpError(404, 'Товар не найден.');
  return product;
}

exports.getAllProducts = async (req, res) => {
  const products = await Product.findAll({ order: [['id', 'ASC']] });
  res.json({ success: true, count: products.length, data: await withProductRatings(products) });
};

exports.getProductById = async (req, res) => {
  const product = await findProduct(req.params.id);
  const [data] = await withProductRatings([product]);
  res.json({ success: true, data });
};

exports.createProduct = async (req, res) => {
  const data = await Product.create(productValues(req.body));
  req.app.locals.publishCatalog();
  res.status(201).json({ success: true, data });
};

exports.updateProduct = async (req, res) => {
  const product = await sequelize.transaction(async (transaction) => {
    const item = await findProduct(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (req.body?.updatedAt && req.body.updatedAt !== item.updatedAt.toISOString()) {
      throw new HttpError(409, 'Данные товара изменились. Загрузите их заново.');
    }
    return item.update(productValues(req.body, item), { transaction });
  });
  req.app.locals.publishCatalog();
  res.json({ success: true, data: product });
};

exports.deleteProduct = async (req, res) => {
  const product = await findProduct(req.params.id);
  await product.destroy();
  req.app.locals.publishCatalog();
  res.json({ success: true, data: product });
};
