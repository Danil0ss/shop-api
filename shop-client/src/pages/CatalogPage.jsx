import { useRef, useState } from 'react';
import Icon from '../components/Icon';
import ProductImage from '../components/ProductImage';
import { AddProductButton, ProductPrice, ProductStock } from '../components/ProductPurchase';
import { formatRating, ratingCountLabel } from '../rating';

function ProductRating({ product }) {
  const hasRatings = product.ratingCount > 0;
  const average = hasRatings ? formatRating(product.ratingAverage) : '';
  const label = hasRatings ? `Оценка ${average} из 5, ${ratingCountLabel(product.ratingCount)}` : 'Пока нет оценок';

  return <a className={`card-rating ${hasRatings ? '' : 'card-rating-empty'}`} href={`#/products/${product.id}/reviews`} aria-label={`Отзывы о товаре ${product.title}. ${label}`}>
    <Icon name="star" size={15} />
    {hasRatings ? <><strong>{average}</strong><span>({product.ratingCount})</span></> : <span>Нет оценок</span>}
  </a>;
}

export default function CatalogPage({ request, cart, currency, rates, onAdd }) {
  const [category, setCategory] = useState('Все товары');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('default');
  const catalog = useRef(null);
  const products = request.data || [];
  const featured = products.find(({ title }) => title === 'Pulse H1');
  const categories = ['Все товары', ...new Set(products.map((product) => product.category).filter(Boolean))];
  const query = search.trim().toLocaleLowerCase('ru');
  const shown = products.filter((product) =>
    (category === 'Все товары' || product.category === category) &&
    [product.title, product.category, product.description].some((text) => text?.toLocaleLowerCase('ru').includes(query))
  );
  if (sort === 'price-asc') shown.sort((a, b) => Number(a.price) - Number(b.price));
  if (sort === 'price-desc') shown.sort((a, b) => Number(b.price) - Number(a.price));
  if (sort === 'title') shown.sort((a, b) => a.title.localeCompare(b.title, 'ru'));

  function browse() {
    catalog.current.scrollIntoView({ behavior: 'smooth' });
    catalog.current.focus({ preventScroll: true });
  }

  return <>
    <section className="hero">
      <div className="hero-art" />
      <div className="hero-copy">
        <p className="hero-kicker"><span /> МАГАЗИН ЭЛЕКТРОНИКИ</p>
        <h1>Техника в<br />твоём ритме<span>.</span></h1>
        <p className="hero-lead">Наушники, периферия и акустика для работы, игр и повседневных дел.</p>
        <button type="button" className="btn btn-primary hero-btn" onClick={browse}>Смотреть каталог <Icon name="arrow" /></button>
      </div>
      {featured && <a className="hero-product" href={`#/products/${featured.id}`}>
        <span><small>Наушники</small><strong>{featured.title}</strong></span><Icon name="external" size={18} />
      </a>}
    </section>
    <section className="catalog" aria-labelledby="catalog-title" ref={catalog} tabIndex={-1}>
      <div className="section-heading">
        <div><h2 id="catalog-title">Каталог</h2><p>Найдите технику для своего рабочего места.</p></div>
        <label className="search-field">
          <Icon name="search" size={19} />
          <span className="visually-hidden">Поиск по каталогу</span>
          <input type="search" placeholder="Поиск по каталогу" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </div>
      <div className="catalog-toolbar">
        <div className="chips" aria-label="Категории товаров">
          {categories.map((name) => <button key={name} type="button" aria-pressed={name === category}
            className={`chip ${name === category ? 'active' : ''}`} onClick={() => setCategory(name)}>{name}</button>)}
        </div>
        <label className="sort-field"><Icon name="sort" size={17} /><span className="visually-hidden">Сортировка</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="default">По умолчанию</option><option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option><option value="title">По названию</option>
          </select><Icon name="chevron" size={14} />
        </label>
      </div>
      {request.loading && !request.data ? <p className="empty" role="status">Загружаем каталог…</p>
        : request.error ? <div className="empty" role="alert"><p>{request.error}</p>
          <button className="btn btn-secondary" type="button" onClick={request.reload}>Повторить</button></div>
        : !shown.length ? <p className="empty">Товары не найдены.</p>
        : <div className="product-grid">
          {shown.map((product) => <article className="product-card" key={product.id}>
            <a className="product-visual" aria-label={`О товаре ${product.title}`} href={`#/products/${product.id}`}>
              <ProductImage product={product} /><ProductStock product={product} />
            </a>
            <div className="product-body">
              <p className="product-category">{product.category}</p>
              <h3><a className="text-button" href={`#/products/${product.id}`}>{product.title}</a></h3>
              <div className="card-purchase">
                <ProductRating product={product} />
                <div className="product-bottom"><ProductPrice product={product} currency={currency} rates={rates.data} />
                  <AddProductButton product={product} cart={cart} onAdd={onAdd} compact /></div>
              </div>
            </div>
          </article>)}
        </div>}
      {currency !== 'BYN' && rates.data?.rates[currency] &&
        <p className="rate-note">{rates.data.stale ? 'Сохранённый курс' : 'Курс'} {rates.data.source} за {
          new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC' }).format(new Date(rates.data.rates[currency].date))
        }. Пересчёт справочный.</p>}
    </section>
  </>;
}
