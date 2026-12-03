import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { requireLogin } from '../middleware/auth.js';
import { httpError, dbErrorToHttp } from '../util.js';

const router = Router();

const sessionUser = (row) => ({
  id: row.client_id,
  role: row.role,
  name: `${row.first_name} ${row.last_name}`,
});

// Always creates role 'client'. Never read `role` from the body, or anyone could make themselves admin.
router.post('/register', async (req, res) => {
  const b = req.body;
  const required = ['first_name', 'last_name', 'address', 'phone', 'email', 'password',
    'card_holder', 'card_number', 'card_exp_month', 'card_exp_year'];
  for (const f of required) {
    if (b[f] === undefined || String(b[f]).trim() === '') throw httpError(400, `${f} is required`);
  }
  if (String(b.password).length < 8) throw httpError(400, 'Password must be at least 8 characters');

  // Only brand + last 4 are persisted; the full number is dropped after this request.
  // Brand is a rough prefix guess and there is no Luhn check, so test numbers work.
  const digits = String(b.card_number).replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(digits)) throw httpError(400, 'Card number must be 13-19 digits');
  const brand = digits.startsWith('4') ? 'Visa'
    : /^5[1-5]/.test(digits) ? 'Mastercard'
    : /^3[47]/.test(digits) ? 'Amex' : 'Card';

  const hash = await bcrypt.hash(String(b.password), 10);
  try {
    const [r] = await pool.query(
      `INSERT INTO client (first_name, last_name, address, phone, email, password_hash,
                           card_holder, card_brand, card_last4, card_exp_month, card_exp_year)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [b.first_name.trim(), b.last_name.trim(), b.address.trim(), b.phone.trim(),
        b.email.trim().toLowerCase(), hash, b.card_holder.trim(), brand, digits.slice(-4),
        Number(b.card_exp_month), Number(b.card_exp_year)]
    );
    const [rows] = await pool.query('SELECT * FROM client WHERE client_id = ?', [r.insertId]);
    req.session.user = sessionUser(rows[0]);
    res.status(201).json({ user: req.session.user });
  } catch (err) {
    throw dbErrorToHttp(err, { ER_DUP_ENTRY: 'An account with that email already exists' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw httpError(400, 'Email and password are required');
  const [rows] = await pool.query('SELECT * FROM client WHERE email = ?', [String(email).trim().toLowerCase()]);
  const ok = rows.length && (await bcrypt.compare(String(password), rows[0].password_hash));
  // Same message for unknown email and wrong password, so attackers can't probe which emails exist.
  if (!ok) throw httpError(401, 'Invalid email or password');

  // Fresh session id on login, so an id planted before login can't be reused (session fixation).
  await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
  req.session.user = sessionUser(rows[0]);
  res.json({ user: req.session.user });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// Not behind requireLogin: the frontend calls this on every page load and
// treats `user: null` as "logged out" instead of an error.
router.get('/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

// Explicit column list (not SELECT *) so password_hash can never leak into a response.
router.get('/profile', requireLogin, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT client_id, first_name, last_name, address, phone, email, role,
            card_brand, card_last4, card_exp_month, card_exp_year, registered_at
     FROM client WHERE client_id = ?`, [req.session.user.id]);
  res.json({ profile: rows[0] });
});

export default router;
