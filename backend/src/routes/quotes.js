import { Router } from 'express';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError, withTransaction } from '../util.js';
import { getRequestForUser, assertOwner, assertNegotiable } from '../access.js';
import { reqStr, optStr, oneOf, reqDate, optDate, reqNum, optNum } from '../validate.js';
import { fromCents, lineAmountCents, withWaste, pricePerSqft } from '../money.js';
import { createOrderFromQuote } from '../services/orders.js';

const router = Router();
router.use(requireLogin);

// Line types Anna may add by hand. 'material' lines are generated from the rooms, never typed in.
const EXTRA_TYPES = ['labor', 'removal', 'underlayment', 'trim_baseboard', 'stairs', 'delivery', 'other', 'discount'];
// The quote table has three money columns that must add up (a DB CHECK), so every line type is
// assigned to exactly one of them:
const LABOR_TYPES = ['labor', 'removal', 'stairs']; // installation work
// material_cost = the generated floor material lines; other_charges = everything else, including
// underlayment, trim, delivery and discounts (so it can be negative).
const MAX_EXTRAS = 50;

// ---------------------------------------------------------------- reading
// Everything about one request's negotiation, nothing overwritten: every quote version with its
// line items, plus every message in the order it happened. Visible to Anna and the owning client.
router.get('/request/:requestId', async (req, res) => {
  const request = await getRequestForUser(pool, req.params.requestId, req.session.user);
  const [quotes] = await pool.query('SELECT * FROM quote WHERE request_id = ? ORDER BY version_no', [request.request_id]);
  let items = [];
  if (quotes.length) {
    [items] = await pool.query(
      `SELECT qi.*, p.name AS product_name, rr.room_label, rr.room_type
       FROM quote_item qi
       LEFT JOIN product p ON p.product_id = qi.product_id
       LEFT JOIN request_room rr ON rr.room_id = qi.room_id
       WHERE qi.quote_id IN (?) ORDER BY qi.item_id`, [quotes.map((q) => q.quote_id)]);
  }
  const [messages] = await pool.query(
    'SELECT * FROM negotiation_message WHERE request_id = ? ORDER BY created_at, msg_id', [request.request_id]);
  res.json({
    request_status: request.status,
    reject_reason: request.reject_reason,
    quotes: quotes.map((q) => ({ ...q, items: items.filter((i) => i.quote_id === q.quote_id) })),
    messages,
  });
});

