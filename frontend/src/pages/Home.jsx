import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// What to offer depends on who is looking: visitors, clients and Anna each get their own next steps.
export default function Home() {
  const { user } = useAuth();

  return (
    <div className="hero">
      <h1>Flooring Sales &amp; Installation</h1>
      <p className="lead">
        Hardwood, tile, vinyl, laminate and carpet, installed by Anna Johnson.
        Tell us about your rooms, get a quote, and track your project from request to final bill.
      </p>

      <div className="row">
        <Link to="/products"><button className="secondary">Browse products</button></Link>
        {!user && (
          <>
            <Link to="/register"><button>Register</button></Link>
            <Link to="/login"><button className="secondary">Log in</button></Link>
          </>
        )}
        {user?.role === 'client' && (
          <>
            <Link to="/requests/new"><button>Request a quote</button></Link>
            <Link to="/requests"><button className="secondary">My requests</button></Link>
          </>
        )}
        {user?.role === 'admin' && (
          <>
            <Link to="/requests"><button>Requests</button></Link>
            <Link to="/admin/dashboard"><button className="secondary">Dashboard</button></Link>
          </>
        )}
      </div>

      <div className="steps">
        <div className="card"><strong>1. Request</strong><p className="muted">Describe each room, pick the flooring you want and add photos.</p></div>
        <div className="card"><strong>2. Quote</strong><p className="muted">Anna sends an itemized quote. Accept it, or make a counteroffer.</p></div>
        <div className="card"><strong>3. Install and pay</strong><p className="muted">Your project is scheduled, completed and billed.</p></div>
      </div>
    </div>
  );
}
