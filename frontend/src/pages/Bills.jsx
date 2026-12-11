import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { day, money } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const STATUSES = [
  'unpaid',
  'disputed',
  'paid',
  'superseded'
];

export default function Bills() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [status, setStatus] = useState('');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setRows(null);
    setError('');

    api.get(`/bills${status ? `?status=${status}` : ''}`)
      .then((data) => {
        if (active) setRows(data.bills);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [status]);

  const columnCount = isAdmin ? 10 : 9;

  return (
    <>
      <div className="row between">
        <h1>{isAdmin ? 'Bills' : 'My bills'}</h1>

        <label>
          Filter by status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>

            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="err">{error}</p>}

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Bill #</th>
              <th>Order #</th>
              {isAdmin && <th>Client</th>}
              <th>Service address</th>
              <th>Version</th>
              <th className="num">Amount due</th>
              <th>Issued date</th>
              <th>Paid date</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {!rows && !error && (
              <tr>
                <td colSpan={columnCount}>
                  Loading bills...
                </td>
              </tr>
            )}

            {rows?.length === 0 && (
              <tr>
                <td colSpan={columnCount}>
                  No bills found.
                </td>
              </tr>
            )}

            {rows?.map((bill) => (
              <tr key={bill.bill_id}>
                <td>{bill.bill_id}</td>

                <td>
                  <Link to={`/orders/${bill.order_id}`}>
                    #{bill.order_id}
                  </Link>
                </td>

                {isAdmin && (
                  <td>
                    {bill.first_name} {bill.last_name}
                  </td>
                )}

                <td>{bill.service_address}</td>

                <td>
                  {bill.version_no}
                  {bill.current_flag === 1 && ' (Current)'}
                </td>

                <td className="num">
                  {money(bill.amount_due)}
                </td>

                <td>{day(bill.issued_at)}</td>

                <td>
                  {bill.paid_at ? day(bill.paid_at) : '—'}
                </td>

                <td>
                  <StatusBadge status={bill.status} />
                </td>

                <td>
                  <Link to={`/bills/${bill.bill_id}`}>
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}