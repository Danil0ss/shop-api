const { CartItem, Order, OrderItem, sequelize } = require('../models');
const { HttpError, readText } = require('../lib/http');
const { fromCents, toCents } = require('../lib/money');
const { DELIVERY_CENTS, readLines, availableQuantity, forUser, lockProducts } = require('./cartService');

const orderItems = { association: 'items', separate: true, order: [['id', 'ASC']] };
const transitions = {
  new: ['processing', 'cancelled'],
  processing: ['completed', 'cancelled'],
  completed: [],
  cancelled: []
};

function readCheckout(body) {
  const { requestId, deliveryMethod, items } = body || {};
  if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId)) {
    throw new HttpError(400, 'Некорректный ключ оформления заказа.');
  }
  if (!['pickup', 'delivery'].includes(deliveryMethod)) {
    throw new HttpError(400, 'Выберите способ получения заказа.');
  }
  const phone = readText(body.phone, 'Телефон', 7, 30);
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    throw new HttpError(400, 'Укажите корректный номер телефона.');
  }
  const lines = readLines(items);
  const expected = new Map(lines.map(({ productId, quantity }, index) => {
    const { priceCents } = items[index];
    if (quantity < 1 || !Number.isSafeInteger(priceCents) || priceCents < 1) {
      throw new HttpError(400, 'Некорректные данные товара при оформлении.');
    }
    return [productId, { quantity, priceCents }];
  }));
  return {
    expected,
    requestId,
    deliveryMethod,
    phone,
    customerName: readText(body.customerName, 'Имя получателя', 2, 100),
    address: deliveryMethod === 'delivery' ? readText(body.address, 'Адрес доставки', 5, 250) : ''
  };
}

function placeOrder(userId, { expected, ...details }) {
  return forUser(userId, async (transaction) => {
    const existing = await Order.findOne({
      where: { userId, requestId: details.requestId },
      include: [orderItems],
      transaction
    });
    if (existing) return { order: existing, created: false };

    const cart = await CartItem.findAll({ where: { userId }, transaction });
    if (!cart.length) throw new HttpError(409, 'Корзина пуста.');
    if (cart.length !== expected.size) throw new HttpError(409, 'Состав корзины изменился. Проверьте заказ.');

    const products = await lockProducts(cart.map(({ productId }) => productId), transaction);
    const items = cart.map(({ productId, quantity }) => {
      const product = products.get(productId);
      if (quantity > availableQuantity(product)) {
        throw new HttpError(409, `Товар «${product?.title || '№' + productId}» недоступен в выбранном количестве.`);
      }
      const priceCents = toCents(product.price);
      const selected = expected.get(productId);
      if (selected?.quantity !== quantity || selected.priceCents !== priceCents) {
        throw new HttpError(409, 'Цена или количество изменились. Проверьте корзину.');
      }
      return { productId, quantity, title: product.title, unitPrice: fromCents(priceCents), priceCents };
    });

    const deliveryCents = details.deliveryMethod === 'delivery' ? DELIVERY_CENTS : 0;
    const totalCents = items.reduce((sum, { quantity, priceCents }) => sum + quantity * priceCents, deliveryCents);
    const order = await Order.create({
      ...details, userId, deliveryFee: fromCents(deliveryCents), total: fromCents(totalCents)
    }, { transaction });
    await OrderItem.bulkCreate(items.map(({ productId, quantity, title, unitPrice }) => ({
      orderId: order.id, productId, quantity, title, unitPrice
    })), { transaction });

    for (const item of items) {
      const product = products.get(item.productId);
      await product.update({ stockQuantity: product.stockQuantity - item.quantity }, { transaction });
    }
    await CartItem.destroy({ where: { userId }, transaction });
    return { order: await order.reload({ include: [orderItems], transaction }), created: true };
  });
}

function listOrders(userId, all = false) {
  return Order.findAll({
    where: all ? {} : { userId },
    include: all ? [orderItems, { association: 'customer', attributes: ['email'] }] : [orderItems],
    order: [['id', 'DESC']]
  });
}

function changeStatus(id, user, status, admin = false) {
  return sequelize.transaction(async (transaction) => {
    const order = await Order.findOne({
      where: admin ? { id } : { id, userId: user.id },
      include: [orderItems],
      lock: transaction.LOCK.UPDATE,
      transaction
    });
    if (!order) throw new HttpError(404, 'Заказ не найден.');
    if (status === order.status) return { order, changed: false };
    if (!transitions[order.status].includes(status) || (!admin && order.status !== 'new')) {
      throw new HttpError(409, 'Переход в этот статус сейчас невозможен.');
    }

    if (status === 'cancelled') {
      const products = await lockProducts(order.items.map(({ productId }) => productId), transaction, false);
      for (const { productId, quantity } of order.items) {
        const product = products.get(productId);
        await product.update({ stockQuantity: product.stockQuantity + quantity }, { transaction });
      }
    }
    const completedAt = status === 'completed' ? new Date() : null;
    await order.update({ status, completedAt }, { transaction });
    return { order, changed: true };
  });
}

async function getCompletedOrder(userId, orderId) {
  const order = await Order.findOne({ where: { userId, id: orderId }, include: [orderItems] });
  if (!order) throw new HttpError(404, 'Заказ не найден.');
  if (order.status !== 'completed') throw new HttpError(409, 'Чек появится после выполнения заказа.');
  return order;
}

module.exports = { readCheckout, placeOrder, listOrders, changeStatus, getCompletedOrder };
