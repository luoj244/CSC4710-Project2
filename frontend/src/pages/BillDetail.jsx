import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { day, money } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';

const ITEM_TYPES = [
  'material',
  'removal',
  'labor',
  'underlayment',
  'trim_baseboard',
  'stairs',
  'delivery',
  'subfloor_repair',
  'upgrade',
  'other',
  'discount',
  'credit'
];

function formatType(value) {
  return String(value).replaceAll('_', ' ');
}

export default function BillDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';
  const isClient = user?.role === 'client';

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [panel, setPanel] = useState('');
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState([]);

  async function load() {
    const result = await api.get(`/bills/${id}`);
    setData(result);
  }

  useEffect(() => {
    setData(null);
    setError('');
    setNotice('');
    setPanel('');
    setMessage('');
    setNote('');
    setItems([]);

    load().catch((err) => setError(err.message));
  }, [id]);

  async function run(action, successMessage) {
    setBusy(true);
    setError('');
    setNotice('');

    try {
      await action();

      setNotice(successMessage);
      setPanel('');
      setMessage('');

      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openPanel(name) {
    setPanel(name);
    setMessage('');
    setError('');
    setNotice('');
  }

  function submitDispute(e) {
    e.preventDefault();

    run(
      () => api.post(`/bills/${id}/dispute`, {
        message
      }),
      'Dispute submitted successfully.'
    );
  }

  function submitResponse(e) {
    e.preventDefault();

    run(
      () => api.post(`/bills/${id}/respond`, {
        message
      }),
      'Response submitted successfully.'
    );
  }

  function startRevision() {
    setItems(
      data.items.map((item) => ({
        item_type: item.item_type,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price
      }))
    );

    setNote(data.bill.note || '');
    openPanel('revise');
  }

  function updateItem(index, field, value) {
    setItems((previous) =>
      previous.map((item, i) =>
        i === index
          ? { ...item, [field]: value }
          : item
      )
    );
  }

  function addItem() {
    setItems((previous) => [
      ...previous,
      {
        item_type: 'other',
        description: '',
        quantity: 1,
        unit_price: 0
      }
    ]);
  }

  function removeItem(index) {
    setItems((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  async function submitRevision(e) {
    e.preventDefault();

    setBusy(true);
    setError('');
    setNotice('');

    try {
      const result = await api.post(
        `/bills/${id}/revise`,
        {
          message,
          note,
          items
        }
      );

      navigate(`/bills/${result.bill_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function payBill() {
    const confirmed = window.confirm(
      `Pay ${money(data.bill.amount_due)} using your registered card?`
    );

    if (!confirmed) return;

    run(
      () => api.post(`/bills/${id}/pay`, {}),
      'Payment completed successfully.'
    );
  }

  if (!data) {
    return (
      <>
        <Link to="/bills">← Back to bills</Link>

        {error
          ? <p className="err">{error}</p>
          : <p>Loading bill...</p>}
      </>
    );
  }

  const {
    bill,
    messages,
    payment,
    history
  } = data;

  const isCurrent = bill.current_flag === 1;

  const canPay =
    isClient &&
    isCurrent &&
    ['unpaid', 'disputed'].includes(bill.status);

  const canDispute = canPay;

  const canRespond =
    isAdmin &&
    isCurrent &&
    bill.status === 'disputed';

  const revisedTotal = items.reduce(
    (sum, item) =>
      sum + Number(
        (
          Number(item.quantity) *
          Number(item.unit_price)
        ).toFixed(2)
      ),
    0
  );

  return (
    <>
      <Link to="/bills">← Back to bills</Link>

      <div className="row between">
        <h1>Bill #{bill.bill_id}</h1>
        <StatusBadge status={bill.status} />
      </div>

      {error && <p className="err">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <section className="card">
        <h2>Bill information</h2>

        <p>
          <strong>Order: </strong>
          <Link to={`/orders/${bill.order_id}`}>
            #{bill.order_id}
          </Link>
        </p>

        <p>
          <strong>Client: </strong>
          {bill.first_name} {bill.last_name}
        </p>

        <p>
          <strong>Service address: </strong>
          {bill.service_address}
        </p>

        <p>
          <strong>Version: </strong>
          {bill.version_no}
          {isCurrent ? ' (Current)' : ' (Historical)'}
        </p>

        <p>
          <strong>Issued date: </strong>
          {day(bill.issued_at)}
        </p>

        <p>
          <strong>Original agreed price: </strong>
          {money(bill.agreed_price)}
        </p>

        <p>
          <strong>Bill amount: </strong>
          {money(bill.amount_due)}
        </p>

        <p>
          <strong>Remaining balance: </strong>
          {bill.status === 'superseded'
            ? 'Not payable'
            : money(
                bill.status === 'paid'
                  ? 0
                  : bill.amount_due
              )}
        </p>

        {bill.note && (
          <p>
            <strong>Note: </strong>
            {bill.note}
          </p>
        )}

        {!isCurrent && (
          <p>
            This bill has been superseded by a newer
            version and cannot be paid.
          </p>
        )}
      </section>

      <section className="card">
        <h2>Itemized charges</h2>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Description</th>
                <th className="num">Quantity</th>
                <th className="num">Unit price</th>
                <th className="num">Amount</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map((item) => (
                <tr key={item.item_id}>
                  <td>{formatType(item.item_type)}</td>
                  <td>{item.description}</td>
                  <td className="num">
                    {item.quantity}
                  </td>
                  <td className="num">
                    {money(item.unit_price)}
                  </td>
                  <td className="num">
                    {money(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot>
              <tr>
                <th colSpan={4}>Bill total</th>
                <th className="num">
                  {money(bill.amount_due)}
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Dispute and response history</h2>

        {messages.length === 0 ? (
          <p>No messages yet.</p>
        ) : (
          <ul className="timeline">
            {messages.map((msg) => (
              <li
                key={msg.msg_id}
                className={
                  msg.sender_role === 'anna'
                    ? 'from-anna'
                    : 'from-client'
                }
              >
                <strong>
                  {msg.sender_role === 'anna'
                    ? 'Anna'
                    : `${bill.first_name} ${bill.last_name}`}
                  {' — '}
                  {formatType(msg.msg_type)}
                </strong>

                <p>{msg.message}</p>
                <small>{msg.created_at}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(canPay || canRespond) && (
        <section className="card">
          <h2>Manage bill</h2>

          {!panel && (
            <div className="row">
              {canPay && (
                <button
                  onClick={payBill}
                  disabled={busy}
                >
                  Pay {money(bill.amount_due)}
                </button>
              )}

              {canDispute && (
                <button
                  className="secondary"
                  onClick={() => openPanel('dispute')}
                  disabled={busy}
                >
                  {bill.status === 'disputed'
                    ? 'Add dispute message'
                    : 'Dispute bill'}
                </button>
              )}

              {canRespond && (
                <>
                  <button
                    onClick={() => openPanel('respond')}
                    disabled={busy}
                  >
                    Respond to dispute
                  </button>

                  <button
                    className="secondary"
                    onClick={startRevision}
                    disabled={busy}
                  >
                    Revise bill
                  </button>
                </>
              )}
            </div>
          )}

          {(panel === 'dispute' ||
            panel === 'respond') && (
            <form
              className="form"
              onSubmit={
                panel === 'dispute'
                  ? submitDispute
                  : submitResponse
              }
            >
              <h3>
                {panel === 'dispute'
                  ? 'Submit dispute'
                  : 'Respond to dispute'}
              </h3>

              <label>
                Message

                <textarea
                  value={message}
                  onChange={(e) =>
                    setMessage(e.target.value)
                  }
                  rows={4}
                  maxLength={5000}
                  required
                />
              </label>

              <div className="row">
                <button type="submit" disabled={busy}>
                  {busy ? 'Submitting...' : 'Submit'}
                </button>

                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setPanel('')}
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {panel === 'revise' && (
            <form
              className="form"
              onSubmit={submitRevision}
            >
              <h3>Revise bill</h3>

              <p>
                A revision creates a new bill version.
                The original bill will be preserved.
              </p>

              <label>
                Revision explanation

                <textarea
                  value={message}
                  onChange={(e) =>
                    setMessage(e.target.value)
                  }
                  rows={3}
                  maxLength={5000}
                  required
                />
              </label>

              <label>
                Bill note

                <textarea
                  value={note}
                  onChange={(e) =>
                    setNote(e.target.value)
                  }
                  rows={3}
                  maxLength={5000}
                />
              </label>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Description</th>
                      <th>Quantity</th>
                      <th>Unit price</th>
                      <th>Amount</th>
                      <th></th>
                    </tr>
                  </thead>

                  <tbody>
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td>
                          <select
                            value={item.item_type}
                            onChange={(e) =>
                              updateItem(
                                index,
                                'item_type',
                                e.target.value
                              )
                            }
                          >
                            {ITEM_TYPES.map((type) => (
                              <option
                                key={type}
                                value={type}
                              >
                                {formatType(type)}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td>
                          <input
                            className="wide-input"
                            value={item.description}
                            onChange={(e) =>
                              updateItem(
                                index,
                                'description',
                                e.target.value
                              )
                            }
                            maxLength={200}
                            required
                          />
                        </td>

                        <td>
                          <input
                            className="small-input"
                            type="number"
                            min="0.01"
                            max="99999999.99"
                            step="0.01"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(
                                index,
                                'quantity',
                                e.target.value
                              )
                            }
                            required
                          />
                        </td>

                        <td>
                          <input
                            className="small-input"
                            type="number"
                            step="0.01"
                            min={
                              ['discount', 'credit']
                                .includes(item.item_type)
                                ? -99999999.99
                                : 0
                            }
                            max={
                              ['discount', 'credit']
                                .includes(item.item_type)
                                ? 0
                                : 99999999.99
                            }
                            value={item.unit_price}
                            onChange={(e) =>
                              updateItem(
                                index,
                                'unit_price',
                                e.target.value
                              )
                            }
                            required
                          />
                        </td>

                        <td className="num">
                          {money(
                            Number(item.quantity) *
                            Number(item.unit_price)
                          )}
                        </td>

                        <td>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() =>
                              removeItem(index)
                            }
                            disabled={busy}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="row">
                <button
                  type="button"
                  className="secondary"
                  onClick={addItem}
                  disabled={busy}
                >
                  Add item
                </button>
              </div>

              <p>
                <strong>Original bill: </strong>
                {money(bill.amount_due)}
              </p>

              <p>
                <strong>Revised total: </strong>
                {money(revisedTotal)}
              </p>

              <div className="row">
                <button
                  type="submit"
                  disabled={
                    busy ||
                    items.length === 0 ||
                    revisedTotal <= 0
                  }
                >
                  {busy
                    ? 'Saving...'
                    : 'Create revised bill'}
                </button>

                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setPanel('')}
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {payment && (
        <section className="card">
          <h2>Payment receipt</h2>

          <p>
            <strong>Payment ID: </strong>
            {payment.payment_id}
          </p>

          <p>
            <strong>Amount paid: </strong>
            {money(payment.amount)}
          </p>

          <p>
            <strong>Payment card: </strong>
            **** {payment.card_last4}
          </p>

          <p>
            <strong>Paid at: </strong>
            {payment.paid_at}
          </p>

          <StatusBadge status="paid" />
        </section>
      )}

      <section className="card">
        <h2>Bill version history</h2>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Version</th>
                <th className="num">Amount</th>
                <th>Issued date</th>
                <th>Paid date</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {history.map((version) => (
                <tr key={version.bill_id}>
                  <td>{version.bill_id}</td>

                  <td>
                    {version.version_no}
                    {version.current_flag === 1 &&
                      ' (Current)'}
                  </td>

                  <td className="num">
                    {money(version.amount_due)}
                  </td>

                  <td>{day(version.issued_at)}</td>

                  <td>
                    {version.paid_at
                      ? day(version.paid_at)
                      : '—'}
                  </td>

                  <td>
                    <StatusBadge
                      status={version.status}
                    />
                  </td>

                  <td>
                    {version.bill_id === bill.bill_id
                      ? 'Viewing'
                      : (
                        <Link
                          to={`/bills/${version.bill_id}`}
                        >
                          Open
                        </Link>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}