import { Router } from 'express';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError, withTransaction } from '../util.js';
import { oneOf, reqStr, optStr, reqNum } from '../validate.js';

const router = Router();

router.use(requireLogin);

const STATUSES = [
  'unpaid',
  'disputed',
  'paid',
  'superseded'
];

const ITEM_TYPES = [
  'material',
  'removal',
  'labor',
  'underlayment',
  'trim_baseboard',
  'stairs',
  'delivery',
  'subfloor_repair',
  'upgrade',
  'other',
  'discount',
  'credit'
];

// Administrators can access every bill.
// Clients can only access bills belonging to their own orders.
async function getBillForUser(
  db,
  billId,
  user,
  { lock = false } = {}
) {
  const params = [billId];

  let where = 'b.bill_id = ?';

  if (user.role !== 'admin') {
    where += ' AND o.client_id = ?';
    params.push(user.id);
  }

  const [rows] = await db.query(
    `SELECT b.*,
            o.client_id,
            o.service_address,
            o.agreed_price,
            o.status AS order_status,
            c.first_name,
            c.last_name
     FROM bill b
     JOIN orders o ON o.order_id = b.order_id
     JOIN client c ON c.client_id = o.client_id
     WHERE ${where}
     ${lock ? 'FOR UPDATE' : ''}`,
    params
  );

  if (!rows.length) {
    throw httpError(404, 'Bill not found');
  }

  return rows[0];
}

