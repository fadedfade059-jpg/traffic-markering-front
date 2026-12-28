import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from './auth';

const REFRESH_MS = 20_000;

export const isOpenPayout = (detail) =>
  detail?.transaction?.type === 'PAYOUT' && ['PENDING', 'SENT'].includes(detail.transaction.status);

// Список, карточка выплаты и операция креатора читают одну и ту же заявку.
// Ответ запроса, начатого до действия пользователя, не должен вернуть старый статус.
const useLiveOperations = (request, fallback, poll = isOpenPayout) => {
  const [data, setData] = useState(null);
  const [pageError, setPageError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const writing = useRef(false);
  const reading = useRef(null);

  const load = useCallback(async () => {
    if (writing.current) return;
    const id = ++revision.current;
    reading.current = id;
    try {
      const result = await request();
      if (id !== revision.current) return;
      setData(result.data);
      setPageError('');
    } catch (err) {
      if (id === revision.current) setPageError(errorMessage(err, fallback));
    } finally {
      if (reading.current === id) reading.current = null;
      if (id === revision.current) setLoading(false);
    }
  }, [request, fallback]);

  useEffect(() => {
    load();
    return () => { revision.current += 1; };
  }, [load]);

  const active = poll(data);
  useEffect(() => {
    if (!active) return undefined;
    const refresh = () => {
      if (!document.hidden && reading.current !== revision.current) load();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [active, load]);

  const update = async (action, done, failed) => {
    if (writing.current || pageError) return;
    writing.current = true;
    setBusy(true);
    const id = ++revision.current;
    try {
      const result = await action();
      if (id !== revision.current) return;
      setData(result.data);
      toast.success(done);
    } catch (err) {
      if (id !== revision.current) return;
      toast.error(errorMessage(err, failed));
      // В боте могли уже провести перевод. После ошибки только перечитываем.
      writing.current = false;
      await load();
    } finally {
      writing.current = false;
      setBusy(false);
    }
  };

  return { data, pageError, loading, busy, load, update };
};

export default useLiveOperations;
