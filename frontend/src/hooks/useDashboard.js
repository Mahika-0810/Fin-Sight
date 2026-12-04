import { useCallback, useEffect, useState } from 'react';
import { getDashboard } from '../services/dashboardApi.js';
import { parseApiError } from '../services/api.js';

/**
 * Loads dashboard data for a month (null = latest month with data).
 * Returns { status: 'loading'|'ready'|'error', data, error, reload }.
 * Old data stays visible while a new month loads, so the page does not flash empty.
 */
export default function useDashboard(month) {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: s.data ? 'ready' : 'loading', error: '' }));
    getDashboard(month, controller.signal)
      .then((data) => setState({ status: 'ready', data, error: '' }))
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setState((s) => ({ ...s, status: 'error', error: parseApiError(err).message }));
      });
    return () => controller.abort();
  }, [month, tick]);

  return { ...state, reload };
}
