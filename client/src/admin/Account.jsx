import { useState } from 'react';
import { adminFetch } from './adminApi.js';
import { useAdmin } from './AdminApp.jsx';

export default function Account() {
  const me = useAdmin();
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (body.next !== body.confirm) return setMessage({ error: 'The new passwords don’t match.' });
    try {
      await adminFetch('/password', { method: 'POST', body });
      form.reset();
      setMessage({ ok: 'Password changed. Other browsers you were signed in on are signed out.' });
    } catch (err) {
      setMessage({ error: err.message });
    }
  };

  return (
    <>
      <h1>Account</h1>
      <p>{me.name} · {me.email}</p>
      <form className="admin-form admin-card" onSubmit={submit}>
        <h2>Change password</h2>
        <label>Current password
          <input name="current" type="password" autoComplete="current-password" required />
        </label>
        <label>New password (at least 10 characters)
          <input name="next" type="password" autoComplete="new-password" minLength={10} required />
        </label>
        <label>New password again
          <input name="confirm" type="password" autoComplete="new-password" minLength={10} required />
        </label>
        {message?.error && <p className="error" role="alert">{message.error}</p>}
        {message?.ok && <p role="status">{message.ok}</p>}
        <button className="button">Change password</button>
      </form>
    </>
  );
}
