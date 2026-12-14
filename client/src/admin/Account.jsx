import { useState } from 'react';
import { adminFetch } from './adminApi.js';
import { useAdmin } from './AdminApp.jsx';

export default function Account() {
  const me = useAdmin();
  const [details, setDetails] = useState(null);
  const [message, setMessage] = useState(null);

  const saveDetails = async (e) => {
    e.preventDefault();
    try {
      const saved = await adminFetch('/me', { method: 'PATCH', body: Object.fromEntries(new FormData(e.currentTarget)) });
      Object.assign(me, saved);
      setDetails({ ok: `Saved. Sign in with ${saved.email} from now on.` });
    } catch (err) {
      setDetails({ error: err.message });
    }
  };

  const changePassword = async (e) => {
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
      <form className="admin-form admin-card" onSubmit={saveDetails}>
        <h2>Your details</h2>
        <div className="form-grid">
          <label>Name
            <input name="name" defaultValue={me.name} required />
          </label>
          <label>Email (you sign in with this)
            <input name="email" type="email" defaultValue={me.email} autoComplete="username" required />
          </label>
        </div>
        {details?.error && <p className="error" role="alert">{details.error}</p>}
        {details?.ok && <p role="status">{details.ok}</p>}
        <button className="button">Save</button>
      </form>
      <form className="admin-form admin-card" onSubmit={changePassword}>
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
