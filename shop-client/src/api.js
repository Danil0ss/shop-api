import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 10000 });
const data = async (request) => (await request).data.data;

export const errorMessage = (error) =>
  error.response?.data?.error || 'Не удалось связаться с магазином. Попробуйте ещё раз.';

api.interceptors.response.use(undefined, (error) => {
  const section = error.config?.url || '';
  if (error.response?.status === 401 && !section.startsWith('/auth/')) {
    window.dispatchEvent(new Event('shop:session-expired'));
  }
  return Promise.reject(error);
});

export const getProducts = (signal) => data(api.get('/products', { signal }));
export const getProduct = (id, signal) => data(api.get(`/products/${id}`, { signal }));
export const saveProduct = (product, id) => data(id ? api.put(`/products/${id}`, product) : api.post('/products', product));
export const deleteProduct = (id) => data(api.delete(`/products/${id}`));

export const getProfile = (signal) => data(api.get('/auth/profile', { signal }));
const emailRequest = { timeout: 20000 };
export const register = (form) => data(api.post('/auth/register', form, emailRequest));
export const login = (form) => data(api.post('/auth/login', form, emailRequest));
export const confirmEmail = (challengeId, code) => data(api.post('/auth/confirm', { challengeId, code }));
export const resendCode = (challengeId) => data(api.post('/auth/resend-code', { challengeId }, emailRequest));
export const logout = () => api.post('/auth/logout');
export const updateProfile = (name) => data(api.patch('/auth/profile', { name }));

export const getCart = (signal) => data(api.get('/cart', { signal }));
export const mergeCart = (items, signal) => data(api.post('/cart/merge', { items }, { signal }));
export const setCartQuantity = (id, quantity) => data(api.put(`/cart/items/${id}`, { quantity }));

export const getOrders = (manage, signal) => data(api.get(manage ? '/orders/manage' : '/orders', { signal }));
export const getOrderReceipt = (id, signal) => data(api.get(`/orders/${id}/receipt`, { signal }));
export const placeOrder = (order) => data(api.post('/orders', order));
export const cancelOrder = (id) => data(api.post(`/orders/${id}/cancel`));
export const updateOrder = (id, status) => data(api.patch(`/orders/manage/${id}`, { status }));
export const getRates = (signal) => data(api.get('/rates', { signal }));

export const getComments = (id, before, signal) =>
  data(api.get(`/products/${id}/comments`, { params: { before }, signal }));
export const postReview = (id, review) => data(api.post(`/products/${id}/reviews`, review));
const commentPath = (productId, id) => `/products/${productId}/comments/${id}`;
export const getReviewReplies = (productId, id, before, signal) =>
  data(api.get(`${commentPath(productId, id)}/replies`, { params: { before }, signal }));
export const postReviewReply = (productId, id, text) => data(api.post(`${commentPath(productId, id)}/replies`, { text }));
export const setReviewLike = (productId, id, liked) => {
  const path = `${commentPath(productId, id)}/like`;
  return data(liked ? api.put(path) : api.delete(path));
};

const supportPath = (customerId) => customerId ? `/support/customers/${customerId}/messages` : '/support/me/messages';
export const getSupportInbox = (signal) => data(api.get('/support/inbox', { signal }));
export const getSupportMessages = (customerId, before, signal) =>
  data(api.get(supportPath(customerId), { params: { before }, signal }));
export const postSupportMessage = async (customerId, text) => (await api.post(supportPath(customerId), { text })).data;
