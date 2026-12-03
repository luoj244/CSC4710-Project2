// Money and quantity math in whole units (cents / hundredths) so results match MySQL exactly.
// Floats get this wrong at half-cent boundaries (e.g. 1.005 * 100), and the DB has CHECK
// constraints such as amount = ROUND(quantity * unit_price, 2), so a 1-cent drift is a 400 error.

export const toCents = (x) => Math.round(Number(x) * 100);
export const fromCents = (c) => c / 100;

// ROUND(qty * price, 2) as MySQL does it: exact decimal math, halves rounded away from zero.
// qty and price are both 2-decimal values, so their hundredths multiply to 1/10000ths.
export function lineAmountCents(qty, unitPrice) {
  const tenThousandths = Math.round(qty * 100) * Math.round(unitPrice * 100);
  const sign = tenThousandths < 0 ? -1 : 1;
  return sign * Math.floor((Math.abs(tenThousandths) + 50) / 100);
}

// Quantity to order for `sqft` of floor with waste: 500 sq ft at 10% -> 550.00 (halves round up).
export function withWaste(sqft, wastePct) {
  const num = Math.round(sqft * 100) * (10000 + Math.round(wastePct * 100));
  return Math.floor((num + 5000) / 10000) / 100;
}

// A product's price per sq ft. Box-priced products are converted with sqft_per_box;
// 'piece' products have no size to convert with, so their price is used as-is per sq ft.
export function pricePerSqft(product) {
  if (product.pricing_unit === 'box') return fromCents(Math.round((product.unit_price / product.sqft_per_box) * 100));
  return Number(product.unit_price);
}
