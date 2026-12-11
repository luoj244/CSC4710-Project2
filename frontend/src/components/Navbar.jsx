import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// Partners: add your links in the marked spots as you build pages.
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="brand">Anna Johnson Flooring</Link>
      <div className="nav-links">
        <Link to="/products">Products</Link>

        {/* Client links */}
        {user?.role === 'client' && (
          <>
            <Link to="/requests">My requests</Link>
            <Link to="/requests/new">New request</Link>
            <Link to="/orders">My orders</Link>
            <Link to="/bills">My bills</Link>
          </>
        )}

        {/* Admin links */}
        {user?.role === 'admin' && (
          <>
            <Link to="/requests">Requests</Link>
            <Link to="/orders">Orders</Link>
            <Link to="/bills">Bills</Link>
            <Link to="/admin/dashboard">Dashboard</Link>
          </>
        )}

        {user ? (
          <>
            <span className="nav-user">{user.name}{user.role === 'admin' ? ' (admin)' : ''}</span>
            <button className="link-btn" onClick={onLogout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}