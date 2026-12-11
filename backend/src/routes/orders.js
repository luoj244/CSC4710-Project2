import { Router } from 'express';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError, withTransaction } from '../util.js';
import { oneOf, reqDate, optDate, reqNum, optStr } from '../validate.js';

const router = Router();

router.use(requireLogin);

const STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'canceled'
];

// Retrieve an order that the current user is allowed to access.
async function getOrderForUser(db, orderId, user, { lock = false } = {}) {
  const params = [orderId];
  let where = 'order_id = ?';

  if (user.role !== 'admin') {
    where += ' AND client_id = ?';
    params.push(user.id);
  }

  const [rows] = await db.query(
    `SELECT * FROM orders
     WHERE ${where}${lock ? ' FOR UPDATE' : ''}`,
    params
  );

  if (!rows.length) {
    throw httpError(404, 'Order not found');
  }

  return rows[0];
}

// GET /api/orders
// Anna sees all orders. Clients only see their own orders.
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
      'Order status'
    );

    conditions.push('o.status = ?');
    params.push(status);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const [orders] = await pool.query(
    `SELECT o.*, c.first_name, c.last_name
     FROM orders o
     JOIN client c ON c.client_id = o.client_id
     ${where}
     ORDER BY o.created_at DESC, o.order_id DESC`,
    params
  );

  res.json({ orders });
});

// GET /api/orders/:id
// Retrieve an order with its rooms, materials, quote and bills.
router.get('/:id', async (req, res) => {
  const order = await getOrderForUser(
    pool,
    req.params.id,
    req.session.user
  );

  const [rooms] = await pool.query(
    `SELECT orm.*, rr.room_type, rr.room_label,
            p.name AS product_name
     FROM order_room orm
     JOIN request_room rr ON rr.room_id = orm.room_id
     JOIN product p ON p.product_id = orm.product_id
     WHERE orm.order_id = ?
     ORDER BY orm.room_id`,
    [order.order_id]
  );

  const [materials] = await pool.query(
    `SELECT om.*, p.name AS product_name
     FROM order_material om
     JOIN product p ON p.product_id = om.product_id
     WHERE om.order_id = ?
     ORDER BY p.name`,
    [order.order_id]
  );

  const [[quote]] = await pool.query(
    'SELECT * FROM quote WHERE quote_id = ?',
    [order.quote_id]
  );

  const [bills] = await pool.query(
    `SELECT * FROM bill
     WHERE order_id = ?
     ORDER BY version_no DESC`,
    [order.order_id]
  );

  res.json({
    order,
    rooms,
    materials,
    quote,
    bills
  });
});

// PATCH /api/orders/:id/status
// Only Anna can change an order's status.
router.patch('/:id/status', requireAdmin, async (req, res) => {
  const status = oneOf(
    req.body.status,
    ['in_progress', 'canceled'],
    'Order status'
  );

  await withTransaction(async (conn) => {
    const order = await getOrderForUser(
      conn,
      req.params.id,
      req.session.user,
      { lock: true }
    );

    const transitions = {
      scheduled: ['in_progress'],
      in_progress: ['canceled'],
      completed: [],
      canceled: []
    };

    if (!transitions[order.status].includes(status)) {
      throw httpError(
        409,
        `Cannot change order from ${order.status} to ${status}`
      );
    }

    if (status === 'in_progress') {
      const installDate = reqDate(
        req.body.actual_install_date,
        'Actual installation date'
      );

      await conn.query(
        `UPDATE orders
         SET status = ?, actual_install_date = ?
         WHERE order_id = ?`,
        [status, installDate, order.order_id]
      );
    }

    if (status === 'canceled') {
      const [[paidBill]] = await conn.query(
        `SELECT bill_id FROM bill
         WHERE order_id = ? AND status = 'paid'
         LIMIT 1`,
        [order.order_id]
      );

      if (paidBill) {
        throw httpError(
          409,
          'Cannot cancel an order with a paid bill'
        );
      }

      await conn.query(
        `UPDATE orders SET status = ?
         WHERE order_id = ?`,
        [status, order.order_id]
      );
    }
  });

  res.json({ ok: true });
});

// POST /api/orders/:id/complete
// Record completion details and actual material usage.
router.post('/:id/complete', requireAdmin, async (req, res) => {
  const completionDate = reqDate(
    req.body.completion_date,
    'Completion date'
  );

  const notes = optStr(
    req.body.completion_notes,
    'Completion notes',
    5000
  );

  const materials = req.body.materials;

  if (!Array.isArray(materials)) {
    throw httpError(400, 'Material quantities are required');
  }

  await withTransaction(async (conn) => {
    const order = await getOrderForUser(
      conn,
      req.params.id,
      req.session.user,
      { lock: true }
    );

    if (order.status !== 'in_progress') {
      throw httpError(
        409,
        'Only in-progress orders can be completed'
      );
    }

    if (
      order.actual_install_date &&
      completionDate < order.actual_install_date
    ) {
      throw httpError(
        400,
        'Completion date cannot be before installation date'
      );
    }

    const [existingMaterials] = await conn.query(
      `SELECT product_id
       FROM order_material
       WHERE order_id = ?
       FOR UPDATE`,
      [order.order_id]
    );

    const validIds = new Set(
      existingMaterials.map(m => m.product_id)
    );

    const seenIds = new Set();

    for (const material of materials) {
      const productId = Number(material.product_id);

      if (!validIds.has(productId)) {
        throw httpError(
          400,
          'Product does not belong to this order'
        );
      }

      if (seenIds.has(productId)) {
        throw httpError(400, 'Duplicate material product');
      }

      seenIds.add(productId);

      const actualQty = reqNum(
        material.actual_qty,
        'Actual material quantity',
        { min: 0, max: 99999999.99 }
      );

      await conn.query(
        `UPDATE order_material
         SET actual_qty = ?
         WHERE order_id = ? AND product_id = ?`,
        [actualQty, order.order_id, productId]
      );
    }

    if (seenIds.size !== validIds.size) {
      throw httpError(
        400,
        'Actual quantities are required for every product'
      );
    }

    await conn.query(
      `UPDATE orders
       SET status = 'completed',
           completion_date = ?,
           completion_notes = ?
       WHERE order_id = ?`,
      [completionDate, notes, order.order_id]
    );
  });

  res.json({ ok: true });
});

export default router;