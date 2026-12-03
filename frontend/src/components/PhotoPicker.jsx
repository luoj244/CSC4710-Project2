import { useEffect, useMemo, useState } from 'react';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

// Choose up to `max` photos and see thumbnails before anything is uploaded. Checks type and size here
// for a quick message; the server checks them again, since the browser can't be trusted.
export default function PhotoPicker({ files, onChange, max = 5, alreadyHave = 0 }) {
  const [error, setError] = useState('');
  const room = max - alreadyHave;

  // Object URLs hold memory until revoked, so create them per selection and release the old ones.
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);

  const add = (e) => {
    setError('');
    const picked = [...e.target.files];
    e.target.value = ''; // lets the same file be chosen again after removing it
    const bad = picked.find((f) => !TYPES.includes(f.type) || f.size > MAX_BYTES);
    if (bad) return setError(`${bad.name}: photos must be JPEG, PNG, WebP or GIF and at most 5 MB`);
    if (files.length + picked.length > room) return setError(`You can attach at most ${max} photos per request`);
    onChange([...files, ...picked]);
  };

  return (
    <div className="stack">
      <div className="photos">
        {files.map((f, i) => (
          <div className="photo" key={i}>
            <img src={urls[i]} alt={f.name} />
            <button type="button" className="secondary" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
      </div>
      {files.length < room && (
        <label>
          <input type="file" accept={TYPES.join(',')} multiple onChange={add} />
        </label>
      )}
      <span className="muted">{files.length + alreadyHave} of {max} photos. JPEG, PNG, WebP or GIF, up to 5 MB each.</span>
      {error && <span className="err">{error}</span>}
    </div>
  );
}
