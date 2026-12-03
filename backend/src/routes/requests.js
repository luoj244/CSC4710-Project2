import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../db.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { httpError, withTransaction } from '../util.js';
import { getRequestForUser, assertOwner, assertNegotiable } from '../access.js';
import { reqStr, optStr, oneOf, reqDate, optDate, reqNum, optNum } from '../validate.js';

const router = Router();
router.use(requireLogin); // every route below needs a logged-in user

const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
const ROOM_TYPES = ['living_room', 'kitchen', 'bedroom', 'bathroom', 'hallway', 'basement', 'stairs', 'other'];
const PATTERNS = ['straight', 'diagonal', 'herringbone', 'other'];
const STATUSES = ['submitted', 'quoted', 'accepted', 'rejected', 'canceled'];
const MAX_ROOMS = 20;
const MAX_PHOTOS = 5;

// Anna has no requests of her own (queries 2 and 4 look at role = 'client'), so she can't create one.
function requireClientRole(req, res, next) {
  if (req.session.user.role !== 'client') return res.status(403).json({ error: 'Only clients can do that' });
  next();
}

function parseRoom(r, i) {
  const n = `Room ${i + 1}`;
  const room = {
    room_type: oneOf(r?.room_type, ROOM_TYPES, `${n} type`),
    room_label: optStr(r.room_label, `${n} name`, 60),
    product_id: Number(r.product_id),
    current_floor: optStr(r.current_floor, `${n} current floor`, 50),
    removal_required: r.removal_required ? 1 : 0,
    install_pattern: r.install_pattern ? oneOf(r.install_pattern, PATTERNS, `${n} install pattern`) : null,
    description: optStr(r.description, `${n} description`, 2000),
  };
  if (!Number.isInteger(room.product_id)) throw httpError(400, `${n}: choose a flooring product`);

  // The client gives either length x width or a total. When both dimensions are present the stored sqft
  // must equal length x width (a DB CHECK), so it is recomputed here and never taken from the form.
  const length = optNum(r.length_ft, `${n} length`, { min: 0.01, max: 9999 });
  const width = optNum(r.width_ft, `${n} width`, { min: 0.01, max: 9999 });
  if ((length === null) !== (width === null)) {
    throw httpError(400, `${n}: enter both length and width, or just the total square feet`);
  }
  if (length !== null) {
    room.length_ft = length;
    room.width_ft = width;
    room.sqft = Math.round(length * width * 100) / 100;
  } else {
    room.length_ft = room.width_ft = null;
    room.sqft = reqNum(r.sqft, `${n} square feet`, { min: 0.01, max: 99999 });
  }
  if (!(room.sqft >= 0.01)) throw httpError(400, `${n} is too small`);
  return room;
}

function parseRequest(b) {
  const start = reqDate(b.pref_start_date, 'Preferred start date');
  const end = optDate(b.pref_end_date, 'Preferred end date');
  if (end && end < start) throw httpError(400, 'Preferred end date cannot be before the start date');
  if (!Array.isArray(b.rooms) || !b.rooms.length) throw httpError(400, 'Add at least one room');
  if (b.rooms.length > MAX_ROOMS) throw httpError(400, `A request can have at most ${MAX_ROOMS} rooms`);
  return {
    service_address: reqStr(b.service_address, 'Service address', 200),
    pref_start_date: start,
    pref_end_date: end,
    budget: reqNum(b.budget, 'Budget', { min: 0, max: 99999999 }),
    notes: optStr(b.notes, 'Notes', 5000),
    rooms: b.rooms.map(parseRoom),
  };
}

