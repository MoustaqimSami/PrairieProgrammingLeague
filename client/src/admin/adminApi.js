import { useCallback, useEffect, useState } from 'react';

// Talks to /api/admin. The sign-in cookie goes along automatically (same site).
// Throws an Error with the server's message, and .status (401 = signed out).
export async function adminFetch(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/admin${path}`, {
    method,
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// Like useApi, plus reload() to fetch again after a change.
export function useAdminData(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const reload = useCallback(
    () =>
      adminFetch(path)
        .then((data) => setState({ data, error: null, loading: false }))
        .catch((error) => setState({ data: null, error, loading: false })),
    [path],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload, setData: (fn) => setState((s) => ({ ...s, data: fn(s.data) })) };
}

// "2026-12-12T11:00" (league time) -> "Sat, Dec 12, 11:00 a.m."
export function formatLocal(local) {
  if (!local) return '';
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-CA', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  });
  const [h, min] = time.split(':').map(Number);
  return `${day}, ${((h + 11) % 12) + 1}:${String(min).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}
