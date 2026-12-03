import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { INSTALL_PATTERNS, ROOM_TYPES, labelOf, money } from '../constants.js';
import PhotoPicker from '../components/PhotoPicker.jsx';

const newRoom = (productId = '') => ({
  room_type: 'living_room', room_label: '', mode: 'dims', length_ft: '', width_ft: '', sqft: '',
  product_id: productId, current_floor: '', removal_required: false, install_pattern: '', description: '',
});

// Area shown live under each room. Same rule as the server: length x width to 2 decimals,
// or the typed total. The server recomputes it, so this is display only.
const roomSqft = (r) => {
  if (r.mode === 'dims') {
    const a = Number(r.length_ft) * Number(r.width_ft);
    return a > 0 ? Math.round(a * 100) / 100 : 0;
  }
  return Number(r.sqft) > 0 ? Number(r.sqft) : 0;
};

export default function NewRequest() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ service_address: '', pref_start_date: '', pref_end_date: '', budget: '', notes: '' });
  const [rooms, setRooms] = useState([newRoom()]);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/products').then((d) => setProducts(d.products)).catch((e) => setError(e.message));
    // Most people want the work done at home, so start from their profile address.
    api.get('/auth/profile').then((d) => setForm((f) => ({ ...f, service_address: f.service_address || d.profile.address })))
      .catch(() => {});
  }, []);

  const setF = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setRoom = (i, patch) => setRooms(rooms.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const total = useMemo(() => rooms.reduce((s, r) => s + roomSqft(r), 0), [rooms]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    for (const [i, r] of rooms.entries()) {
      if (!r.product_id) return setError(`Room ${i + 1}: choose a flooring product`);
      if (roomSqft(r) <= 0) return setError(`Room ${i + 1}: enter its size`);
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        rooms: rooms.map(({ mode, ...r }) => (mode === 'dims'
          ? { ...r, sqft: '' }
          : { ...r, length_ft: '', width_ft: '' })),
      };
      const { request_id } = await api.post('/requests', payload);
      // The request exists now. If the photos fail, don't lose it: send the client to the detail page,
      // where they can retry the upload.
      let notice = 'Request submitted. Anna will review it and send a quote.';
      if (files.length) {
        const fd = new FormData();
        files.forEach((f) => fd.append('photos', f));
        try { await api.post(`/requests/${request_id}/photos`, fd); }
        catch (err) { notice = `Request submitted, but the photos were not uploaded (${err.message}). You can add them below.`; }
      }
      navigate(`/requests/${request_id}`, { state: { notice } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>New flooring request</h1>
      <form className="form" onSubmit={submit}>
        <div className="card form">
          <h3>Project</h3>
          <label>Service address
            <input value={form.service_address} onChange={setF('service_address')} required maxLength={200} />
          </label>
          <div className="row">
            <label>Preferred start date
              <input type="date" value={form.pref_start_date} onChange={setF('pref_start_date')} required />
            </label>
            <label>Preferred end date (optional)
              <input type="date" value={form.pref_end_date} min={form.pref_start_date} onChange={setF('pref_end_date')} />
            </label>
            <label>Budget ($)
              <input type="number" min="0" step="0.01" value={form.budget} onChange={setF('budget')} required />
            </label>
          </div>
          <label>Notes (optional)
            <textarea rows="2" value={form.notes} onChange={setF('notes')} placeholder="Pets, access instructions, anything Anna should know" />
          </label>
        </div>

        <h3 className="section-title">Rooms</h3>
        {rooms.map((r, i) => (
          <div className="room-card form" key={i}>
            <div className="row between">
              <strong>Room {i + 1}</strong>
              {rooms.length > 1 && (
                <button type="button" className="secondary" onClick={() => setRooms(rooms.filter((_, j) => j !== i))}>Remove</button>
              )}
            </div>
            <div className="row">
              <label>Type
                <select value={r.room_type} onChange={(e) => setRoom(i, { room_type: e.target.value })}>
                  {ROOM_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>Name (optional)
                <input value={r.room_label} onChange={(e) => setRoom(i, { room_label: e.target.value })} placeholder="e.g. Guest bedroom" maxLength={60} />
              </label>
              <label>Desired flooring
                <select value={r.product_id} onChange={(e) => setRoom(i, { product_id: e.target.value })} required>
                  <option value="">Choose…</option>
                  {products.map((p) => (
                    <option key={p.product_id} value={p.product_id}>{p.name} ({money(p.unit_price)} {labelOf([['sq_ft', '/sq ft'], ['box', '/box'], ['piece', '/piece']], p.pricing_unit)})</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row">
              <label>Size entered as
                <select value={r.mode} onChange={(e) => setRoom(i, { mode: e.target.value })}>
                  <option value="dims">Length × width</option>
                  <option value="sqft">Total square feet</option>
                </select>
              </label>
              {r.mode === 'dims' ? (
                <>
                  <label>Length (ft)
                    <input className="small-input" type="number" min="0.01" step="0.01" value={r.length_ft} onChange={(e) => setRoom(i, { length_ft: e.target.value })} />
                  </label>
                  <label>Width (ft)
                    <input className="small-input" type="number" min="0.01" step="0.01" value={r.width_ft} onChange={(e) => setRoom(i, { width_ft: e.target.value })} />
                  </label>
                </>
              ) : (
                <label>Square feet
                  <input className="small-input" type="number" min="0.01" step="0.01" value={r.sqft} onChange={(e) => setRoom(i, { sqft: e.target.value })} />
                </label>
              )}
              <div><strong>{roomSqft(r).toLocaleString()} sq ft</strong></div>
            </div>
            <div className="row">
              <label>Current floor (optional)
                <input value={r.current_floor} onChange={(e) => setRoom(i, { current_floor: e.target.value })} placeholder="e.g. Carpet" maxLength={50} />
              </label>
              <label>Install pattern (optional)
                <select value={r.install_pattern} onChange={(e) => setRoom(i, { install_pattern: e.target.value })}>
                  <option value="">No preference</option>
                  {INSTALL_PATTERNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="row" style={{ flex: 'none', alignItems: 'center', flexDirection: 'row' }}>
                <input type="checkbox" checked={r.removal_required} onChange={(e) => setRoom(i, { removal_required: e.target.checked })} />
                Old floor must be removed
              </label>
            </div>
            <label>Anything special about this room? (optional)
              <textarea rows="2" value={r.description} onChange={(e) => setRoom(i, { description: e.target.value })} />
            </label>
          </div>
        ))}
        <div className="row between">
          <button type="button" className="secondary" disabled={rooms.length >= 20} onClick={() => setRooms([...rooms, newRoom()])}>+ Add another room</button>
          <strong>Total area: {total.toLocaleString()} sq ft</strong>
        </div>

        <h3 className="section-title">Photos (optional)</h3>
        <PhotoPicker files={files} onChange={setFiles} max={5} />

        {error && <p className="err">{error}</p>}
        <div><button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button></div>
      </form>
    </div>
  );
}
