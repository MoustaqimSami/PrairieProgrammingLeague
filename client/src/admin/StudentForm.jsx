import { useState } from 'react';
import { adminFetch } from './adminApi.js';

// Add or edit one student. onSaved gets the saved student back.
export default function StudentForm({ student, submitLabel = 'Save', onCancel, onSaved }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const saved = await adminFetch(student.id ? `/roster/${student.id}` : '/roster', {
        method: student.id ? 'PATCH' : 'POST',
        body,
      });
      onSaved({ ...student, ...saved });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <form className="admin-form admin-card" onSubmit={submit}>
      <div className="form-grid">
        <label>Name
          <input name="name" defaultValue={student.name ?? ''} required autoFocus />
        </label>
        <label>School
          <input name="university" defaultValue={student.university ?? ''} placeholder="e.g. UCalgary" />
        </label>
        <label>Kattis username
          <input name="kattis_id" defaultValue={student.kattis_id ?? ''} placeholder="from their Kattis profile link" />
        </label>
      </div>
      <p className="muted">The Kattis username links attendance to their contest results. It’s the last part of open.kattis.com/users/…</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
