import { useCallback, useEffect, useState } from 'react';
import { onRefresh } from './navigation';

/** Loads JSON from the API; re-runs when the URL changes or router.refresh() is called. */
export function useApi<T>(url: string | null): { data: T | null; error: string | null; status: number | null; loading: boolean; reload: () => void } {
  const [state, setState] = useState<{ data: T | null; error: string | null; status: number | null; loading: boolean }>({ data: null, error: null, status: null, loading: Boolean(url) });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => onRefresh(reload), [reload]);
  useEffect(() => {
    if (!url) return;
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fetch(url, { credentials: 'same-origin' })
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!live) return;
        setState(r.ok ? { data: j as T, error: null, status: r.status, loading: false } : { data: null, error: (j as { message?: string } | null)?.message ?? `HTTP ${r.status}`, status: r.status, loading: false });
      })
      .catch(() => live && setState({ data: null, error: 'Không kết nối được máy chủ.', status: null, loading: false }));
    return () => {
      live = false;
    };
  }, [url, tick]);
  return { ...state, reload };
}
