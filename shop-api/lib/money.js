const toCents = (price) => Math.round(Number(price) * 100);
const fromCents = (cents) => (cents / 100).toFixed(2);

module.exports = { toCents, fromCents };
