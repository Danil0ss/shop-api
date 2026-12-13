import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { getProducts, getRates } from './api';
import SiteHeader, { Brand } from './components/SiteHeader';
import Icon from './components/Icon';
import { useCart } from './hooks/useCart';
import { useRequest } from './hooks/useRequest';
import { useSession } from './hooks/useSession';
import { useShopUpdates } from './hooks/useShopUpdates';
import { authLink, readRoute, receiptPath } from './navigation';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import CartPage from './pages/CartPage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import SupportPage from './pages/SupportPage';
import OrdersPage from './pages/OrdersPage';
import ReceiptPage from './pages/ReceiptPage';
import './App.css';

function Workspace({ session }) {
  const [{ page, productId, orderId, path, reviews, returnPath }, setRoute] = useState(readRoute);
  const [currency, setCurrency] = useState('BYN');
  const [notice, setNotice] = useState(null);
  const products = useRequest(getProducts);
  const rates = useRequest(getRates);
  const cart = useCart(session.user, products.data);
  const reloadProducts = products.reload;
  const reloadCart = cart.reload;
  const refreshStock = useCallback(() => {
    reloadProducts();
    reloadCart();
  }, [reloadProducts, reloadCart]);
  const announceOrder = useCallback((order) => {
    if (order?.status === 'completed') {
      setNotice({ message: `Чек заказа №${order.id} готов`, href: `#${receiptPath(order.id)}` });
    }
  }, []);
  const { supportRevision, ordersRevision } = useShopUpdates(refreshStock, announceOrder);

  useEffect(() => {
    const navigate = () => setRoute(readRoute());
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useLayoutEffect(() => { window.scrollTo(0, 0); }, [path]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), notice.href ? 9000 : 4200);
    return () => clearTimeout(timeout);
  }, [notice]);

  function goToAuth(destination) {
    window.location.hash = authLink(session.user ? 'account' : 'login', destination);
  }

  function openAuth() {
    goToAuth(path);
  }

  async function add(product) {
    const ok = await cart.change(product, 1);
    setNotice({ message: ok ? `«${product.title}» в корзине` : 'Количество не удалось изменить.', error: !ok });
  }

  return <>
    <a href="#main-content" className="skip-link" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main-content').focus();
    }}>Перейти к содержимому</a>
    <SiteHeader page={page === 'products' ? 'catalog' : page === 'receipt' ? 'orders' : page} session={session} cartCount={cart.count} currency={currency} rates={rates} onCurrency={setCurrency} onAuth={openAuth} />
    <main className="layout site-main" id="main-content" tabIndex={-1}>
      {['login', 'register', 'account'].includes(page) && <AuthPage key={page} page={page} session={session} returnPath={returnPath} />}
      {page === 'catalog' && <CatalogPage request={products} cart={cart} currency={currency} rates={rates} onAdd={add} />}
      {page === 'products' && <ProductPage key={productId} productId={productId} request={products} cart={cart} currency={currency}
        rates={rates} onAdd={add} user={session.user} showReviews={reviews}
        onAuth={() => goToAuth(`/products/${productId}/reviews`)} />}
      {page === 'cart' && <CartPage cart={cart} user={session.user} currency={currency} rates={rates} onAuth={openAuth}
        onOrder={(order) => {
          reloadProducts();
          setNotice({ message: `Заказ №${order.id} оформлен` });
          window.location.hash = '/orders';
        }} />}
      {page === 'orders' && <OrdersPage user={session.user} ready={session.ready} onAuth={openAuth} revision={ordersRevision} onStockChanged={refreshStock} />}
      {page === 'receipt' && <ReceiptPage key={orderId} orderId={orderId} session={session} revision={ordersRevision} onAuth={openAuth} />}
      {page === 'support' && <SupportPage session={session} revision={supportRevision} onAuth={openAuth} />}
      {page === 'admin' && <AdminPage session={session} request={products} onAuth={openAuth} onStockChanged={refreshStock} />}
    </main>
    <footer className="site-footer"><div className="layout footer-inner">
      <Brand /><span>Интернет-магазин электроники</span>
      <div><a href="#/catalog">Каталог</a><a href="#/orders">Заказы</a><a href="#/support">Поддержка</a></div>
    </div></footer>
    {notice && <div className={`toast ${notice.error ? 'toast-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
      <Icon name={notice.error ? 'close' : 'check'} size={18} />{notice.message}
      {notice.href && <a href={notice.href} onClick={() => setNotice(null)}>Открыть чек</a>}
    </div>}
  </>;
}

export default function App() {
  const session = useSession();
  return <Workspace key={session.user?.id || 'guest'} session={session} />;
}
