import { useEffect, useRef } from 'react';
import Icon from '../components/Icon';
import ProductImage from '../components/ProductImage';
import ProductReviews from '../components/ProductReviews';
import { AddProductButton, ProductPrice, ProductStock } from '../components/ProductPurchase';

export default function ProductPage({ productId, request, cart, currency, rates, onAdd, user, onAuth, showReviews }) {
  const product = request.data?.find(({ id }) => id === productId);
  const reviews = useRef(null);
  const productLoaded = Boolean(product);

  useEffect(() => {
    if (showReviews && productLoaded && reviews.current) reviews.current.scrollIntoView();
  }, [productId, productLoaded, showReviews]);

  if (!product) {
    if (request.loading) return <p className="empty" role="status">Загружаем товар…</p>;
    if (request.error) return <div className="empty" role="alert"><p>{request.error}</p>
      <button className="btn btn-secondary" type="button" onClick={request.reload}>Повторить</button>
    </div>;
    return <div className="empty"><p>Товар не найден.</p><a className="btn btn-secondary" href="#/catalog">К каталогу</a></div>;
  }

  return <article className="subpage product-page">
    <a className="back-link" href="#/catalog">← Каталог</a>
    <div className="product-overview surface">
      <ProductImage product={product} />
      <div className="product-overview-info">
        <p className="product-category">{product.category}</p>
        <h1>{product.title}</h1>
        {product.description && <div className="product-description"><h2>Описание</h2><p className="muted">{product.description}</p></div>}
        <ProductStock product={product} />
        <ProductPrice product={product} currency={currency} rates={rates.data} />
        {cart.error && <p className="notice error" role="alert">{cart.error}</p>}
        <div className="product-overview-actions">
          <AddProductButton product={product} cart={cart} onAdd={onAdd} />
          <a className="btn btn-secondary" href={`#/products/${product.id}/reviews`}
            onClick={() => { if (showReviews) reviews.current.scrollIntoView(); }}>
            <Icon name="star" size={17} /> Отзывы
          </a>
        </div>
      </div>
    </div>
    <div ref={reviews} className="review-section">
      <ProductReviews productId={product.id} user={user} onAuth={onAuth} />
    </div>
  </article>;
}
