# Jordan: to-do list

**You own:** auth, product catalog, request form, quotes, negotiation, quote history, dashboard queries **1-5**.
**Justin owns:** orders, bills, disputes, payment, bill history, queries 6-10 (see [TODO-justin.md](TODO-justin.md)).

Read [design-assumptions.md](design-assumptions.md) and [db/schema.sql](../db/schema.sql) first. `[x]` = done, `[ ]` = to do.

## Setup
- [ ] `git pull`, then work on your own branch (`feature/<name>`); PR to `main`; Justin reviews.
- [ ] `cd backend && npm install && cp .env.example .env`, then set `DB_PASSWORD`. `cd ../frontend && npm install`.
- [ ] In MySQL Workbench run `db/schema.sql`, then `db/seed.sql`. Re-run both after pulling a schema change.
- [ ] `npm run dev` in both folders. Log in as Anna: **anna@flooring.test / Admin123!**
- [ ] Keep an hours log (date, hours, what). The README needs it.

## Conventions (already in the code)
- Routes live in `backend/src/routes/<name>.js`, mounted in `server.js` (commented stubs for `requests`, `quotes`, `dashboard` are there).
- Errors: `throw httpError(400, 'message')`. Express 5 forwards thrown errors from async handlers. Translate DB errors with `dbErrorToHttp` (see `util.js`).
- Auth: `requireLogin`, `requireAdmin` from `middleware/auth.js`. `req.session.user` is `{ id, role, name }`; `id` is `client.client_id`.
- A client may only see their own rows: always filter by `req.session.user.id` in client routes. Anna sees everything.
- Frontend: `api.get/post/put/patch` from `src/api.js`; pages in `src/pages/`; routes in `App.jsx` wrapped in `<ProtectedRoute>` or `<ProtectedRoute role="admin">`; nav links in `Navbar.jsx` (marked spots). Copy the patterns in `routes/products.js` and `pages/Products.jsx`.
- **Never UPDATE amounts on `quote` rows.** A counter-quote is a new row with `version_no + 1` (triggers block edits). Message tables are append-only.
- Use a transaction (`pool.getConnection()` + `beginTransaction`) whenever you write more than one table.
- Schema change? Tell Justin first, edit `db/schema.sql`, both re-run it.

## Hand-off to Justin: quote accepted -> order
Your accept-quote route marks the quote `accepted` and the request `accepted`, then calls a function **Justin** writes, inside your transaction:

```js
// backend/src/services/orders.js (Justin)
export async function createOrderFromQuote(conn, quoteId) { ... }
```
It creates the `orders`, `order_room` and `order_material` rows from the accepted quote. Agree on the details with Justin before you wire it up. Until his function exists, stub it and keep going.

---

## Done
- [x] Schema, E-R assumptions draft, project scaffold
- [x] Register / login / logout, sessions, role guard (`routes/auth.js`, `AuthContext.jsx`)
- [x] Product catalog: browse and filter for everyone; Anna adds, edits, retires (`routes/products.js`, `pages/Products.jsx`)
- [x] Seed: Anna's admin account and sample products

## 1. Request form
- [x] `POST /api/requests`: client, service address, preferred date or range, budget, notes, and **1+ rooms** in one transaction
- [x] Each room: type, label, length x width **or** total sq ft (store `sqft`; DB checks it equals L x W), desired product, current floor, removal required, install pattern, description
- [x] Dynamic form: add/remove room rows, product dropdown (active products only), live sq ft per room and total
- [x] Photo upload with `multer` to `backend/uploads/`: max 5 per request (DB trigger enforces; also check in the route), images only, size limit; show thumbnails
- [x] Client "My requests" list and detail; client can cancel a request that is still `submitted`/`quoted`
- [x] Anna "Requests" list (filter by status) and detail (rooms, photos, notes, total sq ft from `v_request_area`)

