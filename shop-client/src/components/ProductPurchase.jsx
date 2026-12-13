import Icon from './Icon';
import { formatEstimate, formatMoney, toCents } from '../money';

export function ProductStock({ product }) {
  const available = product.inStock && product.stockQuantity > 0;
  return <span className={`stock ${available ? '' : 'stock-empty'}`}><i />{available ? `В наличии · ${product.stockQuantity} шт.` : 'Нет в наличии'}</span>;
}

export function ProductPrice({ product, currency, rates }) {
  const cents = toCents(product.price);
  return <div className="product-price">
    <strong>{formatMoney(cents)}</strong>
    {currency !== 'BYN' && <small>{formatEstimate(cents, currency, rates)}</small>}
  </div>;
}

export function AddProductButton({ product, cart, onAdd, compact = false }) {
  const quantity = cart.data?.items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const disabled = !cart.data || cart.busy || !product.inStock || quantity >= Math.min(product.stockQuantity, 99);
  return <button type="button" className={compact ? 'add-button' : 'btn btn-primary'} disabled={disabled}
    onClick={() => onAdd(product)} aria-label={compact ? `В корзину: ${product.title}` : undefined}>
    <Icon name={compact ? 'plus' : 'bag'} size={compact ? 20 : 18} />{!compact && 'В корзину'}
  </button>;
}
