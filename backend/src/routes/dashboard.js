import { Router } from 'express';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError } from '../util.js';
import { QUERIES } from '../queries/dashboard.js';

const router = Router();
router.use(requireLogin, requireAdmin); // Anna only: these queries expose every client's data

// What the dashboard page needs to draw a section per query. Because the page is built from this
// list, adding an entry to QUERIES is all it takes to add a section.
router.get('/', (req, res) => {
  const queries = Object.entries(QUERIES).map(([id, q]) => ({
    id,
    title: q.title,
    description: q.description,
    sql: q.sql,
    sum_column: q.sumColumn || null,
    params: (q.params || []).map((p) => ({ name: p.name, label: p.label, default: p.default() })),
  }));
  res.json({ queries });
});

router.get('/:id', async (req, res) => {
  const q = QUERIES[req.params.id];
  if (!q) throw httpError(404, 'Unknown query');
  const [rows] = await pool.query(q.sql, q.bind(req.query));
  res.json({ id: req.params.id, title: q.title, rows });
});

export default router;
