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
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } }); watch(cp, 'ctl');
  await cp.addInitScript(mock); await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  // Zielzeit im Zeitblock, kein eigener Block
  assert.ok(await cp.$('[data-card=control] #targetTime'), 'Zielzeit im Block Steuerung');
  assert.strictEqual(await cp.$$eval('.card h2', h => h.filter(x => /Zielzeit/i.test(x.textContent)).length), 0); console.log('ok Zielzeit steckt im Zeitblock');
  await cp.fill('#targetTime', '23:59:30'); await cp.click('#btnTarget'); await sleep(200);
  assert.ok((await cp.evaluate(() => window.__cmds)).some(c => c[0] === 'target')); console.log('ok Zielzeit funktioniert');
  // Einstellungen-Button: Ruhe dunkel, offen orange
  const col = () => cp.$eval('#btnSettings', e => getComputedStyle(e).backgroundColor);
  const c0 = await col(); await cp.click('#btnSettings'); await sleep(250); const c1 = await col();
  assert.notStrictEqual(c0, c1); assert.strictEqual(c1, 'rgb(231, 143, 10)'); assert.strictEqual(c0, 'rgb(37, 69, 98)'); console.log('ok Einstellungen-Button dunkel/orange', c0, c1);
  // Anordnen
  await cp.click('#tabs [data-tab=look]'); await sleep(200); await cp.screenshot({ path: path.join(out, 'v18-look.png') });
  await cp.click('[data-act=arrange]'); await sleep(300);
  assert.ok(await cp.isVisible('#arrBar')); assert.ok(!(await cp.evaluate(() => document.body.classList.contains('settings-open'))));
  await cp.screenshot({ path: path.join(out, 'v18-arrange.png') });
  const order = () => cp.$$eval('#colL .card, #colR .card', c => c.map(x => x.dataset.card).join(','));
  assert.strictEqual(await order(), 'live,control,message,timewarp');
  await cp.click('[data-card=control] [data-move=up]'); assert.strictEqual(await order(), 'control,live,message,timewarp');
  await cp.click('[data-card=timewarp] [data-move=side]');
  assert.strictEqual(await cp.$$eval('#colL .card', c => c.map(x => x.dataset.card).join(',')), 'control,live,timewarp');
  assert.deepStrictEqual(await cp.evaluate(() => __settings().layout), { left: ['control', 'live', 'timewarp'], right: ['message'] }); console.log('ok Blöcke umsortiert und gespeichert');
  await cp.click('#arrReset'); assert.strictEqual(await cp.$$eval('#colL .card', c => c.map(x => x.dataset.card).join(',')), 'live,control');
  await cp.click('#arrDone'); assert.ok(!(await cp.isVisible('#arrBar'))); assert.strictEqual(await cp.$$eval('.arr', a => a.length), 0); console.log('ok Zurücksetzen/Fertig');
  // Konfiguration + OSC im Pane
  await cp.click('#btnSettings'); await cp.click('#tabs [data-tab=look]'); assert.ok(await cp.isVisible('[data-act=cfgExport]')); await cp.click('[data-act=cfgExport]'); await sleep(200);
  assert.ok(await cp.isVisible('#expPin')); await cp.check('#expPin'); await cp.screenshot({ path: path.join(out, 'v18-export.png') }); await cp.click('#mBtns .primary'); await sleep(300);
  assert.ok((await cp.evaluate(() => window.__cmds)).some(c => c[0] === 'exportConfig' && c[1].withPin === true)); console.log('ok Konfig-Export-Dialog (PIN-Option)');
  await cp.click('#tabs [data-tab=output]'); await sleep(200); assert.ok(await cp.isVisible('[data-path="osc.enabled"]')); await cp.check('[data-path="osc.enabled"]');
  assert.strictEqual(await cp.evaluate(() => __settings().osc.enabled), true); await cp.click('.oschelp summary'); await cp.screenshot({ path: path.join(out, 'v18-osc.png') }); console.log('ok OSC-Einstellungen');
  // Ausgabe: Uhr-Overlay im Testbild + Auflösung
  const op = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); watch(op, 'out');
  await op.addInitScript(mock); await op.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  await op.evaluate(() => { __engine.setDisplay('TEST'); __settings().clockOverlay.enabled = true; }); await sleep(500);
  assert.strictEqual(await op.$eval('#ovClock', e => getComputedStyle(e).display), 'block'); const vis = await op.evaluate(() => { const e = document.getElementById('ovClock'), r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return top === e; });
  assert.ok(vis, 'Uhrzeit liegt sichtbar ÜBER dem Testbild'); console.log('ok Uhrzeit im Testbild (sichtbar über dem Testbild)');
  const res = await op.$eval('#testRes', e => e.textContent); assert.ok(/^1920 × 1080 \(Skalierung 150 %\)$/.test(res), res); console.log('ok Testbild-Auflösung real mit Skalierung:', res);
  await op.screenshot({ path: path.join(out, 'v18-test.png') });
  // Web: Anordnung pro Gerät, kein Konfig/OSC
  const h = harness(61484, { pin: '', settings: true, display: true, control: true }); await sleep(300);
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); watch(p, 'web');
  await p.goto('http://127.0.0.1:61484/control'); await sleep(1000);
  await p.click('#btnSettings'); await p.click('#tabs [data-tab=look]'); assert.ok(!(await p.$('[data-act=cfgExport]'))); await p.click('[data-act=arrange]'); await sleep(200);
  await p.click('[data-card=control] [data-move=up]'); assert.ok(/control/.test(await p.evaluate(() => localStorage.getItem('wvt-layout')))); console.log('ok Web: Anordnung im Browser gespeichert, kein Konfig-Export');
  await p.click('#tabs [data-tab=output]').catch(() => {});
  h.stop(); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