// GET /api/bills
// List bills with optional status filtering.
router.get('/', async (req, res) => {
  const user = req.session.user;

  const conditions = [];
  const params = [];

  if (user.role !== 'admin') {
    conditions.push('o.client_id = ?');
    params.push(user.id);
  }

  if (req.query.status) {
    const status = oneOf(
      req.query.status,
      STATUSES,
      'Bill status'
    );

    conditions.push('b.status = ?');
    params.push(status);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const [bills] = await pool.query(
    `SELECT b.*,
            o.client_id,
            o.service_address,
            c.first_name,
            c.last_name,
            p.paid_at
     FROM bill b
     JOIN orders o ON o.order_id = b.order_id
     JOIN client c ON c.client_id = o.client_id
     LEFT JOIN payment p ON p.bill_id = b.bill_id
     ${where}
     ORDER BY b.issued_at DESC, b.bill_id DESC`,
    params
  );

  res.json({ bills });
});

// GET /api/bills/:id
// Return the bill, line items, messages,
// payment information, and version history.
router.get('/:id', async (req, res) => {
  const bill = await getBillForUser(
    pool,
    req.params.id,
    req.session.user
  );

  const [items] = await pool.query(
    `SELECT *
     FROM bill_item
     WHERE bill_id = ?
     ORDER BY item_id`,
    [bill.bill_id]
  );

  const [messages] = await pool.query(
    `SELECT *
     FROM bill_message
     WHERE bill_id = ?
     ORDER BY created_at, msg_id`,
    [bill.bill_id]
  );

  const [payments] = await pool.query(
    `SELECT *
     FROM payment
     WHERE bill_id = ?`,
    [bill.bill_id]
  );

  const [history] = await pool.query(
    `SELECT b.*, p.paid_at
     FROM bill b
     LEFT JOIN payment p ON p.bill_id = b.bill_id
     WHERE b.order_id = ?
     ORDER BY b.version_no DESC`,
    [bill.order_id]
  );

  res.json({
    bill,
    items,
    messages,
    payment: payments[0] || null,
    history
  });
});

// GET /api/bills/preview/:orderId
// Prepare initial bill items for a completed order.
router.get('/preview/:orderId', requireAdmin, async (req, res) => {
  const orderId = req.params.orderId;

  const [[order]] = await pool.query(
    `SELECT *
     FROM orders
     WHERE order_id = ?`,
    [orderId]
  );

  if (!order) {
    throw httpError(404, 'Order not found');
  }

  if (order.status !== 'completed') {
    throw httpError(
      409,
      'Only completed orders can be billed'
    );
  }

  const [[existingBill]] = await pool.query(
    `SELECT bill_id
     FROM bill
     WHERE order_id = ?
     LIMIT 1`,
    [orderId]
  );

  if (existingBill) {
    throw httpError(
      409,
      'A bill already exists for this order'
    );
  }

  const [materials] = await pool.query(
    `SELECT om.*, p.name AS product_name
     FROM order_material om
     JOIN product p ON p.product_id = om.product_id
     WHERE om.order_id = ?
     ORDER BY p.name`,
    [orderId]
  );

  if (materials.some((m) => m.actual_qty == null)) {
    throw httpError(
      409,
      'Actual material quantities must be recorded first'
    );
  }

  const [quoteItems] = await pool.query(
    `SELECT item_type,
            description,
            quantity,
            unit_price
     FROM quote_item
     WHERE quote_id = ?
       AND item_type <> 'material'
     ORDER BY item_id`,
    [order.quote_id]
  );

  const materialItems = materials
    .filter((m) => Number(m.actual_qty) > 0)
    .map((m) => ({
      item_type: 'material',
      description: `${m.product_name} - actual material used`,
      quantity: Number(m.actual_qty),
      unit_price: Number(m.price_per_sqft)
    }));

  const items = [
    ...materialItems,
    ...quoteItems
  ].map((item) => ({
    ...item,
    quantity: Number(item.quantity),
    unit_price: Number(item.unit_price),
    amount: Number(
      (Number(item.quantity) * Number(item.unit_price)).toFixed(2)
    )
  }));

  const amountDue = Number(
    items.reduce((sum, item) => sum + item.amount, 0).toFixed(2)
  );

  res.json({
    order,
    items,
    amount_due: amountDue
  });
});

// Convert a validated decimal value into integer hundredths.
function toHundredths(value) {
  return BigInt(Math.round(value * 100));
}

// Validate bill items and calculate monetary amounts.
function validateBillItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw httpError(400, 'At least one bill item is required');
  }

  let totalCents = 0n;

  const items = rawItems.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw httpError(400, `Invalid bill item ${index + 1}`);
    }

    const itemType = oneOf(
      item.item_type,
      ITEM_TYPES,
      `Item ${index + 1} type`
    );

    const description = reqStr(
      item.description,
      `Item ${index + 1} description`,
      200
    );

    const quantity = reqNum(
      item.quantity,
      `Item ${index + 1} quantity`,
      {
        min: 0.01,
        max: 99999999.99
      }
    );

    const isDiscount =
      itemType === 'discount' || itemType === 'credit';

    const unitPrice = reqNum(
      item.unit_price,
      `Item ${index + 1} unit price`,
      {
        min: isDiscount ? -99999999.99 : 0,
        max: isDiscount ? 0 : 99999999.99
      }
    );

    const quantityHundredths = toHundredths(quantity);
    const priceCents = toHundredths(unitPrice);

    const product = quantityHundredths * priceCents;

    // Round half away from zero to match MySQL ROUND.
    const amountCents = product >= 0n
      ? (product + 50n) / 100n
      : -((-product + 50n) / 100n);

    if (
      amountCents > 999999999999n ||
      amountCents < -999999999999n
    ) {
      throw httpError(400, 'Bill item amount is too large');
    }

    totalCents += amountCents;

    return {
      item_type: itemType,
      description,
      quantity: Number(quantityHundredths) / 100,
      unit_price: Number(priceCents) / 100,
      amount: Number(amountCents) / 100
    };
  });

  if (totalCents <= 0n) {
    throw httpError(
      400,
      'Bill total must be greater than zero'
    );
  }

  if (totalCents > 9999999999n) {
    throw httpError(400, 'Bill total is too large');
  }

  return {
    items,
    amountDue: Number(totalCents) / 100
  };
}

