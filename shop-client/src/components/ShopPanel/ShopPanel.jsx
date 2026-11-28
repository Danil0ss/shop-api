import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../../api';
import './ShopPanel.css';

const formatPrice = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'BYN'
}).format;

function ShopChat({ product, onOpenGeneralChat }) {
  const productId = product?.id ?? null;
  const socketRef = useRef(null);
  const logRef = useRef(null);
  const [status, setStatus] = useState('Подключение…');
  const [isConnected, setIsConnected] = useState(false);
  const [events, setEvents] = useState([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const socket = io(api.defaults.baseURL, {
      auth: { productId },
      autoConnect: false
    });
    socketRef.current = socket;

    const addEvent = (event) => setEvents((previous) => [...previous.slice(-49), event]);

    socket.on('connect', () => {
      setIsConnected(true);
      setStatus('Подключено');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      setStatus('Соединение потеряно. Переподключение…');
    });

    socket.on('connect_error', () => {
      setIsConnected(false);
      setStatus('Не удалось подключиться к чату');
    });

    socket.on('chat:message', addEvent);
    socket.on('chat:presence', ({ id, author, action }) => {
      addEvent({
        id,
        text: `${author} ${action === 'joined' ? 'подключился' : 'отключился'}`,
        system: true
      });
    });

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [productId]);

  useEffect(() => {
    const log = logRef.current;
    log.scrollTop = log.scrollHeight;
  }, [events]);

  const handleSend = (event) => {
    event.preventDefault();

    const text = draft.trim();
    const socket = socketRef.current;
    if (!text || !socket?.connected || isSending) return;

    setError('');
    setIsSending(true);
    socket.timeout(5000).emit('chat:send', text, (timeoutError, result) => {
      if (socketRef.current !== socket) return;
      setIsSending(false);

      if (timeoutError || !result?.ok) {
        setError(result?.error || 'Сервер не подтвердил отправку.');
        return;
      }

      setDraft((previous) => previous.trim() === text ? '' : previous);
    });
  };

  return (
    <section className="shop-panel" id="shop-chat" aria-labelledby="shop-chat-title">
      <h2 id="shop-chat-title">{product ? `Обсуждение: ${product.title}` : 'Общий чат магазина'}</h2>
      {product && (
        <button type="button" className="action-btn" onClick={onOpenGeneralChat}>
          В общий чат
        </button>
      )}
      <p className="shop-status" role="status">{status}</p>
      <div className="shop-chat-log" role="log" aria-label="Сообщения чата" ref={logRef}>
        {events.length === 0 && <p>В этой вкладке пока нет сообщений.</p>}
        {events.map(({ id, author, text, system }) => (
          <p key={id} className={system ? 'shop-chat-system' : undefined}>
            {author && <strong>{author}{': '}</strong>}{text}
          </p>
        ))}
      </div>
      <form className="shop-chat-form" onSubmit={handleSend}>
        <input
          aria-label="Сообщение"
          placeholder="Напишите сообщение"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={500}
        />
        <button
          type="submit"
          className="action-btn"
          disabled={!isConnected || !draft.trim() || isSending}
        >
          Отправить
        </button>
      </form>
      {error && <p className="shop-error" role="alert">{error}</p>}
    </section>
  );
}

export default function ShopPanel({ cartProducts, cart, onChangeQuantity, chatProduct, onOpenGeneralChat }) {
  const total = cartProducts.reduce((sum, product) => sum + product.price * cart[product.id], 0);

  return (
    <div className="shop-panels">
      <section className="shop-panel" aria-labelledby="shop-cart-title">
        <h2 id="shop-cart-title">Корзина</h2>
        {cartProducts.length === 0 && <p>Добавьте товары из каталога.</p>}
        <ul className="shop-cart-items">
          {cartProducts.map((product) => {
            const quantity = cart[product.id];
            return (
              <li key={product.id}>
                <span>{product.title} · {formatPrice(product.price)}</span>
                <div className="shop-cart-quantity">
                  <button
                    type="button"
                    className="action-btn"
                    aria-label={`Уменьшить количество: ${product.title}`}
                    onClick={() => onChangeQuantity(product, -1)}
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    className="action-btn"
                    aria-label={`Увеличить количество: ${product.title}`}
                    disabled={!product.inStock || !(product.stockQuantity > quantity)}
                    onClick={() => onChangeQuantity(product, 1)}
                  >
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="shop-cart-total" aria-live="polite">Итого <strong>{formatPrice(total)}</strong></p>
      </section>
      <ShopChat
        key={chatProduct?.id ?? 'general'}
        product={chatProduct}
        onOpenGeneralChat={onOpenGeneralChat}
      />
    </div>
  );
}
