import { httpError } from './util.js';

// Loads a request the user is allowed to see: their own, or any if they are Anna. Others get a 404
// (not 403) so ids of other clients' requests can't be probed. Pass lock:true inside a transaction
// to take a row lock: every quote/negotiation change goes through this, so they happen one at a time.
export async function getRequestForUser(db, requestId, user, { lock = false } = {}) {
  const [rows] = await db.query(
    `SELECT * FROM flooring_request WHERE request_id = ?${lock ? ' FOR UPDATE' : ''}`, [requestId]);
  const r = rows[0];
  if (!r || (user.role !== 'admin' && r.client_id !== user.id)) throw httpError(404, 'Request not found');
  return r;
}

// Only clients (not Anna) own requests, so actions like "accept" or "cancel" check this.
export function assertOwner(request, user) {
  if (request.client_id !== user.id) throw httpError(403, 'Only the client who made this request can do that');
}

export const OPEN_STATUSES = ['submitted', 'quoted'];

// Negotiation only makes sense while the request is still undecided.
export function assertNegotiable(request) {
  if (!OPEN_STATUSES.includes(request.status)) {
    throw httpError(409, `This request is already ${request.status}`);
  }
}
