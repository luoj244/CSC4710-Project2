import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { day, money } from '../constants.js';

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

export default function BillCreate() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    setOrder(null);
    setItems([]);
    setNote('');
    setError('');

    api.get(`/bills/preview/${id}`)
      .then((data) => {
        if (!active) return;

        setOrder(data.order);

        setItems(
          data.items.map((item) => ({
            item_type: item.item_type,
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price
          }))
        );
      })
      .catch((err) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [id]);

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

  function lineAmount(item) {
    const quantity = Math.round(
      Number(item.quantity) * 100
    );

    const price = Math.round(
      Number(item.unit_price) * 100
    );

    const product = quantity * price;

    return (
      Math.sign(product) *
      Math.round(Math.abs(product) / 100)
    ) / 100;
  }

  const total = items.reduce(
    (sum, item) => sum + lineAmount(item),
    0
  );

  async function submitBill(e) {
    e.preventDefault();

    if (busy) return;

    if (items.length === 0 || total <= 0) {
      setError('Bill total must be greater than zero.');
      return;
    }

    const confirmed = window.confirm(
      `Generate a bill for ${money(total)}?`
    );

    if (!confirmed) return;

    setBusy(true);
    setError('');

    try {
      const result = await api.post('/bills', {
        order_id: Number(id),
        note,
        items
      });

      navigate(`/bills/${result.bill_id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <>
        <Link to={`/orders/${id}`}>
          ← Back to order
        </Link>

        {error
          ? <p className="err">{error}</p>
          : <p>Loading bill preview...</p>}
      </>
    );
  }

  const difference = total - Number(order.agreed_price);

  return (
    <>
      <Link to={`/orders/${id}`}>
        ← Back to order
      </Link>

      <h1>Generate bill for Order #{order.order_id}</h1>

      {error && <p className="err">{error}</p>}

      <section className="card">
        <h2>Order information</h2>

        <p>
          <strong>Order: </strong>
          #{order.order_id}
        </p>

        <p>
          <strong>Service address: </strong>
          {order.service_address}
        </p>

        <p>
          <strong>Original agreed price: </strong>
          {money(order.agreed_price)}
        </p>

        <p>
          <strong>Completion date: </strong>
          {day(order.completion_date)}
        </p>

        <p>
          <strong>Completion notes: </strong>
          {order.completion_notes || 'None'}
        </p>
      </section>

      <section className="card">
        <h2>Bill preparation</h2>

        <p>
          The charges below are automatically populated
          using actual material quantities and charges
          from the accepted quote.
        </p>

        <p>
          Review the charges before generating the bill.
          You may add, edit, or remove items as needed.
        </p>

        <form className="form" onSubmit={submitBill}>
          <fieldset disabled={busy}>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Unit price</th>
                    <th className="num">Amount</th>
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
                            <option key={type} value={type}>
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
                        {money(lineAmount(item))}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => removeItem(index)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr>
                    <th colSpan={4}>Bill total</th>
                    <th className="num">
                      {money(total)}
                    </th>
                    <th></th>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="row">
              <button
                type="button"
                className="secondary"
                onClick={addItem}
              >
                Add item
              </button>
            </div>

            <label>
              Bill note

              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="Explain any additional charges or adjustments..."
              />
            </label>
          </fieldset>

          <section className="card">
            <h3>Bill summary</h3>

            <p>
              <strong>Original agreed price: </strong>
              {money(order.agreed_price)}
            </p>

            <p>
              <strong>Final bill total: </strong>
              {money(total)}
            </p>

            <p>
              <strong>Difference from agreed price: </strong>
              {money(difference)}
            </p>

            <p>
              <strong>Version: </strong>
              1
            </p>

            <p>
              <strong>Initial status: </strong>
              Unpaid
            </p>
          </section>

          <div className="row">
            <button
              type="submit"
              disabled={
                busy ||
                items.length === 0 ||
                total <= 0
              }
            >
              {busy ? 'Generating...' : 'Generate bill'}
            </button>

            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => navigate(`/orders/${id}`)}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    </>
  );
}