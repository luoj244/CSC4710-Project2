// OWNER: Justin. Called by routes/quotes.js inside the accept-quote transaction.
// Jordan wrote this first version so the accept flow works end to end (and so queries 1 and 5 have
// orders to show). Justin can extend it freely, but keep the signature: (conn, quoteId) -> orderId.
//
// It must run on the caller's connection (never the pool): the quote and request status changes
// and these inserts have to commit or roll back together.

export async function createOrderFromQuote(conn, quoteId) {
  const [[q]] = await conn.query(
    `SELECT q.quote_id, q.request_id, q.total_price, q.proposed_start, q.proposed_end,
            r.client_id, r.service_address
     FROM quote q JOIN flooring_request r ON r.request_id = q.request_id
     WHERE q.quote_id = ?`, [quoteId]);

  // agreed_price, address and dates are copied, not referenced, so later edits can't rewrite the deal.
  const [o] = await conn.query(
    `INSERT INTO orders (quote_id, request_id, client_id, service_address, agreed_price,
                         scheduled_start, scheduled_end, status)
     VALUES (?,?,?,?,?,?,?, 'scheduled')`,
    [q.quote_id, q.request_id, q.client_id, q.service_address, q.total_price, q.proposed_start, q.proposed_end]);
  const orderId = o.insertId;

  // One row per room, with the product the quote actually priced for that room (Anna may have
  // swapped the product the client first asked for). Only 'material' lines carry a product.
  await conn.query(
    `INSERT INTO order_room (order_id, room_id, product_id, sqft)
     SELECT ?, rr.room_id, qi.product_id, rr.sqft
     FROM request_room rr
     JOIN quote_item qi ON qi.room_id = rr.room_id AND qi.quote_id = ? AND qi.item_type = 'material'
     WHERE rr.request_id = ?`, [orderId, q.quote_id, q.request_id]);

  // Estimated material per product = sum of that product's quote lines (waste already included).
  // The price is the quote's snapshot, so a later catalog price change doesn't affect the cost analysis.
  await conn.query(
    `INSERT INTO order_material (order_id, product_id, estimated_qty, price_per_sqft)
     SELECT ?, product_id, SUM(quantity), MAX(unit_price)
     FROM quote_item WHERE quote_id = ? AND item_type = 'material' GROUP BY product_id`,
    [orderId, q.quote_id]);

  return orderId;
}
