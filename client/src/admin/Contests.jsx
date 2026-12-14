import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminFetch, formatLocal, useAdminData } from './adminApi.js';
import Status from '../components/Status.jsx';

// The season's contests, with "Add contest" and an editor for each one.
export default function Contests() {
  const { data: rounds, error, loading, reload } = useAdminData('/rounds');
  const [editing, setEditing] = useState(null); // a round, 'new', or null

  if (!rounds) return <Status loading={loading} error={error} />;
  return (
    <>
      <div className="title-row">
        <h1>Contests</h1>
        {editing !== 'new' && <button className="button" onClick={() => setEditing('new')}>Add contest</button>}
      </div>
      {editing === 'new' && (
        <ContestForm
          round={suggestNext(rounds)}
          title={`Contest ${rounds.length + 1}`}
          onCancel={() => setEditing(null)}
          onSaved={() => (setEditing(null), reload())}
        />
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Starts (Alberta time)</th><th>Kattis</th><th className="num">In person</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((r) =>
              editing?.id === r.id ? (
                <tr key={r.id}>
                  <td colSpan={5}>
                    <ContestForm round={r} title={`Contest ${r.number}`} onCancel={() => setEditing(null)}
                      onSaved={() => (setEditing(null), reload())} />
                  </td>
                </tr>
              ) : (
                <tr key={r.id}>
                  <td className="strong">{r.number}</td>
                  <td>{formatLocal(r.starts_local)}</td>
                  <td>
                    <span className="link-list">
                      {r.kattis_url ? <a href={r.kattis_url}>Contest</a> : <span className="muted">no link</span>}
                      {r.upsolve_kattis_url ? <a href={r.upsolve_kattis_url}>Upsolve</a> : <span className="muted">no upsolve</span>}
                    </span>
                  </td>
                  <td className="num">{r.attendance_count}</td>
                  <td>
                    <span className="link-list">
                      <Link to={`/admin/contests/${r.id}`}>Attendance</Link>
                      <button type="button" className="link-button" onClick={() => setEditing(r)}>Edit</button>
                    </span>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// A new contest defaults to the second Saturday of the month after the last one,
// 11:00 to 1:30, with upsolving until noon the next Friday.
function suggestNext(rounds) {
  const last = rounds.at(-1)?.starts_local;
  const base = last ? new Date(`${last.slice(0, 7)}-01T00:00:00Z`) : new Date();
  const month = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + (last ? 1 : 0), 1));
  const firstSat = 1 + ((6 - month.getUTCDay() + 7) % 7);
  const day = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), firstSat + 7));
  const iso = (d) => d.toISOString().slice(0, 10);
  return {
    starts_local: `${iso(day)}T11:00`,
    duration_min: 150,
    format: 'In person',
    upsolve_ends_local: `${iso(new Date(day.getTime() + 6 * 864e5))}T12:00`,
  };
}

function ContestForm({ round, title, onCancel, onSaved }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    body.duration_min = Number(body.duration_min);
    setBusy(true);
    try {
      await adminFetch(round.id ? `/rounds/${round.id}` : '/rounds', { method: round.id ? 'PATCH' : 'POST', body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <form className="admin-form admin-card" onSubmit={submit}>
      <h2>{title}</h2>
      <div className="form-grid">
        <label>Starts (Alberta time)
          <input name="starts_local" type="datetime-local" defaultValue={round.starts_local ?? ''} required />
        </label>
        <label>Length (minutes)
          <input name="duration_min" type="number" min="10" defaultValue={round.duration_min ?? 150} required />
        </label>
        <label>Kattis contest link
          <input name="kattis_url" type="url" placeholder="https://open.kattis.com/contests/…" defaultValue={round.kattis_url ?? ''} />
        </label>
        <label>Upsolve contest link
          <input name="upsolve_kattis_url" type="url" placeholder="https://open.kattis.com/contests/…" defaultValue={round.upsolve_kattis_url ?? ''} />
        </label>
        <label>Upsolving ends (Alberta time)
          <input name="upsolve_ends_local" type="datetime-local" defaultValue={round.upsolve_ends_local ?? ''} />
        </label>
        <label>Format
          <input name="format" defaultValue={round.format ?? 'In person'} />
        </label>
      </div>
      <p className="muted">Links can be added later, once the contest exists on Kattis. The leaderboard picks up results on its next update.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
