const QRCode = require('qrcode');
const { getCompletedOrder } = require('./orderService');

async function getOrderReceipt(userId, orderId) {
  const { id, completedAt, items, total, deliveryMethod, deliveryFee } = await getCompletedOrder(userId, orderId);
  const currency = 'BYN';
  const qrText = [
    'VOLT',
    `Заказ №${id}`,
    `Выполнен ${completedAt.toISOString()}`,
    `Позиций: ${items.length}`,
    `Итого: ${total} ${currency}`
  ].join('\n');

  return {
    orderId: id,
    issuedAt: completedAt,
    currency,
    total,
    deliveryMethod,
    deliveryFee,
    items: items.map(({ id: itemId, title, quantity, unitPrice }) => ({ id: itemId, title, quantity, unitPrice })),
    qrCode: await QRCode.toDataURL(qrText, { errorCorrectionLevel: 'M', width: 320, margin: 4 })
  };
}

module.exports = { getOrderReceipt };
