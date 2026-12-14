import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminFetch, formatLocal, useAdminData } from './adminApi.js';
import Status from '../components/Status.jsx';
import StudentForm from './StudentForm.jsx';

// Check students in for one contest. Each check is 10 prize-draw tickets.
export default function Attendance() {
  const { id } = useParams();
  const rounds = useAdminData('/rounds');
  const roster = useAdminData('/roster');
  const marks = useAdminData(`/rounds/${id}/attendance`);
  const [search, setSearch] = useState('');
  const [school, setSchool] = useState('');
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);

  const round = rounds.data?.find((r) => String(r.id) === id);
  const present = useMemo(() => new Map((marks.data ?? []).map((m) => [m.roster_id, m])), [marks.data]);
  const schools = useMemo(
    () => [...new Set((roster.data ?? []).map((s) => s.university).filter(Boolean))].sort(),
    [roster.data],
  );

  if (!rounds.data || !roster.data || !marks.data) {
    const err = rounds.error ?? roster.error ?? marks.error;
    return <Status loading={!err} error={err} />;
  }
  if (!round) return <p>No such contest. <Link to="/admin">Back to contests</Link></p>;

  const toggle = async (student, on) => {
    setError(null);
    // Show the change right away, then save it; undo it if saving fails.
    const mark = { roster_id: student.id, recorded_by: 'you' };
    marks.setData((list) => (on ? [...list, mark] : list.filter((m) => m.roster_id !== student.id)));
    try {
      await adminFetch(`/rounds/${id}/attendance/${student.id}`, { method: on ? 'PUT' : 'DELETE' });
    } catch (err) {
      setError(`Couldn’t save ${student.name}: ${err.message}`);
      marks.reload();
    }
  };

  const q = search.trim().toLowerCase();
  const shown = roster.data.filter(
    (s) =>
      (!school || s.university === school) &&
      (!q || s.name.toLowerCase().includes(q) || (s.kattis_id ?? '').includes(q)),
  );
  const count = roster.data.filter((s) => (!school || s.university === school) && present.has(s.id)).length;

  return (
    <>
      <p><Link to="/admin">← Contests</Link></p>
      <div className="title-row">
        <h1>Contest {round.number} attendance</h1>
        <span className="muted">{formatLocal(round.starts_local)}</span>
      </div>
      <p className="muted">
        Check everyone who came in person. Each check is worth 10 tickets and shows on the leaderboard right away.
      </p>
      <div className="admin-tools">
        <input type="search" placeholder="Search name or Kattis username" value={search}
          onChange={(e) => setSearch(e.target.value)} aria-label="Search students" />
        <select value={school} onChange={(e) => setSchool(e.target.value)} aria-label="School">
          <option value="">All schools</option>
          {schools.map((s) => <option key={s}>{s}</option>)}
        </select>
        <strong>{count} here</strong>
        {!adding && <button type="button" className="button secondary" onClick={() => setAdding(true)}>Add student</button>}
      </div>
      {adding && (
        <StudentForm
          student={{ name: search, university: school }}
          submitLabel="Add and check in"
          onCancel={() => setAdding(false)}
          onSaved={async (student) => {
            setAdding(false);
            setSearch('');
            roster.setData((list) => [...list, student].sort((a, b) => a.name.localeCompare(b.name)));
            await toggle(student, true);
          }}
        />
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="checklist">
        {shown.map((s) => {
          const mark = present.get(s.id);
          return (
            <li key={s.id}>
              <label>
                <input type="checkbox" checked={!!mark} onChange={(e) => toggle(s, e.target.checked)} />
                <span>
                  <span className="team">{s.name}</span>
                  <span className="school">
                    {[s.university, s.kattis_id ?? 'no Kattis username'].filter(Boolean).join(' · ')}
                    {mark && ` · checked in by ${mark.recorded_by ?? mark.initials ?? 'the sheet'}`}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {!shown.length && <li className="muted">No students match. Use “Add student” to add them.</li>}
      </ul>
    </>
  );
}
