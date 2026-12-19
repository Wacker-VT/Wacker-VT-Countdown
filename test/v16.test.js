'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const harness = require('./webharness');
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const watch = (p, n) => { p.on('pageerror', e => errors.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(n + ' console: ' + m.text())); };
  const op = await browser.newPage({ viewport: { width: 1280, height: 720 } }); watch(op, 'out');
  await op.addInitScript(mock); await op.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  for (const style of ['analog', 'digital']) {
    await op.evaluate(s => { __engine.setDisplay('CLOCK'); __engine.setClockStyle(s); __engine.setMessage('Bitte zum Ende kommen', true); }, style); await sleep(500);
    const disp = await op.evaluate(() => getComputedStyle(document.getElementById('urgent')).display); assert.strictEqual(disp, 'block', 'urgent in Uhr-Modus ' + style);
    const tm = await op.evaluate(() => document.getElementById('urgentTime').textContent); assert.ok(/^\d\d:\d\d(:\d\d)?$/.test(tm), 'Uhrzeit darunter: ' + tm);
    await op.screenshot({ path: path.join(out, `v16-urgent-clock-${style}.png`) });
    await op.evaluate(() => __engine.setMessage('Dezent', false)); await sleep(400);
    assert.strictEqual(await op.evaluate(() => getComputedStyle(document.getElementById('urgent')).display), 'none');
  }
  console.log('ok auffällige Nachricht in Uhr-Modi (analog + digital) mit Uhrzeit');
  await op.evaluate(() => { __engine.setDisplay('BLACK'); __engine.setMessage('X', true); }); await sleep(300);
  assert.strictEqual(await op.evaluate(() => getComputedStyle(document.getElementById('urgent')).display), 'none'); console.log('ok Schwarz bleibt ohne Nachricht');
  // QR-Dialog
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } }); watch(cp, 'ctl');
  await cp.addInitScript(mock); await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  assert.ok(!(await cp.$('#theme')) || !(await cp.isVisible('#theme')), 'Umschalter nicht mehr in der Kopfzeile');
  await cp.click('#btnSettings'); await cp.click('#tabs [data-tab=web]'); await cp.check('[data-path="web.enabled"]'); await sleep(300);
  await cp.click('[data-act=qr]'); await sleep(300);
  assert.ok(await cp.isVisible('.qrbox svg')); assert.ok((await cp.textContent('.qrurl')).includes('http://192.168.1.20:61080/control'));
  await cp.screenshot({ path: path.join(out, 'v16-qr.png') }); await cp.click('#mBtns button'); console.log('ok QR-Dialog');
  await cp.click('#tabs [data-tab=look]'); await sleep(200); assert.ok(await cp.isVisible('#theme')); await cp.screenshot({ path: path.join(out, 'v16-look.png') });
  // Browser ohne Einstellungs-Recht: nur "Darstellung"
  const h = harness(61483, { pin: '', settings: false, display: true, control: true }); await sleep(300);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); watch(p, 'web');
  await p.goto('http://127.0.0.1:61483/control'); await sleep(1000);
  await p.click('#btnSettings'); await sleep(300);
  const tabs = await p.$$eval('#tabs button', b => b.filter(x => x.offsetParent).map(x => x.dataset.tab)); assert.deepStrictEqual(tabs, ['look'], 'Tabs im Browser ohne Recht: ' + tabs);
  await p.selectOption('#theme', 'dark'); await sleep(200); assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await p.screenshot({ path: path.join(out, 'v16-web-look.png') }); console.log('ok Browser ohne Einstellungs-Recht: nur Darstellung, Umschalten funktioniert');
  h.stop(); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
