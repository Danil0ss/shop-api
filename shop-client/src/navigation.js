const pages = new Set(['catalog', 'products', 'cart', 'orders', 'support', 'admin', 'login', 'register', 'account']);
const returnable = /^\/(?:catalog|cart|orders(?:\/[1-9]\d*\/receipt)?|support|admin|products\/[1-9]\d*(?:\/reviews)?)$/;

export const receiptPath = (orderId) => `/orders/${orderId}/receipt`;

export function authLink(page, path) {
  const next = returnable.test(path) ? path : '/catalog';
  return `#/${page}?next=${encodeURIComponent(next)}`;
}

export function readRoute() {
  const [pathname, query] = window.location.hash.slice(1).split('?');
  const [, first, id, section] = pathname.split('/');
  const numericId = /^[1-9]\d*$/.test(id) && Number(id) <= 2_147_483_647 ? Number(id) : null;
  let page = pages.has(first) ? first : 'catalog';
  if ((first === 'catalog' || first === 'chat') && numericId) page = 'products';
  else if (first === 'chat') page = 'support';
  if (page === 'products' && !numericId) page = 'catalog';
  if (page === 'orders' && numericId && section === 'receipt') page = 'receipt';

  const productId = page === 'products' ? numericId : null;
  const orderId = page === 'receipt' ? numericId : null;

  const reviews = page === 'products' && section === 'reviews';
  let path = `/${page}`;
  if (productId) path = `/products/${productId}${reviews ? '/reviews' : ''}`;
  if (orderId) path = receiptPath(orderId);
  const requested = new URLSearchParams(query).get('next') || '';

  return { page, productId, orderId, path, reviews, returnPath: returnable.test(requested) ? requested : '/catalog' };
}
