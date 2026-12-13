export const toCents = (value) => Math.round(Number(value) * 100);

const byn = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'BYN', currencyDisplay: 'code'
});
export const formatMoney = (cents) => byn.format(cents / 100);

const converted = Object.fromEntries(['USD', 'EUR', 'RUB'].map((currency) => [
  currency,
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency })
]));

export function formatEstimate(cents, currency, rates) {
  const rate = rates?.rates[currency]?.rate;
  return rate ? `≈ ${converted[currency].format(cents * rate / 100)}` : '';
}
