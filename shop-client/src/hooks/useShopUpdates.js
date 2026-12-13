import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export function useShopUpdates(refreshStock, onOrderChange) {
  const [supportRevision, setSupportRevision] = useState(0);
  const [ordersRevision, setOrdersRevision] = useState(0);

  useEffect(() => {
    const socket = io({ autoConnect: false });
    const refreshSupport = () => setSupportRevision((current) => current + 1);
    const refreshOrders = () => setOrdersRevision((current) => current + 1);
    const refresh = () => {
      refreshStock();
      refreshSupport();
      refreshOrders();
    };
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    socket.on('connect', refresh);
    socket.on('catalog:changed', refreshStock);
    socket.on('support:changed', refreshSupport);
    socket.on('order:changed', (order) => {
      refreshOrders();
      onOrderChange(order);
    });
    document.addEventListener('visibilitychange', refreshVisible);
    socket.connect();

    return () => {
      document.removeEventListener('visibilitychange', refreshVisible);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [refreshStock, onOrderChange]);

  return { supportRevision, ordersRevision };
}
