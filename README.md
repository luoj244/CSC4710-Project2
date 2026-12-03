# Project 2: Flooring Sales and Installation

A website for contractor Anna Johnson. Clients register, request flooring work for one or more rooms
(with photos), negotiate quotes with Anna, and (once orders and billing are built) pay for finished
projects. Anna manages the product catalog and watches a dashboard of SQL reports.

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
Open **http://localhost:5173**. Anna's pages are under the **Requests** and **Dashboard** menu items;
a client's are under **My requests** and **New request**.

## 8. Test accounts
All demo accounts use the password **Admin123!**

| Role | Email | What to try |
|---|---|---|
| Anna Johnson (admin) | anna@flooring.test | quote requests, manage products, open the Dashboard |
| Client | maya.patel@example.com | two finished and paid projects |
| Client | carlos.rivera@example.com | a negotiated quote (counteroffer, then revised quote) |
| Client | devon.brooks@example.com | one open quote waiting for a decision; accept it to see dashboard queries 2 and 3 change |
| Client | ethan.wright@example.com | one request waiting for Anna's quote, one project in progress |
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
  revised quotes; see the Dashboard.
- **History is never overwritten.** A revised quote is a new version, and negotiation messages cannot
  be edited or deleted (enforced by the database).
- **Dashboard** (Anna only): each query is shown with its SQL and live results. Queries 1-5 are in
  `sql.txt`; change data on the site and press **Run again** to see the result change.
<!-- Justin: add orders, bills, disputes, payments and queries 6-10 to this list when merged -->

## 10. Contributions
**Jordan [LAST NAME]** ([ACCESS ID]), about [HOURS] hours:
- Authentication (registration, login, sessions, client and admin roles) and the product catalog
- Project request form: multiple rooms, live square footage, up to 5 photos, request list and detail pages
- Quotes and negotiation: quote builder with waste allowance and line items, counteroffers, accept, reject and cancel, full quote and message history
- Dashboard queries 1-5 and the demo data behind them
- E-R diagram, relational schema, project PDF and README

**Justin [LAST NAME]** ([ACCESS ID]), about [HOURS] hours:
- Orders created from accepted quotes, project completion and material tracking
- Bills, disputes, revised bills, payments and bill history
- Dashboard queries 6-10 and the demo data behind them
- Assembling sql.txt

**Together:**
- Database schema, design decisions and assumptions (docs/design-assumptions.md)
- Integration testing of the full flow and the demo video
