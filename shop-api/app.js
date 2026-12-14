const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { UniqueConstraintError, ValidationError } = require('sequelize');
const { sequelize } = require('./models');
const { HttpError } = require('./lib/http');
const { getRates } = require('./services/rateService');

const clientOrigins = [
  ...(process.env.CLIENT_ORIGIN ||
    'http://localhost:5173,http://127.0.0.1:5173').split(','),
  process.env.RENDER_EXTERNAL_URL
].map((origin) => origin?.trim()).filter(Boolean);

// The hosted frontend and API share an HTTPS origin, even when the host assigns a new domain.
function allowsOrigin({ headers: { origin, host } }, frontendDir) {
  return !origin || clientOrigins.includes(origin) ||
    Boolean(frontendDir && host && origin === 'https://' + host.toLowerCase());
}

function createApp({ mongoEnabled = false, frontendDir } = {}) {
  const app = express();
  const api = express.Router();
  if (process.env.RENDER === 'true') app.set('trust proxy', 1);
  app.locals.publishCatalog = () => {};
  app.locals.publishSupport = () => {};
  app.locals.publishOrder = () => {};
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigins, credentials: true }));
  app.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !allowsOrigin(req, frontendDir)) {
      throw new HttpError(403, 'Источник запроса не разрешён.');
    }
    next();
  });
  api.use(express.json({ limit: '32kb' }));
  api.use(['/auth', '/cart', '/orders', '/products', '/support'], (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', async (req, res) => {
    await sequelize.authenticate();
    if (mongoose.connection.readyState !== 1) throw new HttpError(503, 'MongoDB недоступна.');
    await mongoose.connection.db.admin().ping();
    res.json({ success: true });
  });
  api.use('/auth', require('./routes/authRoutes'));
  api.use('/products', require('./routes/productRoutes'));
  api.use('/cart', require('./routes/cartRoutes'));
  api.use('/orders', require('./routes/orderRoutes'));
  api.use('/support', require('./routes/supportRoutes'));
  api.get('/rates', async (req, res) => {
    res.json({ success: true, data: await getRates() });
  });
  if (mongoEnabled) api.use('/mongo/products', require('./routes/mongoProductRoutes'));

  app.use(frontendDir ? '/api' : '/', api);
  if (frontendDir) app.use(express.static(frontendDir));

  app.use(() => { throw new HttpError(404, 'Маршрут не найден.'); });
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof HttpError) {
      if (error.headers) res.set(error.headers);
      return res.status(error.status).json({ success: false, error: error.message });
    }
    if (['MongoServerSelectionError', 'MongoNetworkError', 'MongoNotConnectedError'].includes(error.name)) {
      return res.status(503).json({ success: false, error: 'Поддержка временно недоступна.' });
    }
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ success: false, error: 'Такая запись уже существует.' });
    }
    if (error instanceof ValidationError || error.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, error: 'Проверьте данные запроса.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ success: false, error: 'Слишком большой запрос.' });
    }
    console.error(error);
    return res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера.' });
  });

  return app;
}

module.exports = { createApp, clientOrigins, allowsOrigin };
