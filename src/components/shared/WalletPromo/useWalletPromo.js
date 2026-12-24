import { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '../../../apiClient';
import { useSession } from '../../../shared/session';
import { forgetPromo, pendingPromo, promoRequest, validPromo } from '../../../shared/promo.mjs';

export default function useWalletPromo(walletRole) {
  const { user } = useSession();
  const enabled = user?.role === walletRole;
  const [suggestion] = useState(() => enabled ? pendingPromo() : '');
  const [promo, setPromo] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [message, setMessage] = useState('');
  const revision = useRef(0);
  const applying = useRef(false);

  const reload = useCallback(async () => {
    if (!enabled || applying.current) return;
    const id = ++revision.current;
    setLoading(true);
    try {
      const { data } = await apiClient.api.myPromo({ timeout: 8000 });
      if (revision.current !== id) return;
      if (!validPromo(data, walletRole)) throw new Error();
      setPromo(data);
      if (data.state !== 'NONE') setMessage('');
    } catch {
      if (revision.current === id) setPromo(null);
    } finally {
      if (revision.current === id) setLoading(false);
    }
  }, [enabled, walletRole]);

  useEffect(() => {
    if (suggestion) forgetPromo();
    reload();
    return () => { revision.current++; };
  }, [reload, suggestion]);

  // Условия может изменить проверка, отмена другой заявки или окончание срока.
  useEffect(() => {
    if (!['WAITING', 'ACTIVE', 'REVIEW', 'RESERVED'].includes(promo?.state)) return;
    const onVisible = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', onVisible);
    const delay = Date.parse(promo.expiresAt) - Date.now();
    const timer = delay > 0 && delay < 2147483000 ? setTimeout(reload, delay + 500) : null;
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [promo, reload]);

  const apply = async value => {
    if (!enabled || loading || applying.current || promo?.state !== 'NONE') return;
    const request = promoRequest(value, suggestion);
    if (!request) {
      setMessage('Введите от 3 до 18 символов. Подойдут латинские буквы, цифры, дефис и подчёркивание.');
      return;
    }
    const id = ++revision.current;
    applying.current = true;
    setLoading(true);
    setMessage('');
    try {
      const { data } = await apiClient.api.applyPromo(request, { timeout: 15000 });
      if (revision.current !== id) return;
      if (!validPromo(data, walletRole) || data.state === 'NONE') throw new Error();
      setPromo(data);
    } catch (error) {
      if (revision.current !== id) return;
      setMessage(error.response?.data?.message || 'Не удалось подтвердить промокод. Проверьте его статус.');
      // При потере ответа или конфликте узнаём итог, не повторяя POST.
      const status = error.response?.status;
      if (!status || status === 409 || status >= 500) {
        applying.current = false;
        await reload();
      }
    } finally {
      applying.current = false;
      if (revision.current === id) setLoading(false);
    }
  };

  return { enabled, promo, suggestion, loading, message, reload, apply, clearMessage: () => setMessage('') };
}
