import { useState, useCallback, useEffect, useRef } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import apiClient from '../../apiClient';
import { errorMessage } from '../../shared/auth';
import { fileType } from './brand.mjs';

export const brandList = () => apiClient.instance.get('/api/brand').then(r => r.data);

function base(id) {
  if (!/^[\da-f-]{36}$/i.test(id)) throw new Error('Проверьте ссылку на оффер.');
  return '/api/brand/' + id;
}
export async function action(id, op, args) {
  return (await apiClient.instance.post(base(id) + '/' + op, args)).data;
}

export async function sendFile(id, file, onProgress) {
  const contentType = fileType(file);
  const { uploadUrl, key } = await action(id, 'upload', { filename: file.name, contentType });
  // Signed storage URLs must never receive the Offer Authorization header.
  await axios.put(uploadUrl, file, {
    headers: { 'Content-Type': contentType },
    onUploadProgress: ({loaded}) => onProgress?.(Math.min(99, Math.floor(100 * loaded / file.size))),
  });
  return key;
}

export function useBrand(id) {
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++request.current;
    try {
      const { data } = await apiClient.instance.get(base(id));
      if (request.current === seq) {
        setView(data);
        setError('');
      }
    } catch (e) {
      if (request.current === seq) setError(errorMessage(e, 'Не удалось загрузить оффер'));
    }
  }, [id]);

  useEffect(() => {
    reload();
    return () => { request.current++; };
  }, [reload]);

  const mutate = async (op, args, success) => {
    if (busy) return null;
    setBusy(true);
    try {
      const data = await action(id, op, args);
      request.current++;
      setView(data);
      setError('');
      if (success) toast.success(success);
      return data;
    } catch (e) {
      toast.error(errorMessage(e, 'Не удалось сохранить изменения'));
      await reload();
      return null;
    } finally { setBusy(false); }
  };

  return { view, busy, error, reload, mutate };
}