## 2. Quotes and negotiation
You build the screens for both Anna and the client; "Anna:" and "Client:" say which user sees each one.
- [x] Anna: reject a request **with an explanation** (`reject_reason` + a `negotiation_message`)
- [x] Anna: quote builder. Waste % (5/10/15 or custom); per-room material quantity = sq ft x (1 + waste%), e.g. 500 -> 550; material cost = quantity x unit price; line items for removal, labor, underlayment, trim, stairs, delivery, other, discounts; proposed install date/window; note. Totals must match (material + labor + other = total; DB checks it)
- [x] Creating a quote = insert `quote` + `quote_item`s + a `negotiation_message`; mark the previous open quote `superseded` first (one open quote per request, enforced by a unique key)
- [x] Client on an open quote: **accept** (transaction: quote + request `accepted`, `responded_at`, call `createOrderFromQuote`), **reject**, **cancel**, or **counter** (`counterproposal` message with optional budget / date) -> Anna responds with a new quote
- [x] Quote history page for client and Anna: every quote version with items, plus all messages in time order (nothing overwritten)

## 3. Dashboard queries 1-5 (Anna-only page)
Put each query in `backend/src/queries/dashboard.js` as a named SQL string, expose `GET /api/dashboard/q1` ... `q5`, and show the SQL text next to the results (handy for the video). Justin adds q6-q10 to the same page.

| # | Query | Hints |
|---|---|---|
| 1 | Best customers | Completed **and paid** projects; client name, number of projects, total paid; order by total desc |
| 2 | Window shoppers | `COUNT(requests) >= 3` and no accepted quote ever (`NOT EXISTS`) |
| 3 | Month's sales | Accepted quotes where `responded_at` is in the user-chosen month and year (use a date range, not `MONTH()`, so it can use the index) |
| 4 | Registered but inactive | `role='client'` with no request (`LEFT JOIN ... IS NULL`) |
| 5 | Largest project | Completed orders with the max total `order_room.sqft`; return **all ties** (compare against `MAX` in a subquery) |
- [x] Each query returns rows on the seed data **and** a website action changes the result

## 4. Your share of the team tasks
**Seed data** (`db/seed.sql`, section 3), all with **backdated timestamps** (explicit `quoted_at`, `responded_at`...). Every query needs a *before* result with rows and an *after* result that changes through the website.
- [x] Insert the 6-8 shared clients first (same bcrypt hash as Anna, test password `Admin123!`) and **tell Justin their ids** (done: clients 2-8 in seed.sql 3a; tell Justin that 6 = Liam and 7 = Sofia are his)
- [x] For queries 1-5: a client with 3+ requests and no accepted quote; a registered client with no requests; accepted quotes in a known month; completed and paid projects for the best-customers list; two completed projects tied for the largest area (Justin supplies the orders/bills those rely on, so coordinate) (done in seed.sql 3a, including orders 1-4 and 3 paid bills; Justin extends)

**Docs and submission**
- [x] **E-R diagram** drawn as two pages: `docs/er/er-overview.pdf` (keys only, easy to read) and `docs/er/er-diagram.pdf` (all attributes); the generator script was removed. Checked against `db/schema.sql` by script. **Still to do: confirm the notation matches class, then Justin reviews it**
- [ ] **Project PDF** (later, after Justin merges to main): title page, the two E-R PDFs in `docs/er/`, design assumptions, relational schema (from `db/schema.sql`). Fill in last names, Access IDs and video URL. Justin reviews it
- [x] **README** written. **Still to do: the ZIP** (source without node_modules, `sql.txt`, DB scripts, README)
- [ ] README contributions section (section 10): **fill in last names, Access IDs and both hours totals; Justin confirms his list**
- [x] Queries 1-5 are already in `sql.txt`
- [ ] **Honors (optional):** user's manual (client and Anna), served from the website (e.g. `/manual`)

**Testing and video**
- [ ] Integration test **together with Justin**: client registers -> request -> quote -> counter -> accept -> order -> complete -> bill -> dispute -> revise -> pay, then every dashboard query
- [ ] Demo video: both of you speak. You demo requests, quotes, negotiation and queries 1-5. For each query: show the result, explain why it's right, change data through the website, rerun, explain the change (before and after must both have rows)

## Definition of done (every task)
Works through the website (no manual SQL), validates input, shows a clear error message, is covered by seed data, and has been reviewed by Justin in a PR.
