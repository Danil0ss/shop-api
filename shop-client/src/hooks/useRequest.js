import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api';

export function useRequest(load, revision = 0) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const reload = useCallback(() => setVersion((previous) => previous + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, version, revision, data, error: '' });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ load, version, revision, data: null, error: errorMessage(error) });
      });
    return () => controller.abort();
  }, [load, version, revision]);

  const loading = result?.load !== load || version !== result?.version || revision !== result?.revision;
  return { data: result?.data, error: loading ? '' : result?.error, loading, reload };
}
