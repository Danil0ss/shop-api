import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, getCart, mergeCart, setCartQuantity } from '../api';
import { toCents } from '../money';

const guestKey = 'volt.guest-cart.v1';
const emptyCart = { items: [], subtotalCents: 0, deliveryCents: 1500 };

function readGuest() {
  try {
    const items = JSON.parse(localStorage.getItem(guestKey));
    return Array.isArray(items) ? items.filter((item) =>
      Number.isInteger(item?.productId) && item.productId > 0 &&
      Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99
    ).slice(0, 50) : [];
  } catch {
    return [];
  }
}

function writeGuest(items) {
  try {
    if (items.length) localStorage.setItem(guestKey, JSON.stringify(items));
    else localStorage.removeItem(guestKey);
  } catch {
    // The guest cart still works until the page closes.
  }
}

function formatGuest(lines, products) {
  const items = lines.map(({ productId, quantity }) => {
    const product = products?.find(({ id }) => id === productId);
    return {
      productId,
      quantity,
      title: product?.title || `Товар №${productId}`,
      imageUrl: product?.imageUrl,
      category: product?.category,
      priceCents: product ? toCents(product.price) : 0,
      availableQuantity: product?.inStock ? Math.min(99, product.stockQuantity) : 0
    };
  });
  return { ...emptyCart, items, subtotalCents: items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0) };
}

export function useCart(user, products) {
  const [guest, setGuest] = useState(readGuest);
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [loadedVersion, setLoadedVersion] = useState(0);
  const pending = useRef(false);
  const userId = user?.id;
  const reload = useCallback(() => {
    setError('');
    setVersion((previous) => previous + 1);
  }, []);

  useEffect(() => {
    if (!userId || busy) return;
    const controller = new AbortController();
    const items = readGuest();
    const request = items.length ? mergeCart(items, controller.signal) : getCart(controller.signal);
    request.then((data) => {
      if (controller.signal.aborted) return;
      if (items.length) writeGuest([]);
      if (data.skipped?.length) setError('Часть товаров из гостевой корзины недоступна в выбранном количестве.');
      setCart(data);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(errorMessage(failure));
    }).finally(() => {
      if (!controller.signal.aborted) setLoadedVersion(version);
    });

    return () => controller.abort();
  }, [userId, version, busy]);

  const displayed = user ? cart : formatGuest(guest, products);
  const refreshing = Boolean(user && loadedVersion !== version);

  async function change(product, delta) {
    if (!displayed || pending.current || refreshing) return false;
    const id = product.productId ?? product.id;
    const current = displayed.items.find((item) => item.productId === id);
    const target = delta === null ? 0 : (current?.quantity || 0) + delta;
    const limit = product.availableQuantity ?? (product.inStock ? Math.min(99, product.stockQuantity) : 0);
    const quantity = delta < 0 ? Math.max(0, Math.min(target, limit)) : target;
    setError('');
    if (quantity > limit || quantity < 0) {
      setError('Такого количества товара сейчас нет в наличии.');
      return false;
    }

    if (!user) {
      if (!current && guest.length >= 50) {
        setError('В корзине уже 50 разных товаров.');
        return false;
      }
      const next = guest.filter(({ productId }) => productId !== id);
      if (quantity) next.push({ productId: id, quantity });
      setGuest(next);
      writeGuest(next);
      return true;
    }

    pending.current = true;
    setBusy(true);
    try {
      setCart(await setCartQuantity(id, quantity));
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      try {
        setCart(await getCart());
      } catch {
        // Preserve the cart on a failed refresh.
      }
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return {
    data: displayed,
    count: displayed?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
    error,
    busy: busy || refreshing,
    change,
    reload
  };
}
