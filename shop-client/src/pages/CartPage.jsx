import { useRef, useState } from 'react';
import { errorMessage, placeOrder } from '../api';
import Icon from '../components/Icon';
import ProductImage from '../components/ProductImage';
import { formatEstimate, formatMoney } from '../money';

export default function CartPage({ cart, user, currency, rates, onAuth, onOrder }) {
  const requestId = useRef(null);
  const submitting = useRef(false);
  const [deliveryMethod, setDeliveryMethod] = useState('pickup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const items = cart.data?.items || [];
  const deliveryCents = deliveryMethod === 'delivery' ? cart.data?.deliveryCents || 0 : 0;
  const total = (cart.data?.subtotalCents || 0) + deliveryCents;
  const unavailable = items.some((item) => item.quantity > item.availableQuantity);
  const estimate = formatEstimate(total, currency, rates.data);

  async function submit(event) {
    event.preventDefault();
    if (busy || submitting.current || cart.busy || unavailable || !items.length) return;
    if (!user) { onAuth(); return; }

    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      requestId.current ??= crypto.randomUUID();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const order = await placeOrder({
        ...fields, deliveryMethod, requestId: requestId.current,
        items: items.map(({ productId, quantity, priceCents }) => ({ productId, quantity, priceCents }))
      });
      cart.reload();
      onOrder(order);
    } catch (failure) {
      setError(errorMessage(failure));
      if (failure.response?.status === 409) {
        requestId.current = null;
        cart.reload();
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <section className="subpage" aria-labelledby="cart-title">
    <a className="back-link" href="#/catalog">← Каталог</a>
    <div className="section-heading"><div><h1 id="cart-title">Корзина</h1><p>Проверьте товары перед оформлением.</p></div></div>
    {cart.error && <p className="notice error" role="alert">{cart.error}</p>}
    {!cart.data ? <div className="empty">
      {cart.error ? <button className="btn btn-secondary" type="button" onClick={cart.reload}>Повторить</button>
        : <p role="status">Загружаем корзину…</p>}
    </div> : !items.length ? <div className="empty">
      <Icon name="bag" size={36} /><h2>Корзина пуста</h2><a className="btn btn-primary" href="#/catalog">Перейти в каталог</a>
    </div> : <div className="checkout-layout">
      <div className="cart-list">
        {items.map((item) => <article className="cart-item" key={item.productId}>
          <ProductImage product={item} />
          <div className="cart-item-name"><p className="product-category">{item.category}</p><h2>{item.title}</h2>
            <p className="muted">{formatMoney(item.priceCents)} за шт.</p>
            {item.quantity > item.availableQuantity && <p className="error-text">
              {item.availableQuantity ? `Осталось ${item.availableQuantity} шт.` : 'Товар недоступен'}
            </p>}
          </div>
          <div className="quantity" aria-label="Количество">
            <button type="button" className="icon-btn" disabled={cart.busy || busy} aria-label={`Уменьшить: ${item.title}`}
              onClick={() => cart.change(item, -1)}><Icon name="minus" size={16} /></button>
            <span>{item.quantity}</span>
            <button type="button" className="icon-btn" disabled={cart.busy || busy || item.quantity >= item.availableQuantity}
              aria-label={`Увеличить: ${item.title}`} onClick={() => cart.change(item, 1)}><Icon name="plus" size={16} /></button>
          </div>
          <strong className="line-total">{formatMoney(item.priceCents * item.quantity)}</strong>
          <button type="button" className="icon-btn remove-button" disabled={cart.busy || busy} aria-label={`Удалить: ${item.title}`}
            onClick={() => cart.change(item, null)}><Icon name="trash" size={18} /></button>
        </article>)}
      </div>
      <form className="stack-form surface checkout" onSubmit={submit}>
        <h2>Оформление заказа</h2>
        {user && <>
          <label>Имя получателя<input name="customerName" autoComplete="name" required minLength="2" maxLength="100" /></label>
          <label>Телефон<input name="phone" type="tel" autoComplete="tel" placeholder="+375 (__) ___-__-__"
            required minLength="7" maxLength="30" /></label>
        </>}
        <label>Способ получения<select value={deliveryMethod} onChange={(event) => setDeliveryMethod(event.target.value)} disabled={busy}>
          <option value="pickup">Самовывоз</option><option value="delivery">Доставка</option>
        </select></label>
        {user && deliveryMethod === 'delivery' &&
          <label>Адрес доставки<input name="address" autoComplete="street-address" required minLength="5" maxLength="250" /></label>}
        <dl className="totals">
          <div><dt>Товары</dt><dd>{formatMoney(cart.data.subtotalCents)}</dd></div>
          <div><dt>Доставка</dt><dd>{deliveryCents ? formatMoney(deliveryCents) : 'Бесплатно'}</dd></div>
          <div className="total"><dt>К оплате</dt><dd>{formatMoney(total)}</dd></div>
        </dl>
        {estimate && <p className="muted currency-estimate">{estimate} по курсу {rates.data.source}</p>}
        <p className="muted">Оплата при получении.</p>
        {unavailable && <p className="notice error" role="alert">Уменьшите количество или удалите недоступные товары.</p>}
        {error && <p className="notice error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy || cart.busy || unavailable}>
          {busy ? 'Оформляем…' : user ? 'Оформить заказ' : 'Войти для оформления'}<Icon name="arrow" size={18} />
        </button>
      </form>
    </div>}
  </section>;
}
