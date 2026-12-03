// Preview-only copy of backend/src/money.js, so the quote builder can show totals while Anna types.
// The server recomputes everything itself and its numbers are the ones stored: if these two files
// ever disagree, the server wins. Keep them in sync.

export const toCents = (x) => Math.round(Number(x) * 100);

export function lineAmountCents(qty, unitPrice) {
  const t = Math.round(qty * 100) * Math.round(unitPrice * 100);
  return (t < 0 ? -1 : 1) * Math.floor((Math.abs(t) + 50) / 100);
}

export function withWaste(sqft, wastePct) {
  const num = Math.round(sqft * 100) * (10000 + Math.round(wastePct * 100));
  return Math.floor((num + 5000) / 10000) / 100;
}

export function pricePerSqft(p) {
  if (p.pricing_unit === 'box') return Math.round((p.unit_price / p.sqft_per_box) * 100) / 100;
  return Number(p.unit_price);
}

export const LABOR_TYPES = ['labor', 'removal', 'stairs'];
