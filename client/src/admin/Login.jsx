import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { adminFetch } from './adminApi.js';
import { usePageTitle } from '../usePageTitle.js';

export default function Login() {
  usePageTitle('Admin sign in');
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await adminFetch('/login', { method: 'POST', body: Object.fromEntries(form) });
      navigate(location.state?.from ?? '/admin', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <section className="admin admin-login">
      <h1>Admin sign in</h1>
      <p className="muted">For league coaches and organizers.</p>
      <form className="admin-form" onSubmit={submit}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </section>
  );
}
