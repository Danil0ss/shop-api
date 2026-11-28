const { randomUUID } = require('node:crypto');

const MAX_MESSAGE_LENGTH = 500;

function registerShopChat(io) {
  io.use((socket, next) => {
    const productId = socket.handshake.auth?.productId ?? null;
    if (productId !== null && (!Number.isSafeInteger(productId) || productId < 1)) {
      return next(new Error('Некорректный номер товара'));
    }

    socket.data.room = productId === null ? 'shop:general' : `shop:product:${productId}`;
    next();
  });

  io.on('connection', (socket) => {
    const { room } = socket.data;
    const author = `Гость ${socket.id.slice(0, 6)}`;

    socket.join(room);
    socket.to(room).emit('chat:presence', { id: randomUUID(), author, action: 'joined' });

    socket.on('chat:send', (value, reply) => {
      if (typeof reply !== 'function') return;

      const text = typeof value === 'string' ? value.trim() : '';
      if (!text || text.length > MAX_MESSAGE_LENGTH) {
        reply({ ok: false, error: 'Введите сообщение длиной от 1 до 500 символов.' });
        return;
      }

      io.to(room).emit('chat:message', { id: randomUUID(), author, text });
      reply({ ok: true });
    });

    socket.on('disconnect', () => {
      socket.to(room).emit('chat:presence', { id: randomUUID(), author, action: 'left' });
    });
  });
}

module.exports = registerShopChat;