// Request + all its rooms in one transaction; a request with no rooms must never exist.
router.post('/', requireClientRole, async (req, res) => {
  const d = parseRequest(req.body);
  const requestId = await withTransaction(async (conn) => {
    const ids = [...new Set(d.rooms.map((r) => r.product_id))];
    const [prods] = await conn.query('SELECT product_id FROM product WHERE is_active = TRUE AND product_id IN (?)', [ids]);
    if (prods.length !== ids.length) throw httpError(400, 'One of the chosen products is no longer available');

    const [r] = await conn.query(
      `INSERT INTO flooring_request (client_id, service_address, pref_start_date, pref_end_date, budget, notes)
       VALUES (?,?,?,?,?,?)`,
      [req.session.user.id, d.service_address, d.pref_start_date, d.pref_end_date, d.budget, d.notes]);
    for (const room of d.rooms) {
      await conn.query(
        `INSERT INTO request_room (request_id, room_type, room_label, length_ft, width_ft, sqft, product_id,
                                   current_floor, removal_required, install_pattern, description)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [r.insertId, room.room_type, room.room_label, room.length_ft, room.width_ft, room.sqft, room.product_id,
          room.current_floor, room.removal_required, room.install_pattern, room.description]);
    }
    return r.insertId;
  });
  res.status(201).json({ request_id: requestId });
});

// Clients see only their own requests; Anna sees all, optionally filtered by ?status=.
router.get('/', async (req, res) => {
  const { user } = req.session;
  const where = [];
  const params = [];
  if (user.role !== 'admin') { where.push('r.client_id = ?'); params.push(user.id); }
  if (req.query.status) {
    where.push('r.status = ?');
    params.push(oneOf(req.query.status, STATUSES, 'Status'));
  }
  const [rows] = await pool.query(
    `SELECT r.request_id, r.status, r.service_address, r.pref_start_date, r.pref_end_date, r.budget, r.created_at,
            CONCAT(c.first_name, ' ', c.last_name) AS client_name,
            a.room_count, a.total_sqft,
            EXISTS (SELECT 1 FROM quote q WHERE q.request_id = r.request_id AND q.status = 'open') AS has_open_quote
     FROM flooring_request r
     JOIN client c ON c.client_id = r.client_id
     JOIN v_request_area a ON a.request_id = r.request_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY r.created_at DESC, r.request_id DESC`, params);
  res.json({ requests: rows.map((r) => ({ ...r, has_open_quote: !!r.has_open_quote })) });
});

router.get('/:id', async (req, res) => {
  const request = await getRequestForUser(pool, req.params.id, req.session.user);
  const [[client]] = await pool.query(
    `SELECT CONCAT(first_name, ' ', last_name) AS client_name, email, phone FROM client WHERE client_id = ?`,
    [request.client_id]);
  const [rooms] = await pool.query(
    `SELECT rr.*, p.name AS product_name FROM request_room rr
     JOIN product p ON p.product_id = rr.product_id WHERE rr.request_id = ? ORDER BY rr.room_id`, [request.request_id]);
  const [photos] = await pool.query(
    'SELECT photo_id, file_path, uploaded_at FROM request_photo WHERE request_id = ? ORDER BY photo_id', [request.request_id]);
  const total_sqft = rooms.reduce((sum, r) => sum + r.sqft, 0);
  res.json({ request: { ...request, ...client, total_sqft: Math.round(total_sqft * 100) / 100 }, rooms, photos });
});

// ---------------------------------------------------------------- photos
// Only these types are accepted, and the stored extension comes from the checked MIME type, never from the
// uploaded file name. Files get random names, so /uploads URLs can't be guessed.
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_PHOTOS },
  fileFilter: (req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(httpError(400, 'Only JPEG, PNG, WebP or GIF images are allowed')),
});

// Multer reports its own limit errors without an HTTP status, which would surface as a 500.
function uploadPhotos(req, res, next) {
  upload.array('photos', MAX_PHOTOS)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(httpError(400, 'Each photo must be 5 MB or smaller'));
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
      return next(httpError(400, `You can upload at most ${MAX_PHOTOS} photos`));
    }
    next(err);
  });
}

const removeFile = (name) => fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(name))).catch(() => {});

router.post('/:id/photos', requireClientRole, uploadPhotos, async (req, res) => {
  const files = req.files || [];
  try {
    if (!files.length) throw httpError(400, 'Choose at least one photo');
    await withTransaction(async (conn) => {
      const request = await getRequestForUser(conn, req.params.id, req.session.user, { lock: true });
      assertOwner(request, req.session.user);
      assertNegotiable(request);
      // The trigger also enforces 5, but counting first gives a readable message. The request-row lock
      // above stops two simultaneous uploads from both passing this check.
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM request_photo WHERE request_id = ?', [request.request_id]);
      if (n + files.length > MAX_PHOTOS) {
        throw httpError(400, `A request can have at most ${MAX_PHOTOS} photos (this one already has ${n})`);
      }
      for (const f of files) {
        await conn.query('INSERT INTO request_photo (request_id, file_path) VALUES (?, ?)',
          [request.request_id, `/uploads/${f.filename}`]);
      }
    });
    res.status(201).json({ ok: true });
  } catch (err) {
    // multer already wrote the files before this handler ran; don't leave orphans behind.
    await Promise.all(files.map((f) => removeFile(f.filename)));
    throw err;
  }
});

router.delete('/:id/photos/:photoId', requireClientRole, async (req, res) => {
  const filePath = await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.id, req.session.user, { lock: true });
    assertOwner(request, req.session.user);
    assertNegotiable(request);
    const [[photo]] = await conn.query('SELECT file_path FROM request_photo WHERE photo_id = ? AND request_id = ?',
      [req.params.photoId, request.request_id]);
    if (!photo) throw httpError(404, 'Photo not found');
    await conn.query('DELETE FROM request_photo WHERE photo_id = ?', [req.params.photoId]);
    return photo.file_path;
  });
  await removeFile(filePath); // after commit: had the delete rolled back, the file would have to stay
  res.json({ ok: true });
});

// ---------------------------------------------------------------- ending a request
// A request that is withdrawn or turned down also withdraws its open quote, so nothing stays "open"
// on a closed request. The quote row only gets a new status; its amounts stay as history.
async function closeRequest(conn, request, { status, rejectReason = null, senderRole, msgType, message }) {
  await conn.query(
    `UPDATE quote SET status = 'canceled', responded_at = NOW() WHERE request_id = ? AND status = 'open'`,
    [request.request_id]);
  await conn.query('UPDATE flooring_request SET status = ?, reject_reason = ? WHERE request_id = ?',
    [status, rejectReason, request.request_id]);
  await conn.query(
    'INSERT INTO negotiation_message (request_id, sender_role, msg_type, message) VALUES (?,?,?,?)',
    [request.request_id, senderRole, msgType, message]);
}

router.post('/:id/cancel', requireClientRole, async (req, res) => {
  await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.id, req.session.user, { lock: true });
    assertOwner(request, req.session.user);
    assertNegotiable(request);
    await closeRequest(conn, request, {
      status: 'canceled', senderRole: 'client', msgType: 'cancellation',
      message: optStr(req.body.message, 'Message', 2000) || 'The client canceled this request.',
    });
  });
  res.json({ ok: true });
});

// Anna must explain a rejection; the reason is stored on the request and also kept in the history.
router.post('/:id/reject', requireAdmin, async (req, res) => {
  const reason = reqStr(req.body.reason, 'An explanation', 2000);
  await withTransaction(async (conn) => {
    const request = await getRequestForUser(conn, req.params.id, req.session.user, { lock: true });
    assertNegotiable(request);
    await closeRequest(conn, request, {
      status: 'rejected', rejectReason: reason, senderRole: 'anna', msgType: 'rejection', message: reason,
    });
  });
  res.json({ ok: true });
});

export default router;
