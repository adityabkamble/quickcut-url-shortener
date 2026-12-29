import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
const port = 5100 + Math.floor(Math.random() * 500);
const base = `http://127.0.0.1:${port}`;
const alias = 'test-' + Date.now().toString(36);
let server;
async function startServer() {
  server = spawn(process.execPath, ['src/server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(port), BASE_URL: base }, stdio: 'inherit' });
  for (let i = 0; i < 100; i++) { try { const r = await fetch(base + '/health'); if (r.ok) return; } catch {} await new Promise(r => setTimeout(r, 200)); }
  throw new Error('server did not start');
}
const post = body => fetch(base + '/api/shorten', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
before(startServer);
after(() => server?.kill());
test('health reports storage mode', async () => {
  const body = await (await fetch(base + '/health')).json();
  assert.equal(body.ok, true); assert.ok(['mongodb', 'in-memory'].includes(body.storage));
  if (process.env.MONGODB_URI) assert.equal(body.storage, 'mongodb');
});
test('creates a custom alias and rejects duplicates and bad URLs', async () => {
  const created = await post({ url: 'https://example.com/docs', alias });
  assert.equal(created.status, 201); assert.equal((await created.json()).code, alias);
  assert.equal((await post({ url: 'https://example.com/other', alias })).status, 409);
  assert.equal((await post({ url: 'not-a-url' })).status, 400);
});
test('redirects, records clicks and reports stats', async () => {
  const redirect = await fetch(base + '/' + alias, { redirect: 'manual' });
  assert.equal(redirect.status, 302); assert.equal(redirect.headers.get('location'), 'https://example.com/docs');
  const link = await (await fetch(base + '/api/stats/' + alias)).json(); assert.equal(link.code, alias); assert.ok(link.clicks >= 1);
  assert.equal((await fetch(base + '/missing-' + alias, { redirect: 'manual' })).status, 404);
});
test('generates a code', async () => {
  const body = await (await post({ url: 'https://example.org/' })).json(); assert.ok(body.code);
  assert.equal((await fetch(base + '/api/stats/' + body.code)).status, 200);
});
test('links survive a server restart when MongoDB is configured', { skip: !process.env.MONGODB_URI }, async () => {
  server.kill(); await new Promise(r => server.once('exit', r)); await startServer();
  const link = await (await fetch(base + '/api/stats/' + alias)).json(); assert.equal(link.code, alias, 'alias persisted across restart');
});

test('zero-day expiry returns 410', async () => { const a = 'expired-' + Date.now().toString(36); assert.equal((await post({ url: 'https://example.com/expired', alias: a, expiresInDays: 0 })).status, 201); assert.equal((await fetch(base + '/' + a, { redirect: 'manual' })).status, 410); });
