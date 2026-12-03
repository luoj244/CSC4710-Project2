import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { money } from '../constants.js';

// Columns whose name ends like this are dollar amounts. Every other number is shown as is.
const MONEY_COLUMN = /(paid|price|amount|cost|due)$/i;

const cell = (key, v) => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'number' && MONEY_COLUMN.test(key)) return money(v);
  if (typeof v === 'number') return v.toLocaleString();
  return String(v).replace('T', ' ');
};

// One section per query. The list comes from the server, so a query added to
// backend/src/queries/dashboard.js shows up here with no frontend change.
function QueryPanel({ query }) {
  const [values, setValues] = useState(() => Object.fromEntries(query.params.map((p) => [p.name, p.default])));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const run = () => {
    setError('');
    const qs = new URLSearchParams(values).toString();
    api.get(`/dashboard/${query.id}${qs ? `?${qs}` : ''}`)
      .then((d) => setRows(d.rows))
      .catch((e) => { setRows(null); setError(e.message); });
  };
  useEffect(run, []); // load once; after that the Run button re-runs it (also after changing data)

  const columns = rows?.length ? Object.keys(rows[0]) : [];
  const sumColumn = query.sum_column;

  return (
    <section className="card">
      <h2>{query.id.toUpperCase()}. {query.title}</h2>
      <p className="muted">{query.description}</p>
      <div className="qgrid">
        <div>
          <form className="row" onSubmit={(e) => { e.preventDefault(); run(); }}>
            {query.params.map((p) => (
              <label key={p.name}>{p.label}
                <input className="small-input" type="number" value={values[p.name]} onChange={(e) => setValues({ ...values, [p.name]: e.target.value })} />
              </label>
            ))}
            <button type="submit">Run again</button>
          </form>
          {error && <p className="err">{error}</p>}
          {rows && (
            <>
              <p><strong>{rows.length} row{rows.length === 1 ? '' : 's'}</strong>
                {sumColumn && rows.length > 0 && <> · total {money(rows.reduce((s, r) => s + r[sumColumn], 0))}</>}
              </p>
              <div className="table-scroll">
                <table>
                  <thead><tr>{columns.map((c) => <th key={c} className={typeof rows[0][c] === 'number' ? 'num' : ''}>{c.replaceAll('_', ' ')}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>{columns.map((c) => <td key={c} className={typeof r[c] === 'number' ? 'num' : ''}>{cell(c, r[c])}</td>)}</tr>
                    ))}
                    {!rows.length && <tr><td>No rows match right now.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <pre className="sql">{query.sql}</pre>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const [queries, setQueries] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/dashboard').then((d) => setQueries(d.queries)).catch((e) => setError(e.message));
  }, []);

  return (
    <div>
      <h1>Dashboard</h1>
      <p className="muted">Each section shows live results with the exact SQL that produced them. Change data through the site, then press Run again.</p>
      {error && <p className="err">{error}</p>}
      {queries?.map((q) => <QueryPanel key={q.id} query={q} />)}
    </div>
  );
}
