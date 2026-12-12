// Playwright smoke test for the static site. Requires the server to be running:
//   python3 -m http.server 8000 -d web
// Usage: BASE=http://localhost:8000/ node tests/e2e/smoke.mjs
import { createRequire } from 'node:module';

// Dış görseller (formula1.com) CI/konteynerde erişilemeyebilir: yerel yer tutucuya yönlendir.
const STUB_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#555"/></svg>';
const stubMedia = (ctx) => ctx.route('https://media.formula1.com/**', (r) =>
  r.fulfill({ status: 200, contentType: 'image/svg+xml', body: STUB_SVG }));

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  ({ chromium } = require('playwright'));
}

const BASE = process.env.BASE || 'http://localhost:8000/';
const ROUTES = [
  { hash: '#/ana-sayfa', view: 'view-home' },
  { hash: '#/pilotlar', view: 'view-drivers' },
  { hash: '#/pistler', view: 'view-tracks' },
  { hash: '#/puan-durumu', view: 'view-standings' },
  { hash: '#/takimlar', view: 'view-teams' },
  { hash: '#/yaris-analizi/1', view: 'view-race' },
];

const failures = [];
const errors = [];
const report = (ok, name, reason = '') => {
  if (ok) {
    console.log(`ok ${name}`);
  } else {
    console.log(`FAIL ${name}: ${reason}`);
    failures.push(name);
  }
};

async function visibleStateErrors(page) {
  const loc = page.locator('.state-error');
  const n = await loc.count();
  let visible = 0;
  for (let i = 0; i < n; i++) {
    if (await loc.nth(i).isVisible()) visible++;
  }
  return visible;
}

function attachListeners(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${tag}] console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`[${tag}] pageerror: ${err.message}`);
  });
}

const browser = await chromium.launch();
try {
  // Desktop
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await stubMedia(desktop);
  const dp = await desktop.newPage();
  attachListeners(dp, 'desktop');

  for (const { hash, view } of ROUTES) {
    const name = `desktop ${hash}`;
    try {
      await dp.goto(BASE + hash, { waitUntil: 'networkidle' });
      await dp.waitForLoadState('networkidle');
      const visible = await dp.locator(`#${view}`).isVisible();
      report(visible, `${name} section #${view} visible`, `#${view} is hidden or missing`);
      const stateErr = await visibleStateErrors(dp);
      report(stateErr === 0, `${name} no .state-error`, `${stateErr} visible .state-error element(s)`);
    } catch (e) {
      report(false, name, e.message.split('\n')[0]);
    }
  }

  // Season switch
  try {
    await dp.goto(BASE + '#/ana-sayfa', { waitUntil: 'networkidle' });
    const before = errors.length;
    await dp.selectOption('#season-select', '2024');
    await dp.waitForLoadState('networkidle');
    const stateErr = await visibleStateErrors(dp);
    report(stateErr === 0 && errors.length === before, 'season switch to 2024',
      stateErr ? `${stateErr} visible .state-error element(s)` : `${errors.length - before} new error(s)`);

    const before2 = errors.length;
    await dp.selectOption('#season-select', '2026');
    await dp.waitForLoadState('networkidle');
    const stateErr2 = await visibleStateErrors(dp);
    report(stateErr2 === 0 && errors.length === before2, 'season switch back to 2026',
      stateErr2 ? `${stateErr2} visible .state-error element(s)` : `${errors.length - before2} new error(s)`);
  } catch (e) {
    report(false, 'season switch', e.message.split('\n')[0]);
  }
  await desktop.close();

  // Mobile
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await stubMedia(mobile);
  const mp = await mobile.newPage();
  attachListeners(mp, 'mobile');
  for (const { hash } of ROUTES) {
    const name = `mobile ${hash} no horizontal overflow`;
    try {
      await mp.goto(BASE + hash, { waitUntil: 'networkidle' });
      await mp.waitForLoadState('networkidle');
      const sw = await mp.evaluate(() => document.documentElement.scrollWidth);
      report(sw <= 391, name, `scrollWidth=${sw}`);
    } catch (e) {
      report(false, name, e.message.split('\n')[0]);
    }
  }
  await mobile.close();
} finally {
  await browser.close();
}

if (errors.length) {
  console.log(`\nConsole/page errors (${errors.length}):`);
  for (const e of errors) console.log(e);
}

const bad = failures.length > 0 || errors.length > 0;
console.log(bad ? `\nRESULT: FAIL (${failures.length} check(s), ${errors.length} error(s))` : '\nRESULT: PASS');
process.exitCode = bad ? 1 : 0;
