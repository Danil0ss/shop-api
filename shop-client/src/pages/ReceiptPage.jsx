import { useCallback } from 'react';
import { getOrderReceipt } from '../api';
import { useRequest } from '../hooks/useRequest';
import { messageDate } from '../messageDate';
import { formatMoney, toCents } from '../money';
import './ReceiptPage.css';

function ReceiptDocument({ receipt }) {
  const { orderId, issuedAt, items, total, deliveryMethod, deliveryFee, qrCode } = receipt;
  const totalCents = toCents(total);
  const deliveryCents = toCents(deliveryFee);

  return <article className="receipt-document surface" aria-labelledby="receipt-title">
    <header className="receipt-heading">
      <div>
        <p className="receipt-brand">VOLT<span>.</span></p>
        <h1 id="receipt-title">Чек заказа №{orderId}</h1>
        <p className="muted"><time dateTime={issuedAt}>{messageDate(issuedAt)}</time> · {deliveryMethod === 'pickup' ? 'Самовывоз' : 'Доставка'}</p>
      </div>
      <span className="status-pill status-completed">Выполнен</span>
    </header>
    <ul className="receipt-items" aria-label="Товары в чеке">
      {items.map(({ id, title, quantity, unitPrice }) => {
        const unitCents = toCents(unitPrice);
        return <li key={id}>
          <div><strong>{title}</strong><p className="muted">{quantity} × {formatMoney(unitCents)}</p></div>
          <strong>{formatMoney(quantity * unitCents)}</strong>
        </li>;
      })}
    </ul>
    <dl className="receipt-totals">
      <div><dt>Товары</dt><dd>{formatMoney(totalCents - deliveryCents)}</dd></div>
      <div><dt>Доставка</dt><dd>{formatMoney(deliveryCents)}</dd></div>
      <div className="receipt-total"><dt>Итого</dt><dd>{formatMoney(totalCents)}</dd></div>
    </dl>
    <figure className="receipt-qr">
      <img src={qrCode} width="160" height="160" alt="QR-код с номером и суммой заказа" />
      <figcaption className="muted">Номер и сумма заказа</figcaption>
    </figure>
  </article>;
}

export default function ReceiptPage({ orderId, session, revision, onAuth }) {
  const { user, ready } = session;
  const canLoad = ready && Boolean(user);
  const load = useCallback((signal) => canLoad ? getOrderReceipt(orderId, signal) : Promise.resolve(null), [canLoad, orderId]);
  const request = useRequest(load, revision);

  return <section className="subpage receipt-page">
    <div className="receipt-toolbar">
      <a className="back-link" href="#/orders">← Мои заказы</a>
      {request.data && <button className="btn btn-secondary" type="button" onClick={() => window.print()}>Распечатать чек</button>}
    </div>
    {!ready ? <p className="empty" role="status">Проверяем сессию…</p>
      : !user ? <div className="empty"><p>Войдите, чтобы просмотреть чек.</p>
        <button className="btn btn-primary" type="button" onClick={onAuth}>Войти</button></div>
      : request.error ? <div className="empty" role="alert"><p>{request.error}</p>
        <button className="btn btn-secondary" type="button" onClick={request.reload}>Повторить</button></div>
      : request.data ? <ReceiptDocument receipt={request.data} />
      : <p className="empty" role="status">Загружаем чек…</p>}
  </section>;
}
