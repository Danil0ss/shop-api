const format = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plurals = new Intl.PluralRules('ru');
const endings = { one: 'оценка', few: 'оценки', many: 'оценок' };

export const formatRating = (value) => format.format(value);
export const ratingCountLabel = (count) => `${count} ${endings[plurals.select(count)] || endings.many}`;
