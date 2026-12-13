const { HttpError, readText } = require('./http');

const PAGE_SIZE = 30;

function requireProfileName(user) {
  if (!user.name) throw new HttpError(409, 'Укажите имя и фамилию в профиле.');
}

function readProfileName(name) {
  return readText(typeof name === 'string' ? name.replace(/\s+/gu, ' ') : name, 'Имя и фамилия', 2, 100);
}

function readMessage(text) {
  return readText(text, 'Текст сообщения', 1, 2000);
}

function pageOf(rows) {
  const entries = rows.slice(0, PAGE_SIZE);
  const nextBefore = rows.length > PAGE_SIZE ? entries.at(-1).id : null;
  return { entries: entries.reverse(), nextBefore };
}

module.exports = { PAGE_SIZE, requireProfileName, readProfileName, readMessage, pageOf };
