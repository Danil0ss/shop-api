const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
export const messageDate = (date) => dateFormat.format(new Date(date));
