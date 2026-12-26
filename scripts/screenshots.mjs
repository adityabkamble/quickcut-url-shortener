import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const port = 5050; const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['backend/src/server.js'], { env: { ...process.env, PORT: String(port), BASE_URL: base, MONGODB_URI: process.env.MONGODB_URI || `mongodb://127.0.0.1:27017/quickcut_screenshots_${Date.now()}` }, stdio: 'inherit' });
try {
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
  const browser = await chromium.launch();
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.goto(base, { waitUntil: 'networkidle' });
  await desktop.getByPlaceholder('https://example.com/very/long/url').fill('https://www.mongodb.com/docs/manual/');
  await desktop.getByPlaceholder('Custom alias (optional, 3-30 chars)').fill('mongo-docs');
  await desktop.getByRole('button', { name: 'Shorten' }).click();
  await desktop.getByText('Your short link:').waitFor();
  await desktop.screenshot({ path: 'docs/screenshots/home-desktop.png', fullPage: true });
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto(base, { waitUntil: 'networkidle' });
  await mobile.screenshot({ path: 'docs/screenshots/home-mobile.png', fullPage: true });
  await browser.close(); console.log('Screenshots written to docs/screenshots/');
} finally { server.kill(); }
