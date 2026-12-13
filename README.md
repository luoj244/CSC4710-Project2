# Project 2: Flooring Sales and Installation

A website for contractor Anna Johnson. Clients register, request flooring work for one or more rooms
(with photos), negotiate quotes with Anna, track installation orders, dispute bills, and pay for
finished projects. Anna manages the product catalog, installation progress, material usage,
billing, and a dashboard of ten SQL reports.

## 1. Required software
| Software | Version | Notes |
|---|---|---|
| Node.js | 20 or newer (built on 24) | includes npm |
| MySQL Server | 8.0 or newer | tested on 8.0.46 |
| A web browser | any current one | Chrome, Edge or Firefox |
| MySQL Workbench | optional | easiest way to run the `.sql` files on Windows |

## 2. Project structure
```
frontend/   React + Vite client (http://localhost:5173)
backend/    Node + Express API (http://localhost:5000); backend/uploads/ holds request photos
db/         schema.sql (tables, view, triggers), seed.sql (demo data)
sql.txt     The dashboard queries, labeled Query 1 .. Query 10
docs/       design notes, E-R diagram, TODO lists, submission build script
```

## 3. Database configuration
1. Start MySQL and note the password of a user that may create databases (for example `root`).
2. Copy `backend/.env.example` to `backend/.env` and edit it:

| Variable | Meaning | Default |
|---|---|---|
| `DB_HOST`, `DB_PORT` | where MySQL runs | `localhost`, `3306` |
| `DB_USER`, `DB_PASSWORD` | MySQL login | `root`, **set this** |
| `DB_NAME` | database to use | `flooring_db` |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | needed when MySQL 8 uses `caching_sha2_password` without TLS; local use only | `true` |
| `SESSION_SECRET` | signs the login cookie; use any long random text | `change_me` |
| `CLIENT_ORIGIN` | exact address of the frontend | `http://localhost:5173` |
| `PORT` | API port | `5000` |

## 4. Install
```bash
cd backend  && npm install
cd ../frontend && npm install
```

## 5. Initialize the database
Run **both** scripts, in this order. `schema.sql` drops and recreates `flooring_db`, so running it
again resets everything to the demo data.

- **MySQL Workbench:** open a connection, open `db/schema.sql`, press the lightning bolt (run all),
  then do the same for `db/seed.sql`.
- **Command line:**
  ```bash
  mysql -u root -p < db/schema.sql
  mysql -u root -p < db/seed.sql
  ```

## 6. Start
Use two terminals:
```bash
cd backend  && npm run dev      # API on http://localhost:5000
cd frontend && npm run dev      # website on http://localhost:5173
```
Check the API: http://localhost:5000/api/health should show `"db":"connected"`.

## 7. Access
Open **http://localhost:5173**. Anna's pages are under the **Requests**, **Orders**,
**Bills**, and **Dashboard** menu items. A client's pages are under **My requests**,
**New request**, **My orders**, and **My bills**.

## 8. Test accounts
All demo accounts use the password **Admin123!**

| Role | Email | What to try |
|---|---|---|
| Anna Johnson (admin) | anna@flooring.test | quote requests, manage products, open the Dashboard |
| Client | maya.patel@example.com | two finished and paid projects |
| Client | carlos.rivera@example.com | a negotiated quote (counteroffer, then revised quote) |
| Client | devon.brooks@example.com | one open quote waiting for a decision; accept it to see dashboard queries 2 and 3 change |
| Client | ethan.wright@example.com | one request awaiting a quote, one project in progress, and one promptly paid bill (query 10) |
| Client | liam.oconnor@example.com | two overdue bills, including one outstanding bill (queries 7, 8 and 9) |
| Client | sofia.alvarez@example.com | one outstanding overdue bill and one previously overdue bill paid within the grace period (queries 8 and 9) |
| Client | hannah.kim@example.com | registered, no requests yet (dashboard query 4) |
| New client | register at `/register` | any card number of 13-19 digits works, e.g. `4111 1111 1111 1111` |

Only the card brand and last four digits are stored. Payments are simulated.

## 9. What the site does
- **Everyone:** browse and filter the product catalog.
- **Clients:** register, submit a request with several rooms (length x width or total square feet,
  desired product, removal, pattern) and up to 5 photos; follow Anna's quotes; accept, reject or
  counter a quote; cancel a request before it is accepted.
- **Anna:** add, edit and retire products; read every request; reject a request with an explanation;
  build quotes (waste allowance, material per room, labor and other lines, discounts) and send
  revised quotes.
- **Orders:** accepted quotes automatically create installation orders. Anna can start, complete,
  or cancel eligible orders, record installation and completion dates, enter completion notes,
  and record actual material quantities.
- **Billing:** Anna can generate itemized bills for completed orders using actual material usage
  and agreed installation charges. Additional charges, discounts, and credits can be included.
- **Disputes:** clients can dispute their outstanding bills. Anna can respond with an explanation
  or issue a revised bill with adjusted charges.
- **Payments:** clients can pay their current outstanding bills using their registered card.
  Payments are simulated, and duplicate payments are prevented.
- **Bill history:** clients and Anna can view previous bill versions, itemized charges,
  dispute messages, payment records, and receipts.
- **History is never overwritten.** Revised quotes and bills create new versions.
  Negotiation and billing messages cannot be edited or deleted.
- **Access control:** clients can only access their own orders and bills.
  Administrative actions are restricted to Anna.
- **Dashboard** (Anna only): all ten queries are shown with their SQL and live results.
  Queries 1-10 are included in `sql.txt`. Change data on the site and press
  **Run again** to see the result change.

### Dashboard queries

| Query | Description |
|---|---|
| 1 | Best customers |
| 2 | Window shoppers |
| 3 | Month's sales |
| 4 | Registered but inactive clients |
| 5 | Largest completed project |
| 6 | Total actual material usage by product |
| 7 | Projects using at least 10% more material than estimated |
| 8 | Outstanding overdue bills |
| 9 | Clients with repeated overdue bills |
| 10 | Clients who pay every current bill within 24 hours |

The seed data provides demonstration records for all ten dashboard queries.
Overdue bills are measured using calendar days, while prompt payments are measured
using an exact 24-hour interval. Superseded bill versions are excluded from
current billing reports.

## 10. Contributions
**Jordan Luong** (hp3350), about 32 hours:
- Authentication (registration, login, sessions, client and admin roles) and the product catalog
- Project request form: multiple rooms, live square footage, up to 5 photos, request list and detail pages
- Quotes and negotiation: quote builder with waste allowance and line items, counteroffers, accept, reject and cancel, full quote and message history
- Dashboard queries 1-5 and the demo data behind them
- E-R diagram, relational schema, project PDF and README

**Justin Tran** (ho5787), about 32 hours:
- Order management API and frontend pages
- Installation status management, completion dates, notes, and actual material tracking
- Itemized bill generation using actual material costs
- Bill disputes, administrative responses, and revised bill versions
- Simulated payments, payment receipts, and bill history
- Client ownership validation and administrative access control
- Dashboard queries 6-10 and supporting demonstration seed data
- Backend API testing, frontend workflow testing, and fresh database initialization testing
- Completing sql.txt and updating README documentation

**Together**, about 5 hours working together:
- Database schema, design decisions and assumptions (docs/design-assumptions.md)
- Integration testing of the full flow and the demo video