// POST /api/bills
// Generate the first bill for a completed order.
router.post('/', requireAdmin, async (req, res) => {
  const orderId = reqNum(
    req.body.order_id,
    'Order ID',
    {
      min: 1,
      max: 2147483647
    }
  );

  if (!Number.isInteger(orderId)) {
    throw httpError(400, 'Invalid order ID');
  }

  const note = optStr(
    req.body.note,
    'Bill note',
    5000
  );

  const { items, amountDue } = validateBillItems(
    req.body.items
  );

  const billId = await withTransaction(async (conn) => {
    // Lock the order to prevent concurrent bill creation.
    const [[order]] = await conn.query(
      `SELECT *
       FROM orders
       WHERE order_id = ?
       FOR UPDATE`,
      [orderId]
    );

    if (!order) {
      throw httpError(404, 'Order not found');
    }

    if (order.status !== 'completed') {
      throw httpError(
        409,
        'Only completed orders can be billed'
      );
    }

    // Prevent generating multiple initial bills.
    const [[existingBill]] = await conn.query(
      `SELECT bill_id
       FROM bill
       WHERE order_id = ?
       LIMIT 1`,
      [orderId]
    );

    if (existingBill) {
      throw httpError(
        409,
        'A bill already exists for this order'
      );
    }

    // Ensure actual material quantities have been recorded.
    const [[missingMaterial]] = await conn.query(
      `SELECT product_id
       FROM order_material
       WHERE order_id = ?
         AND actual_qty IS NULL
       LIMIT 1`,
      [orderId]
    );

    if (missingMaterial) {
      throw httpError(
        409,
        'Actual material quantities must be recorded first'
      );
    }

    // Create the initial bill.
    const [result] = await conn.query(
      `INSERT INTO bill (
         order_id,
         version_no,
         amount_due,
         status,
         note
       )
       VALUES (?, 1, ?, 'unpaid', ?)`,
      [orderId, amountDue, note]
    );

    const newBillId = result.insertId;

    // Save every itemized charge.
    for (const item of items) {
      await conn.query(
        `INSERT INTO bill_item (
           bill_id,
           item_type,
           description,
           quantity,
           unit_price,
           amount
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          newBillId,
          item.item_type,
          item.description,
          item.quantity,
          item.unit_price,
          item.amount
        ]
      );
    }

    return newBillId;
  });

  res.status(201).json({
    ok: true,
    bill_id: billId,
    version_no: 1,
    amount_due: amountDue,
    status: 'unpaid'
  });
});

// POST /api/bills/:id/dispute
// Allow a client to dispute their own bill.
router.post('/:id/dispute', async (req, res) => {
  const user = req.session.user;

  if (user.role !== 'client') {
    throw httpError(403, 'Only clients can dispute bills');
  }

  const message = reqStr(
    req.body.message,
    'Dispute message',
    5000
  );

  await withTransaction(async (conn) => {
    const bill = await getBillForUser(
      conn,
      req.params.id,
      user,
      { lock: true }
    );

    if (!['unpaid', 'disputed'].includes(bill.status)) {
      throw httpError(
        409,
        'Only unpaid or disputed bills can be disputed'
      );
    }

    // Record the client's dispute message.
    await conn.query(
      `INSERT INTO bill_message (
         bill_id,
         sender_role,
         msg_type,
         message
       )
       VALUES (?, 'client', 'dispute', ?)`,
      [bill.bill_id, message]
    );

    // Update the bill status without changing its amount.
    await conn.query(
      `UPDATE bill
       SET status = 'disputed'
       WHERE bill_id = ?`,
      [bill.bill_id]
    );
  });

  res.json({
    ok: true,
    status: 'disputed'
  });
});

// POST /api/bills/:id/respond
// Allow Anna to respond to a disputed bill.
router.post('/:id/respond', requireAdmin, async (req, res) => {
  const message = reqStr(
    req.body.message,
    'Response message',
    5000
  );

  await withTransaction(async (conn) => {
    const bill = await getBillForUser(
      conn,
      req.params.id,
      req.session.user,
      { lock: true }
    );

    if (bill.status !== 'disputed') {
      throw httpError(
        409,
        'Only disputed bills can receive a response'
      );
    }

    // Record Anna's explanation.
    await conn.query(
      `INSERT INTO bill_message (
         bill_id,
         sender_role,
         msg_type,
         message
       )
       VALUES (?, 'anna', 'explanation', ?)`,
      [bill.bill_id, message]
    );
  });

  res.json({
    ok: true,
    status: 'disputed'
  });
});

// POST /api/bills/:id/revise
// Create a new version of a disputed bill.
router.post('/:id/revise', requireAdmin, async (req, res) => {
  const message = reqStr(
    req.body.message,
    'Revision explanation',
    5000
  );

  const note = optStr(
    req.body.note,
    'Bill note',
    5000
  );

  const { items, amountDue } = validateBillItems(
    req.body.items
  );

  const result = await withTransaction(async (conn) => {
    const oldBill = await getBillForUser(
      conn,
      req.params.id,
      req.session.user,
      { lock: true }
    );

    if (oldBill.status !== 'disputed') {
      throw httpError(
        409,
        'Only disputed bills can be revised'
      );
    }

    const newVersion = oldBill.version_no + 1;

    // Preserve the original bill as a historical version.
    await conn.query(
      `UPDATE bill
       SET status = 'superseded'
       WHERE bill_id = ?`,
      [oldBill.bill_id]
    );

    // Create the revised bill.
    const [insertResult] = await conn.query(
      `INSERT INTO bill (
         order_id,
         version_no,
         amount_due,
         status,
         note
       )
       VALUES (?, ?, ?, 'unpaid', ?)`,
      [
        oldBill.order_id,
        newVersion,
        amountDue,
        note
      ]
    );

    const newBillId = insertResult.insertId;

    // Save the revised itemized charges.
    for (const item of items) {
      await conn.query(
        `INSERT INTO bill_item (
           bill_id,
           item_type,
           description,
           quantity,
           unit_price,
           amount
         )
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          newBillId,
          item.item_type,
          item.description,
          item.quantity,
          item.unit_price,
          item.amount
        ]
      );
    }

    // Record the revision in the original bill's history.
    await conn.query(
      `INSERT INTO bill_message (
         bill_id,
         sender_role,
         msg_type,
         message
       )
       VALUES (?, 'anna', 'revision', ?)`,
      [
        oldBill.bill_id,
        `Revised to version ${newVersion}. ${message}`
      ]
    );

    // Record the explanation on the new bill as well.
    await conn.query(
      `INSERT INTO bill_message (
         bill_id,
         sender_role,
         msg_type,
         message
       )
       VALUES (?, 'anna', 'revision', ?)`,
      [
        newBillId,
        message
      ]
    );

    return {
      bill_id: newBillId,
      version_no: newVersion,
      amount_due: amountDue
    };
  });

  res.status(201).json({
    ok: true,
    ...result,
    status: 'unpaid'
  });
});

