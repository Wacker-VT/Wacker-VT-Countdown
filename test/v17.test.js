'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const harness = require('./webharness');
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const watch = (p, n) => { p.on('pageerror', e => errors.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(n + ' console: ' + m.text())); };
  const h = harness(61484, { pin: '', settings: false, display: true, control: true }); await sleep(300);
  const phone = { ...devices['Pixel 7'] };
  const ctx = await browser.newContext(phone); const p = await ctx.newPage(); watch(p, 'ctl');
  await p.goto('http://127.0.0.1:61484/control'); await sleep(1200);
  assert.strictEqual(await p.title(), 'Wacker-VT Timer'); console.log('ok Titel Control');
  const hb = await p.$eval('header', e => e.getBoundingClientRect().height); assert.ok(hb < 80, 'Kopfleiste einzeilig, Höhe ' + hb);
  const vis = id => p.isVisible(id);
  assert.ok(await vis('#miniTime') && await vis('#dispLink') && await vis('#btnSettings')); assert.ok(!(await p.$('header #lang')), 'Sprachwahl nicht in Kopfleiste');
  assert.ok(!(await vis('#btnSettings .lbl')), 'nur Zahnrad auf dem Handy');
  const w = await p.$eval('#dispLink', e => e.getBoundingClientRect().width); assert.ok(w < 70, 'Link schmal ' + w);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); assert.ok(sw, 'kein horizontales Scrollen');
  await p.evaluate(() => scrollTo(0, 600)); await sleep(200);
  assert.ok(await p.$eval('header', e => e.getBoundingClientRect().top >= -1), 'Leiste bleibt oben'); assert.ok(await vis('#miniTime'));
  await p.click('[data-mode=countdown]').catch(() => {}); 
  await p.screenshot({ path: path.join(out, 'v17-phone-ctl.png') });
  await p.click('#btnSettings'); await sleep(300); await p.click('#tabs [data-tab=look]'); await sleep(200);
  await p.selectOption('#lang', 'en'); await sleep(300);
  await p.screenshot({ path: path.join(out, 'v17-phone-look.png') });
  const pd = await ctx.newPage(); watch(pd, 'disp'); await pd.goto('http://127.0.0.1:61484/display'); await sleep(1000);
  assert.strictEqual(await pd.title(), 'Speaker Time', 'Titel Display en (Sprache geteilt)'); console.log('ok Titel Display (EN)');
  const fit = await pd.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, vv: window.visualViewport.scale }; });
  assert.ok(fit.l >= -2 && fit.r <= fit.w + 2 && fit.t >= -2 && fit.b <= fit.h + 2, 'Stage passt komplett: ' + JSON.stringify(fit)); assert.ok(fit.sw <= fit.w + 1, 'Layout nicht verbreitert');
  await pd.screenshot({ path: path.join(out, 'v17-phone-display.png') }); console.log('ok Display passt aufs Handy', JSON.stringify(fit));
  // Querformat
  const ctx2 = await browser.newContext({ ...phone, viewport: { width: 915, height: 412 } }); const pl = await ctx2.newPage(); await pl.goto('http://127.0.0.1:61484/display'); await sleep(800);
  const f2 = await pl.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return r.left >= -2 && r.right <= innerWidth + 2 && r.top >= -2 && r.bottom <= innerHeight + 2; }); assert.ok(f2); console.log('ok Querformat');
  // Deutsch -> Redezeit
  const ctx3 = await browser.newContext(); const pg = await ctx3.newPage(); await pg.goto('http://127.0.0.1:61484/display'); await sleep(800); assert.strictEqual(await pg.title(), 'Redezeit'); console.log('ok Titel Display (DE)');
  // Desktop: Header mit Mini-Anzeige, Sprache in Einstellungen
  const cd = await browser.newPage({ viewport: { width: 1360, height: 800 } }); watch(cd, 'desk'); await cd.goto('http://127.0.0.1:61484/control'); await sleep(900);
  assert.ok(await cd.isVisible('#btnSettings .lbl')); await cd.screenshot({ path: path.join(out, 'v17-desk.png' ) });
  h.stop(); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
