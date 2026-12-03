// One colored label for any status string (request, quote, order, bill). Colors live in index.css.
export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{String(status).replace('_', ' ')}</span>;
}
