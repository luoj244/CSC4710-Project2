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
       r.service_address AS project_address,
       q.total_price,
       q.responded_at AS accepted_at,
       COALESCE(o.scheduled_start, q.proposed_start) AS scheduled_install
FROM quote q
JOIN flooring_request r ON r.request_id = q.request_id
JOIN client c           ON c.client_id  = r.client_id
LEFT JOIN orders o      ON o.quote_id   = q.quote_id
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
       o.completion_date,
       o.agreed_price     AS total_price
FROM orders o
JOIN client c       ON c.client_id = o.client_id
JOIN order_room orr ON orr.order_id = o.order_id
WHERE o.status = 'completed'
GROUP BY o.order_id, c.first_name, c.last_name, o.service_address, o.completion_date, o.agreed_price
HAVING SUM(orr.sqft) = (SELECT MAX(t.area)
                        FROM (SELECT SUM(orr2.sqft) AS area
                              FROM orders o2
                              JOIN order_room orr2 ON orr2.order_id = o2.order_id
                              WHERE o2.status = 'completed'
                              GROUP BY o2.order_id) t)
ORDER BY o.order_id`,
    bind: () => [],
  },

  q6: {
    title: 'Total material usage',
    description: 'Total actual material quantity installed for each flooring product across completed projects, including products that have never been installed.',
    sql: `SELECT p.product_id,
       p.name AS product,
       COALESCE(SUM(
         CASE
           WHEN o.status = 'completed' THEN om.actual_qty
           ELSE 0
         END
       ), 0) AS total_installed_sqft
FROM product p
LEFT JOIN order_material om ON om.product_id = p.product_id
LEFT JOIN orders o ON o.order_id = om.order_id
GROUP BY p.product_id, p.name
ORDER BY total_installed_sqft DESC, p.product_id`,
    bind: () => [],
  },

  q7: {
    title: 'Excess material usage',
    description: 'Completed projects where actual material usage was at least 10% greater than the estimated quantity.',
    sql: `SELECT o.order_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       p.name AS product,
       om.estimated_qty AS estimated_sqft,
       om.actual_qty AS actual_sqft,
       om.actual_qty - om.estimated_qty AS extra_sqft,
       ROUND(
         (om.actual_qty - om.estimated_qty)
         / om.estimated_qty * 100, 2
       ) AS percent_over_estimate,
       ROUND(
         (om.actual_qty - om.estimated_qty)
         * om.price_per_sqft, 2
       ) AS extra_cost
FROM order_material om
JOIN orders o ON o.order_id = om.order_id
JOIN product p ON p.product_id = om.product_id
JOIN client c ON c.client_id = o.client_id
WHERE o.status = 'completed'
  AND om.actual_qty >= om.estimated_qty * 1.10
ORDER BY percent_over_estimate DESC, o.order_id`,
    bind: () => [],
  },

  q8: {
    title: 'Overdue bills',
    description: 'Current unpaid or disputed bills that were issued more than seven days ago.',
    sumColumn: 'amount_due',
    sql: `SELECT b.bill_id,
       o.order_id,
       c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       c.email,
       b.version_no,
       b.issued_at,
       b.status,
       b.amount_due,
       DATEDIFF(NOW(), b.issued_at) AS days_since_issue,
       DATEDIFF(NOW(), b.issued_at) - 7 AS days_overdue
FROM bill b
JOIN orders o ON o.order_id = b.order_id
JOIN client c ON c.client_id = o.client_id
WHERE c.role = 'client'
  AND b.current_flag = 1
  AND b.status IN ('unpaid', 'disputed')
  AND DATEDIFF(NOW(), b.issued_at) > 7
ORDER BY days_overdue DESC, b.bill_id`,
    bind: () => [],
  },

  q9: {
    title: 'Clients with repeated overdue bills',
    description: 'Clients with at least two overdue bills who have never paid an overdue bill within seven days after it became overdue.',
    sql: `SELECT c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       c.email,
       COUNT(b.bill_id) AS overdue_bill_count,
       SUM(
         CASE
           WHEN b.status IN ('unpaid', 'disputed')
           THEN 1 ELSE 0
         END
       ) AS outstanding_overdue_bills,
       SUM(
         CASE
           WHEN b.status IN ('unpaid', 'disputed')
           THEN b.amount_due ELSE 0
         END
       ) AS outstanding_amount
FROM client c
JOIN orders o ON o.client_id = c.client_id
JOIN bill b ON b.order_id = o.order_id
LEFT JOIN payment p ON p.bill_id = b.bill_id
WHERE c.role = 'client'
  AND b.current_flag = 1
  AND (
    (
      b.status IN ('unpaid', 'disputed')
      AND DATEDIFF(NOW(), b.issued_at) > 7
    )
    OR
    (
      b.status = 'paid'
      AND DATEDIFF(p.paid_at, b.issued_at) > 7
    )
  )
  AND NOT EXISTS (
    SELECT 1
    FROM orders o2
    JOIN bill b2 ON b2.order_id = o2.order_id
    JOIN payment p2 ON p2.bill_id = b2.bill_id
    WHERE o2.client_id = c.client_id
      AND b2.current_flag = 1
      AND b2.status = 'paid'
      AND DATEDIFF(p2.paid_at, b2.issued_at) > 7
      AND DATEDIFF(p2.paid_at, b2.issued_at) <= 14
  )
GROUP BY c.client_id, c.first_name, c.last_name, c.email
HAVING COUNT(b.bill_id) >= 2
ORDER BY overdue_bill_count DESC, c.client_id`,
    bind: () => [],
  },

  q10: {
    title: 'Prompt-paying clients',
    description: 'Clients who have paid every current bill within 24 hours of issuance and have no outstanding bills.',
    sql: `SELECT c.client_id,
       CONCAT(c.first_name, ' ', c.last_name) AS client,
       c.email,
       COUNT(b.bill_id) AS paid_bill_count,
       SUM(p.amount) AS total_paid,
       ROUND(AVG(
         TIMESTAMPDIFF(SECOND, b.issued_at, p.paid_at)
         / 3600.0
       ), 2) AS average_payment_hours
FROM client c
JOIN orders o ON o.client_id = c.client_id
JOIN bill b ON b.order_id = o.order_id
JOIN payment p ON p.bill_id = b.bill_id
WHERE c.role = 'client'
  AND b.current_flag = 1
  AND b.status = 'paid'
  AND NOT EXISTS (
    SELECT 1
    FROM orders o2
    JOIN bill b2 ON b2.order_id = o2.order_id
    LEFT JOIN payment p2 ON p2.bill_id = b2.bill_id
    WHERE o2.client_id = c.client_id
      AND b2.current_flag = 1
      AND (
        b2.status <> 'paid'
        OR p2.payment_id IS NULL
        OR p2.paid_at > DATE_ADD(b2.issued_at, INTERVAL 24 HOUR)
        OR p2.paid_at < b2.issued_at
      )
  )
GROUP BY c.client_id, c.first_name, c.last_name, c.email
HAVING COUNT(b.bill_id) >= 1
ORDER BY average_payment_hours ASC, c.client_id`,
    bind: () => [],
  },
};