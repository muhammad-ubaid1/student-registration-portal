import { useAuth } from '../context/AuthContext';

export default function Layout({ title, children }) {
  const { auth, logout } = useAuth();
  return <div className="app-shell">
    <header className="topbar">
      <div><strong>Student Registration Portal</strong><span className="role-pill">{auth?.role}</span></div>
      <button className="secondary" onClick={logout}>Logout</button>
    </header>
    <main className="container"><div className="page-title"><h1>{title}</h1></div>{children}</main>
  </div>;
}
