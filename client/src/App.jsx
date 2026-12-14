import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import AdminDashboard from './pages/AdminDashboard';
import './styles.css';

export default function App() {
  const { auth } = useAuth();
  if (!auth) return <Login />;
  return auth.role === 'admin' ? <AdminDashboard /> : <StudentDashboard />;
}
