import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// UX only: it hides pages from the wrong user but is not security, since anyone can call the API
// directly. Every route in the backend must still check requireLogin / requireAdmin itself.
// No `role` prop = any logged-in user.
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}
