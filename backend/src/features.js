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
