import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { day, money } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'canceled'
];

export default function Orders() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [status, setStatus] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setRows(null);
    setError('');

    api.get(`/orders${status ? `?status=${status}` : ''}`)
      .then((d) => {
        if (active) setRows(d.orders);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });

    return () => {
      active = false;
    };
  }, [status]);

  return (
    <div>
      <div className="row between">
        <h1>{isAdmin ? 'Orders' : 'My orders'}</h1>
      </div>

      <label>
        Status{' '}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All</option>

          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </label>

      {error && <p className="err">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>#</th>
            {isAdmin && <th>Client</th>}
            <th>Address</th>
            <th className="num">Agreed price</th>
            <th>Scheduled start</th>
            <th>Scheduled end</th>
            <th>Completion date</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>

        <tbody>
          {rows?.map((o) => (
            <tr key={o.order_id}>
              <td>{o.order_id}</td>

              {isAdmin && (
                <td>
                  {o.first_name} {o.last_name}
                </td>
              )}

              <td>{o.service_address}</td>

              <td className="num">
                {money(o.agreed_price)}
              </td>

              <td>{day(o.scheduled_start) || '—'}</td>
              <td>{day(o.scheduled_end) || '—'}</td>
              <td>{day(o.completion_date) || '—'}</td>

              <td>
                <StatusBadge status={o.status} />
              </td>

              <td>
                <Link to={`/orders/${o.order_id}`}>
                  Open
                </Link>
              </td>
            </tr>
          ))}

          {rows && !rows.length && (
            <tr>
              <td colSpan={isAdmin ? 9 : 8}>
                No orders found.
              </td>
            </tr>
          )}

          {!rows && !error && (
            <tr>
              <td colSpan={isAdmin ? 9 : 8}>
                Loading...
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}