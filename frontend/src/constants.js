// Shared dropdown values. Keep in sync with the ENUMs in db/schema.sql.
export const CATEGORIES = [
  ['hardwood', 'Hardwood'],
  ['engineered_wood', 'Engineered wood'],
  ['laminate', 'Laminate'],
  ['vinyl_plank', 'Vinyl plank'],
  ['ceramic_tile', 'Ceramic tile'],
  ['porcelain_tile', 'Porcelain tile'],
  ['carpet', 'Carpet'],
  ['other', 'Other'],
];

export const PRICING_UNITS = [
  ['sq_ft', 'per sq ft'],
  ['box', 'per box'],
  ['piece', 'per piece'],
];

export const labelOf = (list, value) => list.find(([v]) => v === value)?.[1] ?? value;

export const money = (n) =>
  Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const ROOM_TYPES = [
  ['living_room', 'Living room'],
  ['kitchen', 'Kitchen'],
  ['bedroom', 'Bedroom'],
  ['bathroom', 'Bathroom'],
  ['hallway', 'Hallway'],
  ['basement', 'Basement'],
  ['stairs', 'Stairs'],
  ['other', 'Other'],
];

export const INSTALL_PATTERNS = [
  ['straight', 'Straight'],
  ['diagonal', 'Diagonal'],
  ['herringbone', 'Herringbone'],
  ['other', 'Other'],
];

// Lines Anna can add by hand to a quote (material lines are generated from the rooms).
export const EXTRA_ITEM_TYPES = [
  ['labor', 'Installation labor'],
  ['removal', 'Removal / disposal'],
  ['underlayment', 'Underlayment'],
  ['trim_baseboard', 'Trim / baseboard'],
  ['stairs', 'Stairs'],
  ['delivery', 'Delivery'],
  ['other', 'Other'],
  ['discount', 'Discount'],
];
export const ITEM_TYPE_LABEL = Object.fromEntries([['material', 'Material'], ...EXTRA_ITEM_TYPES]);

export const MESSAGE_LABELS = {
  note: 'Note',
  counterproposal: 'Counterproposal',
  quote: 'Quote sent',
  rejection: 'Rejection',
  cancellation: 'Cancellation',
  acceptance: 'Acceptance',
};

// Timestamps arrive from MySQL as 'YYYY-MM-DD HH:MM:SS' strings; show them without seconds.
export const when = (s) => (s ? String(s).slice(0, 16).replace('T', ' ') : '');
export const day = (s) => (s ? String(s).slice(0, 10) : '');
