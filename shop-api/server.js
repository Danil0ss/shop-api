require('dotenv').config({ quiet: true });
const http = require('node:http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const { createApp, clientOrigins, allowsOrigin } = require('./app');
const { sequelize } = require('./models');
const SupportMessage = require('./mongoModels/SupportMessage');
const SupportSendLimit = require('./mongoModels/SupportSendLimit');
const registerLiveUpdates = require('./liveUpdates');

async function startServer() {
  if (!process.env.JWT_SECRET) throw new Error('Укажите JWT_SECRET в окружении или в shop-api/.env.');
  if (!process.env.MONGO_URI) throw new Error('Укажите MONGO_URI для переписки поддержки.');

  await sequelize.authenticate();
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([SupportMessage.init(), SupportSendLimit.init()]);

  const frontendDir = process.env.SHOP_FRONTEND_DIR;
  const app = createApp({
    mongoEnabled: process.env.ENABLE_LEGACY_MONGO === 'true',
    frontendDir
  });
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: clientOrigins, credentials: true },
    allowRequest: (req, done) => done(null, allowsOrigin(req, frontendDir)),
    maxHttpBufferSize: 16 * 1024
  });
  Object.assign(app.locals, registerLiveUpdates(io));

  const port = Number(process.env.PORT || 3000);
  server.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log(`API магазина доступен на порту ${port}.`);
  });
}

startServer().catch((error) => {
  console.error('Ошибка запуска API:', error.message);
  process.exit(1);
});
