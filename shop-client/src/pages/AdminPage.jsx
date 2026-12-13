import { useState } from 'react';
import { deleteProduct, errorMessage, getProduct, saveProduct } from '../api';
import ProductImage from '../components/ProductImage';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { formatMoney, toCents } from '../money';
import OrdersPage from './OrdersPage';

function ProductDialog({ product, onClose, onSaved }) {
  const [current, setCurrent] = useState(product);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await saveProduct({
        ...values, stockQuantity: Number(values.stockQuantity), inStock: values.inStock === 'on', updatedAt: current.updatedAt
      }, current.id);
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
      setConflict(failure.response?.status === 409);
    } finally {
      setBusy(false);
    }
  }

  async function reloadProduct() {
    setBusy(true);
    setError('');
    try {
      setCurrent(await getProduct(current.id));
      setConflict(false);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={current.id ? 'Редактировать товар' : 'Новый товар'} onClose={onClose} wide>
    <form className="stack-form" key={current.updatedAt || 'create'} onSubmit={submit}>
      <div className="form-columns">
        <label>Название<input name="title" defaultValue={current.title} maxLength="150" required /></label>
        <label>Категория<input name="category" defaultValue={current.category} maxLength="60" required /></label>
        <label>Цена, BYN<input type="number" name="price" defaultValue={current.price}
          min="0.01" max="99999999.99" step="0.01" required /></label>
        <label>Остаток<input type="number" name="stockQuantity" defaultValue={current.stockQuantity ?? 0}
          min="0" max="1000000" step="1" required /></label>
      </div>
      <label>Описание товара
        <textarea name="description" rows="4" maxLength="2000" defaultValue={current.description}
          placeholder="Особенности, характеристики и комплектация" />
      </label>
      <label>Адрес изображения<input name="imageUrl" placeholder="https://…" maxLength="2048" defaultValue={current.imageUrl} /></label>
      <label className="check-label"><input type="checkbox" name="inStock" defaultChecked={current.inStock ?? true} /> Доступен для покупки</label>
      {error && <p className="notice error" role="alert">{error}</p>}
      {conflict && <button type="button" className="btn btn-secondary" onClick={reloadProduct} disabled={busy}>Загрузить данные с сервера</button>}
      <button type="submit" className="btn btn-primary" disabled={busy || conflict}>Сохранить товар</button>
    </form>
  </Modal>;
}

export default function AdminPage({ session, request, onAuth, onStockChanged }) {
  const [tab, setTab] = useState('products');
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove(product) {
    if (!window.confirm(`Убрать «${product.title}» из каталога?`)) return;
    setBusy(true);
    setError('');
    try {
      await deleteProduct(product.id);
      onStockChanged();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (!session.ready) return <p className="empty" role="status">Проверяем сессию…</p>;
  if (session.user?.role !== 'admin') return <div className="empty">
    <h1>Управление магазином</h1><p>Раздел доступен администратору.</p>
    {!session.user && <button type="button" className="btn btn-primary" onClick={onAuth}>Войти</button>}
  </div>;

  return <div className="subpage">
    <div className="section-heading"><div><h1>Управление магазином</h1><p>Каталог и заказы покупателей.</p></div></div>
    <div className="chips admin-tabs" aria-label="Разделы управления">
      {[['products', 'Товары'], ['orders', 'Заказы']].map(([value, name]) =>
        <button key={value} className={`chip ${tab === value ? 'active' : ''}`} type="button"
          aria-pressed={tab === value} onClick={() => setTab(value)}>{name}</button>)}
    </div>
    {tab === 'orders' ? <OrdersPage ready user={session.user} manage onStockChanged={onStockChanged} /> : <>
      <div className="admin-toolbar"><button type="button" className="btn btn-primary" onClick={() => setEditing({})}>
        <Icon name="plus" size={19} /> Добавить товар</button></div>
      {(error || request.error) && <div className="notice error" role="alert">{error || request.error}
        {request.error && <button type="button" className="text-button" onClick={request.reload}>Повторить</button>}</div>}
      {request.loading && !request.data ? <p role="status">Загружаем товары…</p> : <div className="admin-list">
        {(request.data || []).map((product) => <article className="surface admin-row" key={product.id}>
          <ProductImage product={product} />
          <div><h2>{product.title}</h2><p className="muted">{product.category} · {formatMoney(toCents(product.price))} · {product.stockQuantity} шт.</p>
            <p className="muted admin-description">{product.description || 'Описание пока не добавлено'}</p></div>
          <div className="order-actions">
            <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => setEditing(product)}>Изменить</button>
            <button className="icon-btn danger-text" type="button" disabled={busy} aria-label={`Удалить: ${product.title}`}
              onClick={() => remove(product)}><Icon name="trash" size={19} /></button>
          </div>
        </article>)}
      </div>}
    </>}
    {editing && <ProductDialog product={editing} onClose={() => setEditing(null)}
      onSaved={() => { setEditing(null); onStockChanged(); }} />}
  </div>;
}