// POST /api/bills/:id/pay
// Allow a client to pay their current bill.
router.post('/:id/pay', async (req, res) => {
  const user = req.session.user;

  if (user.role !== 'client') {
    throw httpError(403, 'Only clients can pay bills');
  }

  const result = await withTransaction(async (conn) => {
    const bill = await getBillForUser(
      conn,
      req.params.id,
      user,
      { lock: true }
    );

    // Only current unpaid or disputed bills can be paid.
    if (
      bill.current_flag !== 1 ||
      !['unpaid', 'disputed'].includes(bill.status)
    ) {
      throw httpError(
        409,
        'Only current unpaid or disputed bills can be paid'
      );
    }

    // Prevent duplicate payments.
    const [[existingPayment]] = await conn.query(
      `SELECT payment_id
       FROM payment
       WHERE bill_id = ?`,
      [bill.bill_id]
    );

    if (existingPayment) {
      throw httpError(
        409,
        'This bill has already been paid'
      );
    }

    // Retrieve the client's registered card information.
    const [[client]] = await conn.query(
      `SELECT card_last4
       FROM client
       WHERE client_id = ?`,
      [user.id]
    );

    if (
      !client ||
      !/^\d{4}$/.test(String(client.card_last4))
    ) {
      throw httpError(
        400,
        'Valid payment card information is required'
      );
    }

    const amount = Number(bill.amount_due);

    if (amount <= 0) {
      throw httpError(
        400,
        'Payment amount must be greater than zero'
      );
    }

    // Record the simulated payment.
    const [paymentResult] = await conn.query(
      `INSERT INTO payment (
         bill_id,
         client_id,
         amount,
         card_last4
       )
       VALUES (?, ?, ?, ?)`,
      [
        bill.bill_id,
        user.id,
        amount,
        client.card_last4
      ]
    );

    // Mark the bill as paid.
    await conn.query(
      `UPDATE bill
       SET status = 'paid'
       WHERE bill_id = ?`,
      [bill.bill_id]
    );

    return {
      payment_id: paymentResult.insertId,
      bill_id: bill.bill_id,
      amount,
      card_last4: client.card_last4
    };
  });

  res.status(201).json({
    ok: true,
    ...result,
    status: 'paid'
  });
});

export default router;