import { httpError } from './util.js';

// Small input checkers. Each throws a 400 with a message the form can show as-is.
// The DB CHECK constraints remain the backstop; these exist for friendly wording.

export function reqStr(v, label, max) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s) throw httpError(400, `${label} is required`);
  if (s.length > max) throw httpError(400, `${label} must be at most ${max} characters`);
  return s;
}

export function optStr(v, label, max) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  return reqStr(String(v), label, max);
}

export function oneOf(v, allowed, label) {
  if (!allowed.includes(v)) throw httpError(400, `${label} is not valid`);
  return v;
}

// Accepts only real calendar dates written YYYY-MM-DD (rejects 2026-02-31).
export function reqDate(v, label) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v ?? ''));
  const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!d || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
    throw httpError(400, `${label} must be a valid date (YYYY-MM-DD)`);
  }
  return String(v);
}

export function optDate(v, label) {
  return v === undefined || v === null || v === '' ? null : reqDate(v, label);
}

// min/max are inclusive. Blank strings count as missing, not as 0.
export function reqNum(v, label, { min = -Infinity, max = 99999999 } = {}) {
  if (v === undefined || v === null || String(v).trim() === '') throw httpError(400, `${label} is required`);
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw httpError(400, `${label} must be a number between ${min} and ${max}`);
  }
  return n;
}

export function optNum(v, label, opts) {
  return v === undefined || v === null || String(v).trim() === '' ? null : reqNum(v, label, opts);
}
