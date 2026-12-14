import { useState } from 'react';
import { adminFetch, useAdminData } from './adminApi.js';
import { useAdmin } from './AdminApp.jsx';
import Status from '../components/Status.jsx';

// Who can sign in. Owners can add and remove admins; a new admin gets a random first
// password, shown here once. Other admins only see the list.
export default function Admins() {
  const me = useAdmin();
  const { data, error, loading, reload } = useAdminData('/admins');
  const [created, setCreated] = useState(null);
  const [formError, setFormError] = useState(null);

  if (!data) return <Status loading={loading} error={error} />;

  const add = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setFormError(null);
    try {
      const fields = new FormData(form);
      const body = { name: fields.get('name'), email: fields.get('email'), is_owner: fields.get('is_owner') === 'on' };
      setCreated(await adminFetch('/admins', { method: 'POST', body }));
      form.reset();
      reload();
    } catch (err) {
      setFormError(err.message);
    }
  };
  const remove = async (a) => {
    if (!window.confirm(`Remove ${a.name} as an admin?`)) return;
    await adminFetch(`/admins/${a.id}`, { method: 'DELETE' });
    reload();
  };

  return (
    <>
      <h1>Admins</h1>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.id}>
                <td className="team">{a.name}</td>
                <td>{a.email}</td>
                <td>{a.is_owner ? 'Owner' : 'Admin'}</td>
                <td>
                  {a.id === me.id ? <span className="muted">you</span> : me.is_owner && (
                    <button type="button" className="link-button danger" onClick={() => remove(a)}>Remove</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!me.is_owner && (
        <p className="muted">Only an owner can add or remove admins. Ask {owners(data)} if someone needs access.</p>
      )}
      {me.is_owner && (
      <form className="admin-form admin-card" onSubmit={add}>
        <h2>Add an admin</h2>
        <div className="form-grid">
          <label>Name<input name="name" required /></label>
          <label>Email<input name="email" type="email" required /></label>
        </div>
        {formError && <p className="error" role="alert">{formError}</p>}
        <label className="checkbox-label">
          <input name="is_owner" type="checkbox" /> Owner: can also add and remove admins
        </label>
        <button className="button">Add admin</button>
      </form>
      )}
      {created && (
        <p className="live-banner" role="status">
          <strong>{created.name}</strong>{created.is_owner ? ' (owner)' : ''} can sign in with {created.email} and the password{' '}
          <code>{created.password}</code>. Send it to them privately; it won’t be shown again. They can change it under Account.
        </p>
      )}
    </>
  );
}

// "Sami" or "Sami or Darcy"
function owners(admins) {
  return admins.filter((a) => a.is_owner).map((a) => a.name).join(' or ') || 'an owner';
}
