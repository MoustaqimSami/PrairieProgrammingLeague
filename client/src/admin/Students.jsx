import { useState } from 'react';
import { adminFetch, useAdminData } from './adminApi.js';
import Status from '../components/Status.jsx';
import StudentForm from './StudentForm.jsx';

// Everyone in the league: add, edit, remove.
export default function Students() {
  const { data, error, loading, reload } = useAdminData('/roster');
  const rounds = useAdminData('/rounds');
  const [editing, setEditing] = useState(null); // a student, 'new', or null
  const [search, setSearch] = useState('');

  if (!data || !rounds.data) return <Status loading={loading} error={error ?? rounds.error} />;
  const numberOf = new Map(rounds.data.map((r) => [r.id, r.number]));
  const q = search.trim().toLowerCase();
  const shown = data.filter(
    (s) => !q || [s.name, s.university, s.kattis_id].some((v) => (v ?? '').toLowerCase().includes(q)),
  );

  const remove = async (s) => {
    if (!window.confirm(`Remove ${s.name}? Their attendance goes too (Kattis results stay).`)) return;
    await adminFetch(`/roster/${s.id}`, { method: 'DELETE' });
    reload();
  };

  return (
    <>
      <div className="title-row">
        <h1>Students</h1>
        {editing !== 'new' && <button className="button" onClick={() => setEditing('new')}>Add student</button>}
      </div>
      {editing === 'new' && (
        <StudentForm student={{}} onCancel={() => setEditing(null)} onSaved={() => (setEditing(null), reload())} />
      )}
      <div className="admin-tools">
        <input type="search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}
          aria-label="Search students" />
        <span className="muted">{data.length} students</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>Name</th><th>School</th><th>Kattis</th><th>In person</th><th></th></tr>
          </thead>
          <tbody>
            {shown.map((s) =>
              editing?.id === s.id ? (
                <tr key={s.id}>
                  <td colSpan={5}>
                    <StudentForm student={s} onCancel={() => setEditing(null)} onSaved={() => (setEditing(null), reload())} />
                  </td>
                </tr>
              ) : (
                <tr key={s.id}>
                  <td className="team">{s.name}</td>
                  <td>{s.university ?? <span className="muted">–</span>}</td>
                  <td>{s.kattis_id ?? <span className="muted">missing</span>}</td>
                  <td>{s.attended.map((id) => `#${numberOf.get(id) ?? '?'}`).join(', ') || <span className="muted">–</span>}</td>
                  <td>
                    <span className="link-list">
                      <button type="button" className="link-button" onClick={() => setEditing(s)}>Edit</button>
                      <button type="button" className="link-button danger" onClick={() => remove(s)}>Remove</button>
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
