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
const { hashPassword, verifyPassword, signToken, verifyToken, expiryFromDays, isExpired, qrImageUrl } = require('../src/features');
test('password hashing and JWT round-trip', () => { const h = hashPassword('correct horse'); assert.ok(verifyPassword('correct horse', h)); assert.ok(!verifyPassword('wrong', h)); const t = signToken({ email: 'a@b.com' }, 's'); assert.strictEqual(verifyToken(t, 's').email, 'a@b.com'); assert.strictEqual(verifyToken(t, 'other'), null); });
test('link expiry and QR URL', () => { assert.ok(expiryFromDays(7) > new Date()); assert.ok(expiryFromDays(0) <= new Date()); assert.strictEqual(expiryFromDays(''), null); assert.ok(isExpired({ expiresAt: new Date(Date.now() - 1000) })); assert.ok(qrImageUrl('https://x.test/a b').includes('a%20b')); });
