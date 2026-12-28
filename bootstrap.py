import os
FEATURES = r'''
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
'''
TEST = r'''
const test = require('node:test');
const assert = require('node:assert');
const { TtlCache, requireApiKey, summariseClicks } = require('../src/features');
test('cache expires entries', async () => {
  const cache = new TtlCache(10);
  cache.set('a', 1);
  assert.strictEqual(cache.get('a'), 1);
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(cache.get('a'), null);
});
test('api key auth', () => {
  process.env.API_KEY = 'secret';
  let status = 0;
  const res = { status(c) { status = c; return { json() {} }; } };
  requireApiKey({ get: () => 'wrong' }, res, () => { throw new Error('should not pass'); });
  assert.strictEqual(status, 401);
  let passed = false;
  requireApiKey({ get: () => 'secret' }, res, () => { passed = true; });
  assert.ok(passed);
  delete process.env.API_KEY;
});
test('analytics summary', () => {
  const s = summariseClicks([{ at: '2026-12-28T10:00:00Z', referrer: 'google' }, { at: '2026-12-28T11:00:00Z' }]);
  assert.strictEqual(s.total, 2);
  assert.strictEqual(s.byDay['2026-12-28'], 2);
  assert.strictEqual(s.byReferrer.direct, 1);
});
'''
open('backend/src/features.js', 'w').write(FEATURES.lstrip())
os.makedirs('backend/test', exist_ok=True)
open('backend/test/features.test.js', 'w').write(TEST.lstrip())
path = 'backend/src/server.js'
s = open(path).read()
def rep(old, new):
    global s
    assert old in s, old
    s = s.replace(old, new, 1)
rep('const app = express();', "const app = express();\nconst { TtlCache, requireApiKey, summariseClicks } = require('./features');\nconst linkCache = new TtlCache(60000);")
rep('app.post("/api/shorten", async', 'app.post("/api/shorten", requireApiKey, async')
rep('const link = await findLink(req.params.code);', 'let link = linkCache.get(req.params.code);\n    if (!link) { link = await findLink(req.params.code); if (link) linkCache.set(req.params.code, link); }')
analytics = 'app.get("/api/analytics/:code", requireApiKey, async (req, res) => { const link = await findLink(req.params.code); if (!link) return res.status(404).json({ error: "Link not found" }); res.json({ code: req.params.code, clicks: link.clicks, ...summariseClicks(link.clickHistory) }); });\n'
rep('// Serve the built frontend', analytics + '// Serve the built frontend')
open(path, 'w').write(s)
readme = open('README.md').read()
readme += '\n\n## Auth, cache and analytics\n- Optional API-key auth: set API_KEY on the server; POST /api/shorten and GET /api/analytics/:code then require header x-api-key. Unset means open demo mode.\n- Redirect lookups use a 60-second in-memory TTL cache (backend/src/features.js).\n- GET /api/analytics/:code returns total clicks plus clicks by day and referrer.\n- Rate limiting: 30 requests/minute/IP on /api/ (existing middleware).\n'
open('README.md', 'w').write(readme)
print('quickcut features wired')
