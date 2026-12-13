const { User } = require('./models');
const { HttpError } = require('./lib/http');
const { readSession } = require('./services/authService');

const staffRoom = 'support:staff';
const customerRoom = (id) => `support:customer:${id}`;
const ordersRoom = (id) => `orders:customer:${id}`;

function registerLiveUpdates(io) {
  io.use(async (socket, next) => {
    try {
      const id = readSession(socket.request.headers);
      const user = await User.findByPk(id, { attributes: ['id', 'role'] });
      if (user) {
        const supportRoom = user.role === 'admin' ? staffRoom : customerRoom(user.id);
        socket.data.rooms = [supportRoom, ordersRoom(user.id)];
      }
      next();
    } catch (error) {
      next(error instanceof HttpError ? undefined : new Error('Подключение временно недоступно.'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.rooms) socket.join(socket.data.rooms);
  });

  return {
    publishCatalog: () => io.emit('catalog:changed'),
    publishSupport: (id) => io.to([staffRoom, customerRoom(id)]).emit('support:changed'),
    publishOrder: (id, order) => io.to(ordersRoom(id)).emit('order:changed', order)
  };
}

module.exports = registerLiveUpdates;
