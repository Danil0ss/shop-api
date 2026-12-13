const { HttpError } = require('../lib/http');

const quotes = ['USD', 'EUR', 'RUB'];
const endpoint = 'https://api.frankfurter.dev/v2/rates?base=BYN&quotes=USD,EUR,RUB&providers=NBRB';
const cacheDuration = 60 * 60 * 1000;
const fallbackDuration = 7 * 24 * cacheDuration;

let cache;
let pending;

async function refreshRates() {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(4500) });
  if (!response.ok) throw new Error(`Frankfurter: HTTP ${response.status}`);

  const rows = await response.json();
  const rates = Object.fromEntries(quotes.map((quote) => {
    const row = rows.find((entry) => entry.base === 'BYN' && entry.quote === quote);
    if (!row || !Number.isFinite(row.rate) || row.rate <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
      throw new Error(`Frankfurter: invalid ${quote} rate`);
    }
    return [quote, { rate: row.rate, date: row.date }];
  }));

  const data = { base: 'BYN', source: 'НБРБ через Frankfurter', rates, stale: false };
  cache = { data, loadedAt: Date.now() };
  return data;
}

async function getRates() {
  if (cache && Date.now() - cache.loadedAt < cacheDuration) return cache.data;
  pending ??= refreshRates().catch((error) => {
    console.warn('Курсы валют недоступны:', error.message);
    if (cache && Date.now() - cache.loadedAt < fallbackDuration) return { ...cache.data, stale: true };
    throw new HttpError(503, 'Курсы валют временно недоступны. Цены показаны в BYN.');
  }).finally(() => { pending = undefined; });
  return pending;
}

module.exports = { getRates };
