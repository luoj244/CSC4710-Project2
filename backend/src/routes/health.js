import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT NOW() AS now');
    res.json({ ok: true, db: 'connected', now: rows[0].now });
  } catch (err) {
    res.status(500).json({ ok: false, db: 'error', error: err.message });
  }
});

export default router;
