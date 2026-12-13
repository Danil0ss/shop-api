import { useState } from 'react';
import Icon from './Icon';

export default function ProductImage({ product, className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = product?.imageUrl;
  return <div className={`product-image ${className}`}>
    {url && failedUrl !== url
      ? <img src={url} alt={product.title} loading="lazy" decoding="async" onError={() => setFailedUrl(url)} />
      : <Icon name="box" size={38} />}
  </div>;
}
