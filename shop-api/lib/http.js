class HttpError extends Error {
  constructor(status, message, headers) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

function positiveId(value) {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
    throw new HttpError(400, 'Некорректный идентификатор.');
  }
  return id;
}

function readText(value, label, min, max) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (normalized.length < min || normalized.length > max) {
    throw new HttpError(400, `${label}: укажите от ${min} до ${max} символов.`);
  }
  return normalized;
}

module.exports = { HttpError, positiveId, readText };
