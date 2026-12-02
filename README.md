# Project 2 – Flooring Sales & Installation

## Required software
- Node.js 20+ (developed on Node 24)
- MySQL 8.0+

## Project structure
```
frontend/   React + Vite client (port 5173)
backend/    Node + Express API (port 5000)
db/         schema.sql, seed.sql
sql.txt     Dashboard queries 1–10
```

## Database setup
1. Start MySQL.
2. Run `db/schema.sql`, then `db/seed.sql` (MySQL Workbench or `mysql -u root -p < db/schema.sql`).
3. Copy `backend/.env.example` to `backend/.env` and set your MySQL password.

## Install & run
```bash
cd backend && npm install && npm run dev     # http://localhost:5000
cd frontend && npm install && npm run dev    # http://localhost:5173
```
Open http://localhost:5173.

## Test accounts
_TBD_

## Contributions
_TBD (partner contributions and hours worked together)_
