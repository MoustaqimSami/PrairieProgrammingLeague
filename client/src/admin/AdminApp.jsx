import { createContext, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { adminFetch } from './adminApi.js';
import { usePageTitle } from '../usePageTitle.js';
import Login from './Login.jsx';
import Contests from './Contests.jsx';
import Attendance from './Attendance.jsx';
import Students from './Students.jsx';
import Admins from './Admins.jsx';
import Account from './Account.jsx';

// The signed-in admin, for any admin page that needs it.
const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

// Everything under /admin. Visitors who aren't signed in only ever see the sign-in page.
export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="*" element={<SignedIn />} />
    </Routes>
  );
}

function SignedIn() {
  usePageTitle('Admin');
  const [admin, setAdmin] = useState(undefined); // undefined = still checking
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    adminFetch('/me')
      .then(setAdmin)
      .catch(() => setAdmin(null));
  }, []);

  if (admin === undefined) return <p className="muted">Loading…</p>;
  if (admin === null) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  const signOut = async () => {
    await adminFetch('/logout', { method: 'POST' }).catch(() => {});
    navigate('/admin/login');
  };

  return (
    <AdminContext.Provider value={admin}>
      <section className="admin">
        <div className="admin-bar">
          <nav aria-label="Admin" className="admin-nav">
            <NavLink to="/admin" end>Contests</NavLink>
            <NavLink to="/admin/students">Students</NavLink>
            <NavLink to="/admin/admins">Admins</NavLink>
            <NavLink to="/admin/account">Account</NavLink>
          </nav>
          <span className="muted">
            {admin.name} ·{' '}
            <button type="button" className="link-button" onClick={signOut}>Sign out</button>
          </span>
        </div>
        <Routes>
          <Route index element={<Contests />} />
          <Route path="contests/:id" element={<Attendance />} />
          <Route path="students" element={<Students />} />
          <Route path="admins" element={<Admins />} />
          <Route path="account" element={<Account />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </section>
    </AdminContext.Provider>
  );
}
