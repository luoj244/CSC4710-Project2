import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { day, money } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const STATUSES = ['submitted', 'quoted', 'accepted', 'rejected', 'canceled'];

// One list for both roles: a client sees their own requests, Anna sees everyone's and can filter.
export default function Requests() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/requests${status ? `?status=${status}` : ''}`)
      .then((d) => setRows(d.requests))
      .catch((e) => setError(e.message));
  }, [status]);

  return (
    <div>
      <div className="row between">
        <h1>{isAdmin ? 'Requests' : 'My requests'}</h1>
        {!isAdmin && <Link to="/requests/new"><button>+ New request</button></Link>}
      </div>
      <label>Status{' '}
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      {error && <p className="err">{error}</p>}
      <table>
        <thead>
          <tr>
            <th>#</th>{isAdmin && <th>Client</th>}<th>Address</th><th>Rooms</th><th className="num">Area</th>
            <th className="num">Budget</th><th>Start</th><th>Submitted</th><th>Status</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows?.map((r) => (
            <tr key={r.request_id}>
              <td>{r.request_id}</td>
              {isAdmin && <td>{r.client_name}</td>}
              <td>{r.service_address}</td>
              <td>{r.room_count}</td>
              <td className="num">{r.total_sqft.toLocaleString()} sq ft</td>
              <td className="num">{money(r.budget)}</td>
              <td>{day(r.pref_start_date)}</td>
              <td>{day(r.created_at)}</td>
              <td>
                <StatusBadge status={r.status} />
                {r.has_open_quote && <> <span className="badge badge-open">quote open</span></>}
              </td>
              <td><Link to={`/requests/${r.request_id}`}>Open</Link></td>
            </tr>
          ))}
          {rows && !rows.length && <tr><td colSpan={isAdmin ? 10 : 9}>No requests found.</td></tr>}
          {!rows && !error && <tr><td colSpan={isAdmin ? 10 : 9}>Loading…</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
