import Icon from './Icon';

export function Brand() {
  return <a className="brand" href="#/catalog" aria-label="VOLT, каталог">
    <span className="brand-mark"><Icon name="bolt" size={19} /></span>VOLT<span className="brand-dot">.</span>
  </a>;
}

export default function SiteHeader({ page, session, cartCount, currency, onCurrency, rates, onAuth }) {
  const links = [
    ['catalog', 'Каталог'], ['orders', 'Заказы'], ['support', 'Поддержка'],
    ...(session.user?.role === 'admin' ? [['admin', 'Управление']] : [])
  ];

  return (
    <header className="site-header">
      <div className="layout header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Главное меню">
          {links.map(([route, label]) => (
            <a key={route} href={`#/${route}`} aria-current={page === route ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <label className="currency-select" title={rates.error || 'Валюта для справочного пересчёта'}>
            <span className="visually-hidden">Валюта цен</span>
            <select value={currency} onChange={(event) => onCurrency(event.target.value)}>
              {['BYN', 'USD', 'EUR', 'RUB'].map((code) => (
                <option key={code} disabled={code !== 'BYN' && !rates.data?.rates[code]}>{code}</option>
              ))}
            </select>
            <Icon name="chevron" size={13} />
          </label>
          <button type="button" className="icon-btn account-button" disabled={!session.ready}
            aria-label={session.user ? 'Аккаунт' : 'Войти'} title={session.user?.name || session.user?.email || 'Войти'} onClick={onAuth}>
            <Icon name="user" />{session.user && <span className="account-dot" />}
          </button>
          <a className="header-cart" href="#/cart" aria-current={page === 'cart' ? 'page' : undefined}
            aria-label={`Корзина, товаров: ${cartCount}`}>
            <Icon name="bag" size={18} /><span className="cart-label">Корзина</span><span className="cart-counter">{cartCount}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