// ---------------------------------------------------------------- Anna creates a quote
// Body: { waste_pct, proposed_start, proposed_end, note,
//         rooms:  [{ room_id, product_id }]          one per room (product defaults to the requested one)
//         extras: [{ item_type, description, quantity, unit_price }] }
// The server prices everything itself (quantities, amounts, totals): the browser's numbers are only a preview.
router.post('/request/:requestId', requireAdmin, async (req, res) => {
  const b = req.body;
  const waste = reqNum(b.waste_pct, 'Waste %', { min: 0, max: 100 });
  const start = reqDate(b.proposed_start, 'Proposed start date');
  const end = optDate(b.proposed_end, 'Proposed end date');
  if (end && end < start) throw httpError(400, 'Proposed end date cannot be before the start date');
  const note = optStr(b.note, 'Note', 5000);
  const extras = parseExtras(b.extras);

  const out = await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.requestId, req.session.user, { lock: true });
    assertNegotiable(request);

    const [rooms] = await conn.query('SELECT * FROM request_room WHERE request_id = ? ORDER BY room_id', [request.request_id]);
    const chosen = new Map((Array.isArray(b.rooms) ? b.rooms : []).map((r) => [Number(r.room_id), Number(r.product_id)]));
    for (const id of chosen.keys()) {
      if (!rooms.some((r) => r.room_id === id)) throw httpError(400, 'A room in the quote does not belong to this request');
    }

    const productIds = [...new Set(rooms.map((r) => chosen.get(r.room_id) || r.product_id))];
    const [products] = await conn.query('SELECT * FROM product WHERE product_id IN (?)', [productIds]);
    const byId = new Map(products.map((p) => [p.product_id, p]));

    // One material line per room: sq ft plus waste, at the catalog price as of right now (the snapshot).
    const items = rooms.map((room) => {
      const product = byId.get(chosen.get(room.room_id) || room.product_id);
      if (!product) throw httpError(400, 'Unknown product in the quote');
      if (!product.is_active) throw httpError(400, `${product.name} has been retired; choose another product for ${room.room_label || room.room_type}`);
      const quantity = withWaste(room.sqft, waste);
      const unit_price = pricePerSqft(product);
      return {
        item_type: 'material', product_id: product.product_id, room_id: room.room_id,
        description: `${product.name} for ${room.room_label || room.room_type.replace('_', ' ')} (${room.sqft} sq ft + ${waste}% waste)`,
        quantity, unit_price, cents: lineAmountCents(quantity, unit_price),
      };
    });
    for (const x of extras) items.push({ ...x, product_id: null, room_id: null, cents: lineAmountCents(x.quantity, x.unit_price) });

    const sum = (pred) => items.filter(pred).reduce((s, i) => s + i.cents, 0);
    const material = sum((i) => i.item_type === 'material');
    const labor = sum((i) => LABOR_TYPES.includes(i.item_type));
    const other = sum((i) => i.item_type !== 'material' && !LABOR_TYPES.includes(i.item_type));
    if (material + labor + other < 0) throw httpError(400, 'Discounts cannot make the total negative');

    // Only one quote may be open per request (a unique key), so retire the old one first.
    // The row lock taken above makes MAX(version_no) + 1 safe against a simultaneous quote.
    await conn.query(`UPDATE quote SET status = 'superseded' WHERE request_id = ? AND status = 'open'`, [request.request_id]);
    const [[{ v }]] = await conn.query('SELECT COALESCE(MAX(version_no), 0) + 1 AS v FROM quote WHERE request_id = ?', [request.request_id]);

    const [q] = await conn.query(
      `INSERT INTO quote (request_id, version_no, waste_pct, material_cost, labor_cost, other_charges, total_price,
                          proposed_start, proposed_end, note)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [request.request_id, v, waste, fromCents(material), fromCents(labor), fromCents(other),
        fromCents(material + labor + other), start, end, note]);
    for (const i of items) {
      await conn.query(
        `INSERT INTO quote_item (quote_id, item_type, description, product_id, room_id, quantity, unit_price, amount)
         VALUES (?,?,?,?,?,?,?,?)`,
        [q.insertId, i.item_type, i.description, i.product_id, i.room_id, i.quantity, i.unit_price, fromCents(i.cents)]);
    }
    await conn.query(
      `INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message) VALUES (?,?,?,?,?)`,
      [request.request_id, q.insertId, 'anna', 'quote', note || `Quote version ${v} sent.`]);
    await conn.query(`UPDATE flooring_request SET status = 'quoted' WHERE request_id = ?`, [request.request_id]);
    return { quote_id: q.insertId, version_no: v, total_price: fromCents(material + labor + other) };
  });
  res.status(201).json(out);
});

function parseExtras(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list) || list.length > MAX_EXTRAS) throw httpError(400, `A quote can have at most ${MAX_EXTRAS} extra lines`);
  return list.map((x, i) => {
    const n = `Line ${i + 1}`;
    const item_type = oneOf(x?.item_type, EXTRA_TYPES, `${n} type`);
    const quantity = reqNum(x.quantity, `${n} quantity`, { min: 0.01, max: 99999999 });
    let unit_price = reqNum(x.unit_price, `${n} price`, { min: -99999999, max: 99999999 });
    // The DB requires discounts to be <= 0 and everything else >= 0. People type a discount as a
    // positive number, so make it negative here; anything else negative is a mistake worth reporting.
    if (item_type === 'discount') unit_price = -Math.abs(unit_price);
    else if (unit_price < 0) throw httpError(400, `${n}: use the Discount type for amounts that reduce the price`);
    return { item_type, description: reqStr(x.description, `${n} description`, 200), quantity, unit_price };
  });
}

// ---------------------------------------------------------------- the client responds
// Loads and locks the quote's request, then re-checks the quote is still open. Locking first matters:
// two clicks (or Anna sending a new quote at the same moment) must not both succeed.
async function lockOpenQuote(conn, quoteId, user) {
  const [[found]] = await conn.query('SELECT request_id FROM quote WHERE quote_id = ?', [quoteId]);
  if (!found) throw httpError(404, 'Quote not found');
  const request = await getRequestForUser(conn, found.request_id, user, { lock: true });
  assertOwner(request, user);
  const [[quote]] = await conn.query('SELECT * FROM quote WHERE quote_id = ?', [quoteId]);
  if (quote.status !== 'open') {
    throw httpError(409, quote.status === 'superseded'
      ? 'Anna has sent a newer quote; please review it instead'
      : `This quote is already ${quote.status}`);
  }
  return { request, quote };
}

const requireClientRole = (req, res, next) =>
  req.session.user.role === 'client' ? next() : res.status(403).json({ error: 'Only the client can respond to a quote' });

router.post('/:quoteId/accept', requireClientRole, async (req, res) => {
  const message = optStr(req.body.message, 'Message', 2000) || 'I accept this quote.';
  const orderId = await withTransaction(async (conn) => {
    const { request, quote } = await lockOpenQuote(conn, req.params.quoteId, req.session.user);
    await conn.query(`UPDATE quote SET status = 'accepted', responded_at = NOW() WHERE quote_id = ?`, [quote.quote_id]);
    await conn.query(`UPDATE flooring_request SET status = 'accepted' WHERE request_id = ?`, [request.request_id]);
    await conn.query(
      `INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message) VALUES (?,?,?,?,?)`,
      [request.request_id, quote.quote_id, 'client', 'acceptance', message]);
    // Same transaction on purpose: an accepted quote with no order would be unrecoverable.
    return createOrderFromQuote(conn, quote.quote_id);
  });
  res.json({ ok: true, order_id: orderId });
});

// Rejecting one quote does not end the request: Anna can answer with a new version.
router.post('/:quoteId/reject', requireClientRole, async (req, res) => {
  const message = reqStr(req.body.message, 'A reason', 2000);
  await withTransaction(async (conn) => {
    const { request, quote } = await lockOpenQuote(conn, req.params.quoteId, req.session.user);
    await conn.query(`UPDATE quote SET status = 'rejected', responded_at = NOW() WHERE quote_id = ?`, [quote.quote_id]);
    await conn.query(
      `INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message) VALUES (?,?,?,?,?)`,
      [request.request_id, quote.quote_id, 'client', 'rejection', message]);
  });
  res.json({ ok: true });
});

// A counterproposal is only a message: the open quote stays open (and its amounts frozen) until
// Anna answers with a new version, which supersedes it.
router.post('/request/:requestId/counter', requireClientRole, async (req, res) => {
  const message = reqStr(req.body.message, 'A message', 2000);
  const budget = optNum(req.body.proposed_budget, 'Proposed budget', { min: 0, max: 99999999 });
  const start = optDate(req.body.proposed_start, 'Proposed start date');
  await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.requestId, req.session.user, { lock: true });
    assertOwner(request, req.session.user);
    assertNegotiable(request);
    const [[open]] = await conn.query(`SELECT quote_id FROM quote WHERE request_id = ? AND status = 'open'`, [request.request_id]);
    if (!open) throw httpError(409, 'There is no open quote to counter');
    await conn.query(
      `INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message, proposed_budget, proposed_start)
       VALUES (?,?,?,?,?,?,?)`,
      [request.request_id, open.quote_id, 'client', 'counterproposal', message, budget, start]);
  });
  res.status(201).json({ ok: true });
});

// A plain note from either side, e.g. Anna answering a question without changing the price.
router.post('/request/:requestId/note', async (req, res) => {
  const message = reqStr(req.body.message, 'A message', 2000);
  const { user } = req.session;
  await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.requestId, user, { lock: true });
    assertNegotiable(request);
    const [[open]] = await conn.query(`SELECT quote_id FROM quote WHERE request_id = ? AND status = 'open'`, [request.request_id]);
    await conn.query(
      `INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message) VALUES (?,?,?,?,?)`,
      [request.request_id, open?.quote_id ?? null, user.role === 'admin' ? 'anna' : 'client', 'note', message]);
  });
  res.status(201).json({ ok: true });
});

export default router;
