// Anna's dashboard queries. Each entry is shown on the dashboard page together with its SQL text, so
// the SQL here is exactly what runs (parameters appear as ?). Justin: add q6..q10 to this object, in
// the same shape, and they appear on the page automatically.
//
//   title / description : shown above the results
//   sql                 : the query; bind values only through ? placeholders
//   params              : inputs the page should offer (omit if none), each { name, label, default() }
//   sumColumn           : optional; the page also shows the total of that column (e.g. total_price)
//   bind(values)        : turns validated input into the array of ? values

import { httpError } from '../util.js';

// Anna is a row in `client` with role = 'admin'; every client-facing query must exclude her.
export const QUERIES = {
  q1: {
    title: 'Best customers',
    description: 'Clients with completed projects that were paid in full, ranked by total paid.',
    sql: `SELECT c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       COUNT(DISTINCT o.order_id)             AS paid_projects,
       SUM(p.amount)                          AS total_paid
FROM client c
JOIN orders  o ON o.client_id = c.client_id AND o.status = 'completed'
JOIN bill    b ON b.order_id  = o.order_id  AND b.status = 'paid'
JOIN payment p ON p.bill_id   = b.bill_id
WHERE c.role = 'client'
GROUP BY c.client_id, c.first_name, c.last_name
ORDER BY total_paid DESC, paid_projects DESC`,
    bind: () => [],
  },

  q2: {
    title: 'Window shoppers',
    description: 'Clients who made 3 or more requests but never accepted a quote.',
    sql: `SELECT c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       c.email,
       COUNT(r.request_id) AS requests_made,
       MAX(r.created_at)   AS last_request
FROM client c
JOIN flooring_request r ON r.client_id = c.client_id
WHERE c.role = 'client'
  AND NOT EXISTS (SELECT 1
                  FROM flooring_request r2
                  JOIN quote q ON q.request_id = r2.request_id
                  WHERE r2.client_id = c.client_id AND q.status = 'accepted')
GROUP BY c.client_id, c.first_name, c.last_name, c.email
HAVING COUNT(r.request_id) >= 3
ORDER BY requests_made DESC`,
    bind: () => [],
  },

  q3: {
    title: "Month's sales",
    description: 'Quotes accepted during the chosen month (a sale counts in the month the client accepted it).',
    sumColumn: 'total_price',
    params: [
      { name: 'year', label: 'Year', default: () => new Date().getFullYear() },
      { name: 'month', label: 'Month (1-12)', default: () => new Date().getMonth() + 1 },
    ],
    // A date range instead of MONTH(responded_at) = ?, so the index on responded_at can be used.
    sql: `SELECT q.quote_id, q.request_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       q.total_price,
       q.responded_at AS accepted_at
FROM quote q
JOIN flooring_request r ON r.request_id = q.request_id
JOIN client c           ON c.client_id  = r.client_id
WHERE q.status = 'accepted'
  AND q.responded_at >= ?
  AND q.responded_at <  DATE_ADD(?, INTERVAL 1 MONTH)
ORDER BY q.responded_at`,
    bind: ({ year, month }) => {
      const y = Number(year);
      const m = Number(month);
      if (!Number.isInteger(y) || y < 2000 || y > 2100) throw httpError(400, 'Year must be between 2000 and 2100');
      if (!Number.isInteger(m) || m < 1 || m > 12) throw httpError(400, 'Month must be 1 to 12');
      const first = `${y}-${String(m).padStart(2, '0')}-01`;
      return [first, first]; // start of month, used for both ends of the range
    },
  },

  q4: {
    title: 'Registered but inactive',
    description: 'Clients who registered but have never submitted a request.',
    sql: `SELECT c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       c.email, c.phone, c.registered_at
FROM client c
LEFT JOIN flooring_request r ON r.client_id = c.client_id
WHERE c.role = 'client' AND r.request_id IS NULL
ORDER BY c.registered_at`,
    bind: () => [],
  },

  q5: {
    title: 'Largest project',
    description: 'Completed project(s) with the greatest total floor area. Ties are all shown.',
    sql: `SELECT o.order_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       o.service_address,
       SUM(orr.sqft)      AS total_sqft,
       o.completion_date
FROM orders o
JOIN client c       ON c.client_id = o.client_id
JOIN order_room orr ON orr.order_id = o.order_id
WHERE o.status = 'completed'
GROUP BY o.order_id, c.first_name, c.last_name, o.service_address, o.completion_date
HAVING SUM(orr.sqft) = (SELECT MAX(t.area)
                        FROM (SELECT SUM(orr2.sqft) AS area
                              FROM orders o2
                              JOIN order_room orr2 ON orr2.order_id = o2.order_id
                              WHERE o2.status = 'completed'
                              GROUP BY o2.order_id) t)
ORDER BY o.order_id`,
    bind: () => [],
  },
};
