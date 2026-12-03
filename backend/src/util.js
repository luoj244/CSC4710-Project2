import pool from "./db.js";

// Throw this from a route; the error handler in server.js turns it into { error } JSON.
export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// Use in a catch around an INSERT/UPDATE so constraint violations become 4xx instead of 500.
// `overrides` lets one route word a code its own way, e.g. a duplicate email vs. a duplicate quote version.
// Anything unrecognized is returned unchanged and ends up as a 500.
export function dbErrorToHttp(err, overrides = {}) {
  if (overrides[err.code]) return httpError(409, overrides[err.code]);
  if (err.code === 'ER_DUP_ENTRY') return httpError(409, 'That record already exists');
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    const m = /constraint '([^']+)'/.exec(err.sqlMessage || '');
    return httpError(400, `Invalid value (failed check ${m ? m[1] : 'constraint'})`);
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return httpError(400, 'Referenced record does not exist');
  if (err.code === 'ER_ROW_IS_REFERENCED_2') return httpError(409, 'Record is in use and cannot be removed');
  // Raised by our own triggers (5-photo limit, frozen quote/bill amounts), so the text is safe to show.
  if (err.code === 'ER_SIGNAL_EXCEPTION') return httpError(400, err.sqlMessage);
  return err;
}

// Runs fn(conn) inside one transaction: commit on success, rollback on any error. Use it whenever a
// route writes more than one table (a half-written quote or order would corrupt the history).
// DB errors are translated here, so callers just let them propagate.
export async function withTransaction(fn, overrides) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw dbErrorToHttp(err, overrides);
  } finally {
    conn.release();
  }
}
