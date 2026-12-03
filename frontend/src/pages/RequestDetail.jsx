import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { INSTALL_PATTERNS, ROOM_TYPES, day, labelOf, money, when } from '../constants.js';
import StatusBadge from '../components/StatusBadge.jsx';
import PhotoPicker from '../components/PhotoPicker.jsx';
import Negotiation from '../components/Negotiation.jsx';

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [version, setVersion] = useState(0); // bumping this makes <Negotiation> reload
  const [panel, setPanel] = useState(null); // 'cancel' | 'reject' | null
  const [text, setText] = useState('');
  const [newFiles, setNewFiles] = useState([]);

  const load = () => api.get(`/requests/${id}`).then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]);
  const refresh = () => { load(); setVersion((v) => v + 1); };

  const run = async (fn, okMessage) => {
    setError('');
    try {
      await fn();
      if (okMessage) setNotice(okMessage);
      setPanel(null);
      setText('');
      refresh();
    } catch (e) { setError(e.message); }
  };

  if (!data) return error ? <p className="err">{error}</p> : <p>Loading…</p>;
  const { request: r, rooms, photos } = data;
  // Photos and cancellation only make sense while the request is undecided; the server enforces the same rule.
  const open = r.status === 'submitted' || r.status === 'quoted';
  const isOwner = !isAdmin && r.client_id === user.id;

  return (
    <div>
      <p><Link to="/requests">← Requests</Link></p>
      <div className="row between">
        <h1>Request #{r.request_id} <StatusBadge status={r.status} /></h1>
        {isOwner && open && !panel && <button className="secondary" onClick={() => setPanel('cancel')}>Cancel request</button>}
        {isAdmin && open && !panel && <button className="secondary" onClick={() => setPanel('reject')}>Reject request</button>}
      </div>

      {notice && <p className="notice">{notice}</p>}
      {error && <p className="err">{error}</p>}

      {panel === 'cancel' && (
        <div className="card form">
          <h3>Cancel this request?</h3>
          <label>Reason (optional)<textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <div className="row">
            <button onClick={() => run(() => api.post(`/requests/${id}/cancel`, { message: text }), 'Request canceled.')}>Yes, cancel it</button>
            <button className="secondary" onClick={() => setPanel(null)}>Keep it</button>
          </div>
        </div>
      )}
      {panel === 'reject' && (
        <div className="card form">
          <h3>Reject this request</h3>
          <label>Explanation for the client (required)
            <textarea rows="3" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="row">
            <button disabled={!text.trim()} onClick={() => run(() => api.post(`/requests/${id}/reject`, { reason: text }), 'Request rejected.')}>Reject request</button>
            <button className="secondary" onClick={() => setPanel(null)}>Back</button>
          </div>
        </div>
      )}
      {r.status === 'rejected' && <p className="banner-err"><strong>Rejected:</strong> {r.reject_reason}</p>}

      <div className="card">
        <dl className="grid2">
          {isAdmin && <div><dt>Client</dt><dd>{r.client_name} · {r.email} · {r.phone}</dd></div>}
          <div><dt>Service address</dt><dd>{r.service_address}</dd></div>
          <div><dt>Preferred dates</dt><dd>{day(r.pref_start_date)}{r.pref_end_date ? ` to ${day(r.pref_end_date)}` : ''}</dd></div>
          <div><dt>Budget</dt><dd>{money(r.budget)}</dd></div>
          <div><dt>Total area</dt><dd>{r.total_sqft.toLocaleString()} sq ft in {rooms.length} room{rooms.length === 1 ? '' : 's'}</dd></div>
          <div><dt>Submitted</dt><dd>{when(r.created_at)}</dd></div>
          {r.notes && <div><dt>Notes</dt><dd>{r.notes}</dd></div>}
        </dl>
      </div>

      <h3 className="section-title">Rooms</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th>Room</th><th>Size</th><th className="num">Sq ft</th><th>Flooring</th><th>Current floor</th><th>Removal</th><th>Pattern</th><th>Details</th></tr>
          </thead>
          <tbody>
            {rooms.map((m) => (
              <tr key={m.room_id}>
                <td>{m.room_label || labelOf(ROOM_TYPES, m.room_type)}<br /><span className="muted">{labelOf(ROOM_TYPES, m.room_type)}</span></td>
                <td>{m.length_ft ? `${m.length_ft} × ${m.width_ft} ft` : '—'}</td>
                <td className="num">{m.sqft.toLocaleString()}</td>
                <td>{m.product_name}</td>
                <td>{m.current_floor || '—'}</td>
                <td>{m.removal_required ? 'Yes' : 'No'}</td>
                <td>{m.install_pattern ? labelOf(INSTALL_PATTERNS, m.install_pattern) : '—'}</td>
                <td>{m.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="section-title">Photos</h3>
      {!photos.length && <p className="muted">No photos attached.</p>}
      <div className="photos">
        {photos.map((p) => (
          <div className="photo" key={p.photo_id}>
            <a href={p.file_path} target="_blank" rel="noreferrer"><img src={p.file_path} alt="Room" /></a>
            {isOwner && open && (
              <button type="button" className="secondary" aria-label="Delete photo"
                onClick={() => run(() => api.del(`/requests/${id}/photos/${p.photo_id}`))}>×</button>
            )}
          </div>
        ))}
      </div>
      {isOwner && open && photos.length < 5 && (
        <div className="card stack">
          <strong>Add photos</strong>
          <PhotoPicker files={newFiles} onChange={setNewFiles} max={5} alreadyHave={photos.length} />
          {newFiles.length > 0 && (
            <div>
              <button onClick={() => run(async () => {
                const fd = new FormData();
                newFiles.forEach((f) => fd.append('photos', f));
                await api.post(`/requests/${id}/photos`, fd);
                setNewFiles([]);
              }, 'Photos uploaded.')}>Upload {newFiles.length} photo{newFiles.length === 1 ? '' : 's'}</button>
            </div>
          )}
        </div>
      )}

      <Negotiation request={r} rooms={rooms} isAdmin={isAdmin} version={version} onChange={refresh} setNotice={setNotice} />
    </div>
  );
}
