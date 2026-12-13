const { Types } = require('mongoose');
const { User } = require('../models');
const Message = require('../mongoModels/SupportMessage');
const SupportSendLimit = require('../mongoModels/SupportSendLimit');
const { HttpError } = require('../lib/http');
const { PAGE_SIZE, pageOf, readMessage, requireProfileName } = require('../lib/conversation');

const CUSTOMER_COOLDOWN_SECONDS = 3;

async function reserveSendSlot(userId) {
  const now = new Date();
  const nextAllowedAt = new Date(now.getTime() + CUSTOMER_COOLDOWN_SECONDS * 1000);

  try {
    await SupportSendLimit.updateOne(
      { _id: userId, nextAllowedAt: { $lte: now } },
      { $set: { nextAllowedAt } },
      { upsert: true }
    );
  } catch (error) {
    // When the slot is occupied, the upsert collides with the existing account ID.
    if (error.code !== 11000) throw error;
    const slot = await SupportSendLimit.findById(userId).lean();
    const seconds = slot ? Math.max(1, Math.ceil((slot.nextAllowedAt.getTime() - Date.now()) / 1000)) : 1;
    throw new HttpError(429, 'Слишком частая отправка. Подождите перед следующим сообщением.', {
      'Retry-After': String(seconds)
    });
  }
}

function serialize(row, author) {
  return {
    id: String(row._id),
    text: row.text,
    createdAt: row.createdAt,
    authorId: row.authorId,
    authorName: author?.name
  };
}

async function listMessages(customerId, before) {
  const filter = { customerId };
  if (before !== undefined) {
    if (typeof before !== 'string' || !/^[a-f0-9]{24}$/i.test(before)) {
      throw new HttpError(400, 'Некорректный указатель истории.');
    }
    filter._id = { $lt: new Types.ObjectId(before) };
  }
  const rows = await Message.find(filter).sort({ _id: -1 }).limit(PAGE_SIZE + 1).lean();
  const ids = [...new Set(rows.map(({ authorId }) => authorId))];
  const users = await User.findAll({ where: { id: ids }, attributes: ['id', 'name'] });
  const authors = new Map(users.map((user) => [user.id, user]));
  return pageOf(rows.map((row) => serialize(row, authors.get(row.authorId))));
}

async function inbox() {
  const latest = await Message.aggregate([
    { $sort: { customerId: 1, _id: -1 } },
    { $group: { _id: '$customerId', last: { $first: '$$ROOT' } } },
    { $sort: { 'last._id': -1 } }
  ]);
  const ids = latest.map(({ _id }) => _id);
  const users = await User.findAll({ where: { id: ids }, attributes: ['id', 'name'] });
  const customers = new Map(users.map(({ id, name }) => [id, name]));
  return latest.filter(({ _id }) => customers.has(_id)).map(({ _id, last }) => ({
    customerId: _id, customerName: customers.get(_id), text: last.text, createdAt: last.createdAt
  }));
}

async function verifyCustomer(customerId) {
  const user = await User.findByPk(customerId, { attributes: ['id'] });
  if (!user || !(await Message.exists({ customerId }))) throw new HttpError(404, 'Диалог не найден.');
}

async function writeMessage(customerId, user, input) {
  const text = readMessage(input);
  const cooldownSeconds = user.role === 'user' ? CUSTOMER_COOLDOWN_SECONDS : 0;
  if (cooldownSeconds) await reserveSendSlot(user.id);

  const row = await Message.create({ customerId, authorId: user.id, text });
  return { data: serialize(row, user), cooldownSeconds };
}

module.exports = { listMessages, inbox, verifyCustomer, writeMessage, requireProfileName };
