# Justin: to-do list

**You own:** orders, billing, disputes, payments, bill history, dashboard queries **6-10**.
**Jordan owns:** auth, products, request form, quotes, negotiation, queries 1-5 (see [TODO-jordan.md](TODO-jordan.md)).

Read [design-assumptions.md](design-assumptions.md) and [db/schema.sql](../db/schema.sql) first. `[x]` = done, `[ ]` = to do.

## Setup
- [ ] `git pull`, then `git checkout -b feature/orders-and-bills` (one branch per feature; PR to `main`; Jordan reviews).
- [ ] `cd backend && npm install && cp .env.example .env`, then set `DB_PASSWORD`. `cd ../frontend && npm install`.
- [ ] In MySQL Workbench run `db/schema.sql`, then `db/seed.sql`. Re-run both after pulling a schema change.
- [ ] `npm run dev` in both folders. Log in as Anna: **anna@flooring.test / Admin123!**
- [ ] Keep an hours log (date, hours, what). The README needs it.

## Conventions (already in the code)
- Routes live in `backend/src/routes/<name>.js`, mounted in `server.js` (commented stubs for `orders`, `bills`, `dashboard` are there).
- Errors: `throw httpError(400, 'message')`. Express 5 forwards thrown errors from async handlers. Translate DB errors with `dbErrorToHttp` (see `util.js`).
- Auth: `requireLogin`, `requireAdmin` from `middleware/auth.js`. `req.session.user` is `{ id, role, name }`; `id` is `client.client_id`.
- A client may only see their own rows: always filter by `req.session.user.id` in client routes. Anna sees everything.
- Frontend: `api.get/post/put/patch` from `src/api.js`; pages in `src/pages/`; routes in `App.jsx` wrapped in `<ProtectedRoute>` or `<ProtectedRoute role="admin">`; nav links in `Navbar.jsx` (marked spots). Copy the patterns in `routes/products.js` and `pages/Products.jsx`.
- **Never UPDATE amounts on `bill` rows.** A revision is a new row with `version_no + 1` (triggers block edits). Message tables are append-only.
- Use a transaction (`pool.getConnection()` + `beginTransaction`) whenever you write more than one table.
- Schema change? Tell Jordan first, edit `db/schema.sql`, both re-run it.

## Hand-off from Jordan: quote accepted -> order
When a client accepts a quote, Jordan's route marks the quote `accepted` and the request `accepted`, then calls a function **you** write, inside his transaction:

