import { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '../../apiClient';

// Одна и та же карточка доступна на главной креатора и в полном списке работ.
export default function useCreatorApplications() {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const response = await apiClient.api.myApplications();
      if (request !== latest.current) return;
      setData(Array.isArray(response.data) ? response.data : []);
      setError(null);
    } catch (err) {
      if (request === latest.current) setError(err);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  const applyRevision = (updated) => {
    // Загрузка, начатая до исправления, может вернуть прежнюю запись.
    latest.current += 1;
    setData((rows) => rows.map((row) =>
      row.id === updated.id && row.revisionCount === updated.revisionCount && row.revisionRequestedAt
        ? updated : row));
  };

  return { data, error, loading, reload, applyRevision };
}
