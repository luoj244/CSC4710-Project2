import { Router } from 'express';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError, dbErrorToHttp } from '../util.js';

const router = Router();

const CATEGORIES = ['hardwood', 'engineered_wood', 'laminate', 'vinyl_plank',
  'ceramic_tile', 'porcelain_tile', 'carpet', 'other'];
const UNITS = ['sq_ft', 'box', 'piece'];

// The returned array's order must match the column lists in the INSERT and UPDATE below.
// Validation here gives friendly messages; the CHECK constraints in the DB are the backstop.
function parseProduct(b) {
  for (const f of ['name', 'category', 'brand', 'material_style', 'color', 'unit_price', 'pricing_unit']) {
    if (b[f] === undefined || String(b[f]).trim() === '') throw httpError(400, `${f} is required`);
  }
  if (!CATEGORIES.includes(b.category)) throw httpError(400, 'Invalid category');
  if (!UNITS.includes(b.pricing_unit)) throw httpError(400, 'Invalid pricing unit');
  const price = Number(b.unit_price);
  if (!(price >= 0)) throw httpError(400, 'Unit price must be 0 or more');
  const perBox = b.sqft_per_box === '' || b.sqft_per_box == null ? null : Number(b.sqft_per_box);
  if (perBox !== null && !(perBox > 0)) throw httpError(400, 'Sq ft per box must be greater than 0');
  if (b.pricing_unit === 'box' && perBox === null) throw httpError(400, 'Sq ft per box is required for box pricing');
  return [b.name.trim(), b.category, b.brand.trim(), b.material_style.trim(), b.color.trim(),
    price, b.pricing_unit, b.dimensions?.trim() || null, perBox, b.description?.trim() || null];
}

router.get('/', async (req, res) => {
  let where = 'WHERE is_active = TRUE';
  // The admin check is inline instead of requireAdmin because this route is public by default;
  // only the ?all=1 variant (retired products included) is restricted.
  if (req.query.all === '1') {
    if (req.session.user?.role !== 'admin') throw httpError(403, 'Admin only');
    where = '';
  }
  const [rows] = await pool.query(`SELECT * FROM product ${where} ORDER BY category, name`);
  res.json({ products: rows });
});

// Returns retired products too: old quotes and orders still link to them.
router.get('/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM product WHERE product_id = ?', [req.params.id]);
  if (!rows.length) throw httpError(404, 'Product not found');
  res.json({ product: rows[0] });
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
  const vals = parseProduct(req.body);
  try {
    const [r] = await pool.query(
      `INSERT INTO product (name, category, brand, material_style, color, unit_price,
                            pricing_unit, dimensions, sqft_per_box, description)
       VALUES (?,?,?,?,?,?,?,?,?,?)`, vals);
    res.status(201).json({ product_id: r.insertId });
  } catch (err) { throw dbErrorToHttp(err); }
});

// Changing the price here does not alter existing quotes/orders: they copied the price
// when created (quote_item.unit_price, order_material.price_per_sqft).
router.put('/:id', requireLogin, requireAdmin, async (req, res) => {
  const vals = parseProduct(req.body);
  try {
    const [r] = await pool.query(
      `UPDATE product SET name=?, category=?, brand=?, material_style=?, color=?, unit_price=?,
                          pricing_unit=?, dimensions=?, sqft_per_box=?, description=?
       WHERE product_id = ?`, [...vals, req.params.id]);
    if (!r.affectedRows) throw httpError(404, 'Product not found');
    res.json({ ok: true });
  } catch (err) { throw dbErrorToHttp(err); }
});

// Retire instead of DELETE: foreign keys from quotes/orders/rooms would reject a delete,
// and past records must keep showing the product's name.
router.patch('/:id/active', requireLogin, requireAdmin, async (req, res) => {
  const [r] = await pool.query('UPDATE product SET is_active = ? WHERE product_id = ?',
    [req.body.is_active ? 1 : 0, req.params.id]);
  if (!r.affectedRows) throw httpError(404, 'Product not found');
  res.json({ ok: true });
});

export default router;