```js
// backend/src/services/orders.js
export async function createOrderFromQuote(conn, quoteId) { ... }
```
It inserts, in the same transaction:
- `orders` (status `scheduled`; snapshot `service_address` from the request, `agreed_price` = quote `total_price`, `scheduled_start`/`scheduled_end` = quote `proposed_start`/`proposed_end`)
- `order_room`: one row per room in the quote (the room's agreed `product_id` and `sqft`)
- `order_material`: one row per product, `estimated_qty` = sum of that product's `material` quote-item quantities (already includes waste), `price_per_sqft` = the item's `unit_price`

Until Jordan's quote code lands, test it with hand-inserted quote rows.

---

## 1. Orders (Anna manages, client views)
- [ ] `createOrderFromQuote` (above)
- [ ] `GET /api/orders` (client: own; Anna: all, filter by status), `GET /api/orders/:id` (rooms, materials, linked quote, bills)
- [ ] Anna: status `scheduled -> in_progress -> completed | canceled`
- [ ] Anna: record `actual_install_date`, `completion_date`, `completion_notes`, and `order_material.actual_qty` per product (completion form)
- [ ] Rules: completing needs `completion_date`; completed/canceled orders are locked; cancel blocked if a bill is already paid
- [ ] Pages: client "My orders" list and detail; Anna "Orders" list and "Complete project" form

## 2. Bills, disputes, payment
- [ ] Anna generates a bill for a **completed** order: `POST /api/orders/:id/bills` creates `bill` version 1 plus `bill_item`s
  - Pre-fill from the order (materials at `actual_qty x price_per_sqft`, labor etc.); Anna can add or edit lines (extra material, subfloor repair, extra labor, upgrades, discounts, credits)
  - `amount_due` must equal the sum of the lines (the DB can't check this; you must)
- [ ] Client views a bill with its line items
- [ ] **Dispute:** client enters a note -> insert `bill_message` (`dispute`), bill `status = 'disputed'`
- [ ] **Anna responds:** explain the charge (message only), adjust, discount/credit, or **revise**
  - Revise = one transaction: set the old bill `superseded`, insert a new `bill` with `version_no + 1` and a new `issued_at`, copied and edited items, and a `revision` message (supersede the old one first, because only one non-superseded bill per order is allowed)
- [ ] **Pay:** client pays the current bill with the card on file -> insert `payment` (`amount` = `amount_due`, `card_last4` from the client's card), bill `status='paid'`. Only the owner, only an `unpaid` or `disputed` current bill, only once
- [ ] **History:** `GET /api/orders/:id/bill-history` (all versions, items, messages in time order) and a page for client and Anna
- [ ] Pages: client "My bills" (pay / dispute), Anna "Bills" (generate / revise / respond), history timeline

## 3. Dashboard queries 6-10 (Anna-only page)
Put each query in `backend/src/queries/dashboard.js` as a named SQL string, expose `GET /api/dashboard/q6` ... `q10`, and show the SQL text next to the results (handy for the video). Jordan builds the dashboard page for q1-q5; add yours to it.

| # | Query | Hints / things to get right |
|---|---|---|
| 6 | Most popular materials | `LEFT JOIN` so never-installed products show 0; `COALESCE(SUM(actual_qty),0)` over **completed** orders; order by total desc |
| 7 | Material cost analysis | Completed orders where `actual_qty >= estimated_qty * 1.10`; show client, product, estimated, actual, `(actual-estimated)/estimated*100`, extra cost = `(actual-estimated) * price_per_sqft` |
| 8 | Overdue bills | Current bills (not `superseded`, not `paid`) with `DATEDIFF(NOW(), issued_at) > 7`; client, bill id, date, `amount_due`, days outstanding |
| 9 | Problem customers | Clients with >= 2 overdue bills (paid after day 7 or still unpaid past day 7) and **no** bill paid within 7 days after becoming overdue (<= 14 days after `issued_at`). Careful `NOT EXISTS`; write the definition in the query comment |
| 10 | Excellent customers | >= 1 paid bill, **every** bill paid within 24 h of `issued_at` (`HAVING MAX(TIMESTAMPDIFF(HOUR, ...)) <= 24`, and no unpaid bills); show bill count, total paid, average payment time |
- [ ] Each query returns rows on the seed data **and** a website action changes the result (e.g. pay an overdue bill -> gone from 8; Anna enters a higher `actual_qty` -> appears in 7)

## 4. Your share of the team tasks
**Seed data** (`db/seed.sql`, section 3), all with **backdated timestamps** (explicit `issued_at`, `paid_at`...). Every query needs a *before* result with rows and an *after* result that changes through the website.
- [ ] Wait for Jordan's 6-8 shared clients (he'll tell you their ids), then add orders, bills and payments for them
- [ ] For queries 6-10: a product never installed; an order with `actual_qty` >= 10% over estimate; bills unpaid > 7 days; a client with 2+ late bills paid late; a client who always pays within 24 h; a disputed bill with a revised version

**Docs and submission**
- [ ] Review Jordan's **E-R diagram** against `db/schema.sql` (every table, key, FK and participation constraint) before it goes in the PDF
- [ ] **`sql.txt`**: assemble Jordan's queries 1-5 plus your 6-10, each labeled `-- Query N`
- [ ] README contributions section, with Jordan: what each of you built, and your combined hours from the hours logs
- [ ] Review Jordan's project PDF (title page, E-R diagram, relational schema, video URL) before it's submitted
- [ ] **Honors (optional):** deploy to the internet, and write the developer's manual (architecture, schema, API list, security, extension ideas)

**Testing and video**
- [ ] Integration test **together with Jordan**: client registers -> request -> quote -> counter -> accept -> order -> complete -> bill -> dispute -> revise -> pay, then every dashboard query
- [ ] Demo video: both of you speak. You demo orders, bills, disputes, payments and queries 6-10. For each query: show the result, explain why it's right, change data through the website, rerun, explain the change (before and after must both have rows)

## Definition of done (every task)
Works through the website (no manual SQL), validates input, shows a clear error message, is covered by seed data, and has been reviewed by Jordan in a PR.
