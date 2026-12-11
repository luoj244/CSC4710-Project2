import express from 'express';
import cors from 'cors';
import session from 'express-session';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import requestsRouter from './routes/requests.js';
import quotesRouter from './routes/quotes.js';
import dashboardRouter from './routes/dashboard.js';
import ordersRouter from './routes/orders.js';
import billsRouter from './routes/bills.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// credentials:true is required for the session cookie to cross origins, and it forbids
// origin '*', so CLIENT_ORIGIN must be the exact frontend URL.
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev_secret',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 },
  })
);

// nosniff: browsers must treat these files strictly as the image type they were saved as.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));

// Uncomment each stub as its route file is written.
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/requests', requestsRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/bills', billsRouter);
app.use('/api/dashboard', dashboardRouter);

// Last in the chain. 4xx errors are expected user mistakes, so only 5xx get logged, and
// 5xx messages are replaced so SQL or stack details never reach the browser.
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
