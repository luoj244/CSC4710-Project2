import { ITEM_TYPE_LABEL, day, money, when } from '../constants.js';
import StatusBadge from './StatusBadge.jsx';

// One quote version, read-only. Old versions stay on screen as history; their numbers never change.
export default function QuoteCard({ quote: q, isLatest, children }) {
  return (
    <div className={`card quote-card ${q.status === 'open' ? 'current' : isLatest ? '' : 'old'}`}>
      <div className="row between">
        <h3>Quote version {q.version_no} <StatusBadge status={q.status} /></h3>
        <span className="muted">Sent {when(q.quoted_at)}{q.responded_at ? ` · ${q.status} ${when(q.responded_at)}` : ''}</span>
      </div>
      <p className="muted">
        Install {day(q.proposed_start)}{q.proposed_end ? ` to ${day(q.proposed_end)}` : ''} · waste allowance {q.waste_pct}%
      </p>
      {q.note && <p>{q.note}</p>}
      <div className="table-scroll">
        <table>
          <thead><tr><th>Item</th><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {q.items.map((i) => (
              <tr key={i.item_id}>
                <td>{ITEM_TYPE_LABEL[i.item_type] || i.item_type}</td>
                <td>{i.description}</td>
                <td className="num">{i.quantity.toLocaleString()}{i.item_type === 'material' ? ' sq ft' : ''}</td>
                <td className="num">{money(i.unit_price)}</td>
                <td className="num">{money(i.amount)}</td>
              </tr>
            ))}
            <tr><td colSpan="4" className="right">Material</td><td className="num">{money(q.material_cost)}</td></tr>
            <tr><td colSpan="4" className="right">Labor</td><td className="num">{money(q.labor_cost)}</td></tr>
            <tr><td colSpan="4" className="right">Other charges and discounts</td><td className="num">{money(q.other_charges)}</td></tr>
            <tr className="total"><td colSpan="4" className="right">Total</td><td className="num">{money(q.total_price)}</td></tr>
          </tbody>
        </table>
      </div>
      {children}
    </div>
  );
}
