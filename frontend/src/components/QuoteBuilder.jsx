import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { EXTRA_ITEM_TYPES, ROOM_TYPES, labelOf, money } from '../constants.js';
import { LABOR_TYPES, lineAmountCents, pricePerSqft, withWaste } from '../pricing.js';

const WASTE_PRESETS = ['5', '10', '15'];
const blankLine = (qty = '') => ({ item_type: 'labor', description: '', quantity: qty, unit_price: '' });

// Anna's quote form. She picks waste %, a product per room and any extra lines; the table below
// recalculates as she types. Only the inputs are sent: the server prices everything again and stores
// its own numbers, so this preview can never put a wrong total in the database.
export default function QuoteBuilder({ request, rooms, previous, onSaved, onCancel }) {
  const [products, setProducts] = useState([]);
  const [waste, setWaste] = useState(previous ? String(previous.waste_pct) : '10');
  const [start, setStart] = useState(previous?.proposed_start || String(request.pref_start_date).slice(0, 10));
  const [end, setEnd] = useState(previous?.proposed_end || (request.pref_end_date ? String(request.pref_end_date).slice(0, 10) : ''));
  const [note, setNote] = useState('');
  // Start from the product each room asked for, or the one used in the previous version.
  const [roomProduct, setRoomProduct] = useState(() => Object.fromEntries(rooms.map((r) => [
    r.room_id,
    previous?.items.find((i) => i.room_id === r.room_id && i.item_type === 'material')?.product_id ?? r.product_id,
  ])));
  // A revised quote starts from the previous lines, so a small change doesn't mean retyping everything.
  const [extras, setExtras] = useState(() => previous
    ? previous.items.filter((i) => i.item_type !== 'material').map((i) => ({
      item_type: i.item_type, description: i.description, quantity: i.quantity, unit_price: Math.abs(i.unit_price),
    }))
    : [{ ...blankLine(rooms.reduce((s, r) => s + r.sqft, 0)), description: 'Installation labor' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/products').then((d) => setProducts(d.products)).catch((e) => setError(e.message)); }, []);

  const w = Number(waste);
  const preview = useMemo(() => {
    const byId = new Map(products.map((p) => [p.product_id, p]));
    const lines = rooms.map((r) => {
      const p = byId.get(Number(roomProduct[r.room_id]));
      if (!p || !(w >= 0)) return { room: r, cents: 0 };
      const quantity = withWaste(r.sqft, w);
      const price = pricePerSqft(p);
      return { room: r, product: p, quantity, price, cents: lineAmountCents(quantity, price) };
    });
    const ex = extras.map((x) => {
      const price = x.item_type === 'discount' ? -Math.abs(Number(x.unit_price) || 0) : Number(x.unit_price) || 0;
      return { ...x, cents: lineAmountCents(Number(x.quantity) || 0, price) };
    });
    const material = lines.reduce((s, l) => s + l.cents, 0);
    const labor = ex.filter((x) => LABOR_TYPES.includes(x.item_type)).reduce((s, x) => s + x.cents, 0);
    const other = ex.filter((x) => !LABOR_TYPES.includes(x.item_type)).reduce((s, x) => s + x.cents, 0);
    return { lines, ex, material, labor, other, total: material + labor + other };
  }, [products, rooms, roomProduct, extras, w]);

  const setExtra = (i, patch) => setExtras(extras.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const cents = (c) => money(c / 100);
  const preset = WASTE_PRESETS.includes(waste) ? waste : 'custom';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post(`/quotes/request/${request.request_id}`, {
        waste_pct: waste, proposed_start: start, proposed_end: end || null, note,
        rooms: rooms.map((r) => ({ room_id: r.room_id, product_id: Number(roomProduct[r.room_id]) })),
        extras: extras.filter((x) => x.description.trim() || x.unit_price !== ''),
      });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{previous ? `New quote (version ${previous.version_no + 1})` : 'Create quote'}</h3>
      <p className="muted">Client budget: {money(request.budget)}. The previous quote, if any, is marked superseded when you send this one.</p>

      <div className="row">
        <label>Waste allowance
          <select value={preset} onChange={(e) => setWaste(e.target.value === 'custom' ? '12' : e.target.value)}>
            {WASTE_PRESETS.map((p) => <option key={p} value={p}>{p}%</option>)}
            <option value="custom">Custom…</option>
          </select>
        </label>
        {preset === 'custom' && (
          <label>Custom waste %
            <input className="small-input" type="number" min="0" max="100" step="0.5" value={waste} onChange={(e) => setWaste(e.target.value)} />
          </label>
        )}
        <label>Proposed start
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label>Proposed end (optional)
          <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>

      <h4>Materials (one line per room)</h4>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Room</th><th className="num">Sq ft</th><th>Product</th><th className="num">Order qty</th><th className="num">Price / sq ft</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {preview.lines.map((l) => (
              <tr key={l.room.room_id}>
                <td>{l.room.room_label || labelOf(ROOM_TYPES, l.room.room_type)}</td>
                <td className="num">{l.room.sqft}</td>
                <td>
                  <select value={roomProduct[l.room.room_id]} onChange={(e) => setRoomProduct({ ...roomProduct, [l.room.room_id]: e.target.value })}>
                    {products.map((p) => <option key={p.product_id} value={p.product_id}>{p.name}</option>)}
                  </select>
                </td>
                <td className="num">{l.quantity ?? '—'}</td>
                <td className="num">{l.price !== undefined ? money(l.price) : '—'}</td>
                <td className="num">{cents(l.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4>Labor, removal and other lines</h4>
      {extras.map((x, i) => (
        <div className="row" key={i}>
          <label>Type
            <select value={x.item_type} onChange={(e) => setExtra(i, { item_type: e.target.value })}>
              {EXTRA_ITEM_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="wide-input">Description
            <input value={x.description} onChange={(e) => setExtra(i, { description: e.target.value })} maxLength={200} />
          </label>
          <label>Qty
            <input className="small-input" type="number" min="0.01" step="0.01" value={x.quantity} onChange={(e) => setExtra(i, { quantity: e.target.value })} />
          </label>
          <label>{x.item_type === 'discount' ? 'Discount ($ each)' : 'Unit price ($)'}
            <input className="small-input" type="number" min="0" step="0.01" value={x.unit_price} onChange={(e) => setExtra(i, { unit_price: e.target.value })} />
          </label>
          <div className="num" style={{ minWidth: '6rem' }}>{cents(preview.ex[i]?.cents ?? 0)}</div>
          <button type="button" className="secondary" onClick={() => setExtras(extras.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div><button type="button" className="secondary" onClick={() => setExtras([...extras, blankLine(1)])}>+ Add line</button></div>

      <table>
        <tbody>
          <tr><td className="right">Material</td><td className="num">{cents(preview.material)}</td></tr>
          <tr><td className="right">Labor</td><td className="num">{cents(preview.labor)}</td></tr>
          <tr><td className="right">Other charges and discounts</td><td className="num">{cents(preview.other)}</td></tr>
          <tr className="total"><td className="right">Total</td><td className="num">{cents(preview.total)}</td></tr>
        </tbody>
      </table>

      <label>Message to the client (optional)
        <textarea rows="2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Explain what changed, or what is included" />
      </label>
      {error && <p className="err">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy || preview.total < 0}>{busy ? 'Sending…' : 'Send quote'}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
