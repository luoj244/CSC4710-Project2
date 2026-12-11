import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { day, money, ROOM_TYPES, labelOf } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [panel, setPanel] = useState(null);
  const [busy, setBusy] = useState(false);

  const [installDate, setInstallDate] = useState('');
  const [completionDate, setCompletionDate] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [quantities, setQuantities] = useState({});

  const load = async () => {
    const result = await api.get(`/orders/${id}`);
    setData(result);

    setInstallDate(
      day(result.order.actual_install_date) ||
      day(result.order.scheduled_start)
    );

    setCompletionDate(
      day(result.order.completion_date) ||
      day(result.order.scheduled_end)
    );

    setCompletionNotes(
      result.order.completion_notes || ''
    );

    setQuantities(
      Object.fromEntries(
        result.materials.map((m) => [
          m.product_id,
          m.actual_qty ?? m.estimated_qty
        ])
      )
    );
  };

  useEffect(() => {
    setData(null);
    setError('');
    setNotice('');
    setPanel(null);

    load().catch((e) => setError(e.message));
  }, [id]);

  const run = async (fn, message) => {
    setBusy(true);
    setError('');
    setNotice('');

    try {
      await fn();
      setNotice(message);
      setPanel(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const startOrder = (e) => {
    e.preventDefault();

    run(
      () => api.patch(`/orders/${id}/status`, {
        status: 'in_progress',
        actual_install_date: installDate
      }),
      'Installation started successfully.'
    );
  };

  const completeOrder = (e) => {
    e.preventDefault();

    run(
      () => api.post(`/orders/${id}/complete`, {
        completion_date: completionDate,
        completion_notes: completionNotes,
        materials: data.materials.map((m) => ({
          product_id: m.product_id,
          actual_qty: quantities[m.product_id]
        }))
      }),
      'Order completed successfully.'
    );
  };

  const cancelOrder = () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) {
      return;
    }

    run(
      () => api.patch(`/orders/${id}/status`, {
        status: 'canceled'
      }),
      'Order canceled successfully.'
    );
  };

  if (!data) {
    return error
      ? <p className="err">{error}</p>
      : <p>Loading...</p>;
  }

  const { order, rooms, materials, bills } = data;

  return (
    <div>
      <p>
        <Link to="/orders">← Back to orders</Link>
      </p>

      <div className="row between">
        <h1>Order #{order.order_id}</h1>
        <StatusBadge status={order.status} />
      </div>

      {error && <p className="err">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="card">
        <h2>Order information</h2>

        <p>
          <strong>Service address:</strong>{' '}
          {order.service_address}
        </p>

        <p>
          <strong>Agreed price:</strong>{' '}
          {money(order.agreed_price)}
        </p>

        <p>
          <strong>Original request:</strong>{' '}
          <Link to={`/requests/${order.request_id}`}>
            Request #{order.request_id}
          </Link>
        </p>

        <p>
          <strong>Accepted quote:</strong>{' '}
          #{order.quote_id}
        </p>

        <p>
          <strong>Scheduled start:</strong>{' '}
          {day(order.scheduled_start) || '—'}
        </p>

        <p>
          <strong>Scheduled end:</strong>{' '}
          {day(order.scheduled_end) || '—'}
        </p>

        <p>
          <strong>Actual installation date:</strong>{' '}
          {day(order.actual_install_date) || '—'}
        </p>

        <p>
          <strong>Completion date:</strong>{' '}
          {day(order.completion_date) || '—'}
        </p>

        <p>
          <strong>Completion notes:</strong>{' '}
          {order.completion_notes || 'None'}
        </p>
      </section>

      <section className="card">
        <h2>Rooms</h2>

        <table>
          <thead>
            <tr>
              <th>Room</th>
              <th>Type</th>
              <th>Product</th>
              <th className="num">Area</th>
            </tr>
          </thead>

          <tbody>
            {rooms.map((r) => (
              <tr key={r.room_id}>
                <td>{r.room_label || '—'}</td>
                <td>{labelOf(ROOM_TYPES, r.room_type)}</td>
                <td>{r.product_name}</td>
                <td className="num">{r.sqft} sq ft</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Material usage</h2>

        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">Estimated quantity</th>
              <th className="num">Actual quantity</th>
              <th className="num">Price per sq ft</th>
              <th className="num">Actual material cost</th>
            </tr>
          </thead>

          <tbody>
            {materials.map((m) => (
              <tr key={m.product_id}>
                <td>{m.product_name}</td>

                <td className="num">
                  {m.estimated_qty} sq ft
                </td>

                <td className="num">
                  {m.actual_qty == null
                    ? '—'
                    : `${m.actual_qty} sq ft`}
                </td>

                <td className="num">
                  {money(m.price_per_sqft)}
                </td>

                <td className="num">
                  {m.actual_qty == null
                    ? '—'
                    : money(m.actual_qty * m.price_per_sqft)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isAdmin && (
        <section className="card">
          <h2>Manage order</h2>

          {order.status === 'scheduled' && (
            <button
              disabled={busy}
              onClick={() => setPanel('start')}
            >
              Start installation
            </button>
          )}

          {order.status === 'in_progress' && (
            <div className="row">
              <button
                disabled={busy}
                onClick={() => setPanel('complete')}
              >
                Complete order
              </button>

              <button
                className="secondary"
                disabled={busy}
                onClick={cancelOrder}
              >
                Cancel order
              </button>
            </div>
          )}

          {order.status === 'completed' && (
            <p>This order has been completed.</p>
          )}

          {order.status === 'canceled' && (
            <p>This order has been canceled.</p>
          )}

          {panel === 'start' && order.status === 'scheduled' && (
            <form className="form" onSubmit={startOrder}>
              <h3>Start installation</h3>

              <label>
                Actual installation date
                <input
                  type="date"
                  value={installDate}
                  onChange={(e) => setInstallDate(e.target.value)}
                  required
                />
              </label>

              <div className="row">
                <button type="submit" disabled={busy}>
                  Confirm start
                </button>

                <button
                  className="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setPanel(null)}
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {panel === 'complete' && order.status === 'in_progress' && (
            <form className="form" onSubmit={completeOrder}>
              <h3>Complete order</h3>

              <label>
                Completion date
                <input
                  type="date"
                  value={completionDate}
                  min={day(order.actual_install_date) || undefined}
                  onChange={(e) => setCompletionDate(e.target.value)}
                  required
                />
              </label>

              <label>
                Completion notes
                <textarea
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  maxLength={5000}
                />
              </label>

              <h3>Actual material quantities</h3>

              {materials.map((m) => (
                <label key={m.product_id}>
                  {m.product_name}
                  {' '}(Estimated: {m.estimated_qty} sq ft)

                  <input
                    type="number"
                    min="0"
                    max="99999999.99"
                    step="0.01"
                    value={quantities[m.product_id] ?? ''}
                    onChange={(e) =>
                      setQuantities((previous) => ({
                        ...previous,
                        [m.product_id]: e.target.value
                      }))
                    }
                    required
                  />
                </label>
              ))}

              <div className="row">
                <button type="submit" disabled={busy}>
                  Confirm completion
                </button>

                <button
                  className="secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setPanel(null)}
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="card">
        <div className="row between">
          <h2>Bills</h2>

          {isAdmin &&
            order.status === 'completed' &&
            bills.length === 0 && (
              <Link to={`/orders/${order.order_id}/bill/new`}>
                Generate bill
              </Link>
            )}
        </div>

        {!bills.length ? (
          <>
            <p>No bills have been generated for this order.</p>

            {isAdmin && order.status !== 'completed' && (
              <p>
                The order must be completed before a bill
                can be generated.
              </p>
            )}
          </>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Version</th>
                  <th className="num">Amount due</th>
                  <th>Issued</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {bills.map((b) => (
                  <tr key={b.bill_id}>
                    <td>{b.bill_id}</td>

                    <td>
                      {b.version_no}
                      {b.current_flag === 1 && ' (Current)'}
                    </td>

                    <td className="num">
                      {money(b.amount_due)}
                    </td>

                    <td>{day(b.issued_at)}</td>

                    <td>
                      <StatusBadge status={b.status} />
                    </td>

                    <td>
                      <Link to={`/bills/${b.bill_id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}