// Optional API-key auth, in-memory TTL cache and click analytics.
class TtlCache {
  constructor(ttlMs = 60000) { this.ttlMs = ttlMs; this.map = new Map(); }
  get(key) {
    const hit = this.map.get(key);
    if (!hit || Date.now() - hit.at > this.ttlMs) { this.map.delete(key); return null; }
    return hit.value;
  }
  set(key, value) { this.map.set(key, { value, at: Date.now() }); }
}
function requireApiKey(req, res, next) {
  const expected = process.env.API_KEY;
  if (!expected) return next(); // auth disabled unless API_KEY is set
  if (req.get('x-api-key') === expected) return next();
  return res.status(401).json({ error: 'Invalid or missing API key' });
}
function summariseClicks(history) {
  const byDay = {}; const byReferrer = {};
  for (const click of history || []) {
    const day = String(click.at || '').slice(0, 10) || 'unknown';
    byDay[day] = (byDay[day] || 0) + 1;
    const ref = click.referrer || 'direct';
    byReferrer[ref] = (byReferrer[ref] || 0) + 1;
  }
  return { total: (history || []).length, byDay, byReferrer };
}
module.exports = { TtlCache, requireApiKey, summariseClicks };
const crypto = require('crypto');
const b64 = (x) => Buffer.from(x).toString('base64url');
function hashPassword(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function verifyPassword(pw, stored) { const [salt, hash] = String(stored || '').split(':'); if (!salt || !hash) return false; const got = crypto.scryptSync(pw, salt, 64); return crypto.timingSafeEqual(got, Buffer.from(hash, 'hex')); }
function signToken(payload, secret, ttlSec = 604800) { const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })); const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })); const sig = crypto.createHmac('sha256', secret).update(head + '.' + body).digest('base64url'); return head + '.' + body + '.' + sig; }
function verifyToken(token, secret) { try { const [head, body, sig] = String(token || '').split('.'); const expSig = crypto.createHmac('sha256', secret).update(head + '.' + body).digest('base64url'); if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expSig))) return null; const data = JSON.parse(Buffer.from(body, 'base64url').toString()); return data.exp > Date.now() / 1000 ? data : null; } catch { return null; } }
function expiryFromDays(days) { if (days === '' || days == null) return null; const n = Number(days); return Number.isFinite(n) && n >= 0 ? new Date(Date.now() + Math.min(n, 365) * 86400000) : null; }
const isExpired = (doc, now = new Date()) => !!(doc && doc.expiresAt && new Date(doc.expiresAt) <= now);
const qrImageUrl = (text, size = 220) => 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&data=' + encodeURIComponent(text);
module.exports = { ...module.exports, hashPassword, verifyPassword, signToken, verifyToken, expiryFromDays, isExpired, qrImageUrl };
