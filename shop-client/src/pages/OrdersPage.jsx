import { useCallback, useState } from 'react';
import { cancelOrder, errorMessage, getOrders, updateOrder } from '../api';
import { useRequest } from '../hooks/useRequest';
import { formatMoney, toCents } from '../money';
import { receiptPath } from '../navigation';
import Icon from '../components/Icon';

const statuses = {
  new: 'Новый',
  processing: 'В обработке',
  completed: 'Выполнен',
  cancelled: 'Отменён'
};
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const allowed = { new: ['processing', 'cancelled'], processing: ['completed', 'cancelled'] };

function OrderCard({ order, manage, onUpdate }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function change(status) {
    if (status === 'cancelled' && !window.confirm(`Отменить заказ №${order.id}?`)) return;
    setBusy(true);
    setError('');
    try {
      const changed = await (manage ? updateOrder(order.id, status) : cancelOrder(order.id));
      onUpdate(changed);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <article className="surface order-card">
    <header className="order-heading">
      <div><h2>Заказ №{order.id}</h2><p className="muted">{dateFormat.format(new Date(order.createdAt))}</p></div>
      <span className={`status-pill status-${order.status}`}>{statuses[order.status]}</span>
    </header>
    <ul className="order-items">
      {order.items.map((item) => <li key={item.id}>
        <span>{item.title} <small>× {item.quantity}</small></span><strong>{formatMoney(toCents(item.unitPrice) * item.quantity)}</strong>
      </li>)}
    </ul>
    <dl className="order-details">
      <div><dt>Получатель</dt><dd>{order.customerName}, {order.phone}{manage && order.customer?.email ? ` · ${order.customer.email}` : ''}</dd></div>
      <div><dt>Получение</dt><dd>{order.address || 'Самовывоз'}{Number(order.deliveryFee) > 0 && ` · ${formatMoney(toCents(order.deliveryFee))}`}</dd></div>
    </dl>
    <div className="order-footer">
      <strong>Итого {formatMoney(toCents(order.total))}</strong>
      <div className="order-actions">
        {!manage && order.status === 'completed' && <a className="btn btn-secondary" href={`#${receiptPath(order.id)}`}>
          Чек заказа
        </a>}
        {manage && allowed[order.status]?.filter((status) => status !== 'cancelled').map((status) =>
          <button key={status} className="btn btn-secondary" type="button" disabled={busy}
            onClick={() => change(status)}>{status === 'processing' ? 'Взять в работу' : 'Выполнить'}</button>
        )}
        {(order.status === 'new' || (manage && order.status === 'processing')) &&
          <button className="btn btn-secondary danger-text" type="button" disabled={busy}
            onClick={() => change('cancelled')}>Отменить</button>}
      </div>
    </div>
    {error && <p className="notice error" role="alert">{error}</p>}
  </article>;
}

export default function OrdersPage({ user, ready, onAuth, manage = false, onStockChanged, revision = 0 }) {
  const mayView = Boolean(user && (!manage || user.role === 'admin'));
  const load = useCallback((signal) => mayView ? getOrders(manage, signal) : Promise.resolve([]), [mayView, manage]);
  const request = useRequest(load, revision);
  const [updates, setUpdates] = useState({});
  const [filter, setFilter] = useState('');
  const orders = (request.data || []).map((order) => {
    const updated = updates[order.id];
    return updated && updated.updatedAt >= order.updatedAt ? { ...order, ...updated } : order;
  }).filter((order) => !filter || order.status === filter);

  function applyOrder(order) {
    setUpdates((previous) => ({ ...previous, [order.id]: order }));
    if (order.status === 'cancelled') onStockChanged();
  }

  return <section className="subpage" aria-labelledby="orders-title">
    <div className="section-heading">
      <div><h1 id="orders-title">{manage ? 'Управление заказами' : 'Мои заказы'}</h1>
        <p>{manage ? 'Обрабатывайте заказы покупателей.' : 'Состав, стоимость и статус ваших заказов.'}</p></div>
      {mayView && <label className="sort-field"><span className="visually-hidden">Статус заказа</span>
        <select value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(statuses).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
        </select><Icon name="chevron" size={14} /></label>}
    </div>
    {!ready ? <p className="empty" role="status">Проверяем сессию…</p>
      : !mayView ? <div className="empty">
        <p>{user ? 'Раздел доступен администратору.' : 'Войдите, чтобы просмотреть заказы.'}</p>
        {!user && <button className="btn btn-primary" type="button" onClick={onAuth}>Войти</button>}
      </div>
      : request.loading && !request.data ? <p className="empty" role="status">Загружаем заказы…</p>
        : request.error ? <div className="empty" role="alert"><p>{request.error}</p>
          <button className="btn btn-secondary" type="button" onClick={() => { setUpdates({}); request.reload(); }}>Повторить</button></div>
          : orders.length ? <div className="order-grid">
            {orders.map((order) => <OrderCard key={order.id} order={order} manage={manage} onUpdate={applyOrder} />)}
          </div> : <div className="empty"><Icon name="box" size={30} />
            <p>{filter ? 'Заказов в этом статусе нет.' : 'Заказов пока нет.'}</p>
            {!manage && <a className="btn btn-primary" href="#/catalog">Перейти в каталог</a>}
          </div>}
  </section>;
}
