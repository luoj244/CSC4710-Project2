import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Home() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/health').then(setHealth).catch((e) => setError(e.message));
  }, []);

  return (
    <div>
      <h1>Flooring Sales &amp; Installation</h1>
      <p>Base app is running.</p>
      <div className="card">
        <strong>Backend status:</strong>{' '}
        {error ? (
          <span className="err">{error}</span>
        ) : health ? (
          `${health.db} (server time: ${health.now})`
        ) : (
          'checking…'
        )}
      </div>
    </div>
  );
}
