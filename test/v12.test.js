'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const { migrate, mergeDeep, DEFAULTS } = require('../core');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const harness = require('./webharness');
(async () => {
  // Migration alter Einstellungen
  const old = migrate({ logo: { pos: 'tl', size: 22, modes: { TIMER: true, CLOCK: false, BLACK: false, TEST: true } } });
  const m = mergeDeep(DEFAULTS, old).logo.modes;
  assert.deepStrictEqual([m.TIMER.on, m.TIMER.pos, m.TEST.on, m.TEST.pos, m.CLOCK.on, m.TEST.size], [true, 'tl', true, 'tl', false, 22]); console.log('ok Migration 1.1 -> 1.2');
  const browser = await chromium.launch(); const errors = [];
  const watch = (p, n) => { p.on('pageerror', e => errors.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(n + ' console: ' + m.text())); };
  // Ausgabe
  const op = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); watch(op, 'out');
  await op.addInitScript(mock); await op.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  await op.evaluate(() => { const s = __settings(); s.logo.monitor = true; s.logo.modes.TIMER = { on: true, pos: 'tl', x: 0, y: 0, size: 10 }; s.logo.modes.TEST = { on: true, pos: 'custom', x: 50, y: 12, size: 20 }; __engine.setDuration(300); });
  await sleep(500);
  const box = () => op.evaluate(() => { const r = document.getElementById('logo').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
  const w1 = await op.evaluate(() => document.getElementById('logo').getBoundingClientRect().width); assert.ok(Math.abs(w1 - 192) < 4, 'Timer-Logo 10 % = 192px: ' + w1);
  const b1 = await box(); assert.ok(b1[0] < 120 && b1[1] < 100, 'Timer: Logo oben links ' + b1); await op.screenshot({ path: path.join(out, 'v12-out-timer-tl.png') });
  await op.evaluate(() => { __engine.setDisplay('TEST'); __settings().test = { outline: true, safeAreas: true, text: { enabled: true, value: 'Kamera 2 – Test', pos: 'custom', x: 50, y: 80, size: 6, color: '#ffe000' } }; });
  await sleep(500); const w2 = await op.evaluate(() => document.getElementById('logo').getBoundingClientRect().width); assert.ok(Math.abs(w2 - 384) < 4, 'Test-Logo 20 % = 384px: ' + w2);
  const b2 = await box(); assert.ok(b2[1] < 100 && Math.abs(b2[0] + 150 - 960) < 400, 'Test: Logo oben Mitte (custom) ' + b2);
  await op.screenshot({ path: path.join(out, 'v12-out-test.png') });
  await op.evaluate(() => { __engine.setDisplay('BLACK'); }); await sleep(300);
  assert.strictEqual(await op.evaluate(() => getComputedStyle(document.getElementById('logoLayer')).display), 'none'); console.log('ok Logo je Modus + Prozent-Position + Testbild-Text/Outline');
  // Steuerung
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } }); watch(cp, 'ctl');
  await cp.addInitScript(mock); await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  assert.strictEqual((await cp.textContent('#btnStop')).trim(), 'Reset'); console.log('ok Reset-Button');
  await cp.click('#btnStart'); await sleep(200);
  await cp.click('#twPlus'); await cp.click('#twPlus'); await cp.click('#twMinus'); await sleep(300);
  assert.strictEqual(await cp.evaluate(() => Math.round(__engine.snapshot().speed * 100)), 101); console.log('ok Timewarp ±1 %');
  await cp.click('#btnSettings'); await cp.click('#tabs [data-tab=display]'); await sleep(250);
  await cp.selectOption('[data-path="logo.modes.CLOCK.pos"]', 'custom'); await sleep(250);
  await cp.fill('[data-path="logo.modes.CLOCK.x"]', '33'); await cp.press('[data-path="logo.modes.CLOCK.x"]', 'Tab'); await sleep(200);
  assert.strictEqual(await cp.evaluate(() => __settings().logo.modes.CLOCK.x), 33);
  await cp.check('[data-path="test.text.enabled"]'); await sleep(250); await cp.fill('[data-path="test.text.value"]', 'Hallo'); await cp.press('[data-path="test.text.value"]', 'Tab'); await sleep(200);
  assert.strictEqual(await cp.evaluate(() => __settings().test.text.value), 'Hallo');
  await cp.evaluate(() => document.querySelector('#pane').scrollTo(0, 900)); await cp.screenshot({ path: path.join(out, 'v12-ctl-display.png') });
  await cp.click('#tabs [data-tab=sounds]'); await sleep(250);
  const ys = await cp.evaluate(() => { const r = document.querySelector('.arow'); const a = r.querySelector('select[data-path$=".type"]').getBoundingClientRect(), b = r.querySelector('select[data-path$=".sound"]').getBoundingClientRect(); return [a.top, b.top]; });
  assert.ok(Math.abs(ys[0] - ys[1]) < 6, 'Sound-Dropdown in gleicher Zeile ' + ys); await cp.screenshot({ path: path.join(out, 'v12-ctl-actions.png') }); console.log('ok Aktionszeile einzeilig');
  // Web: Link auf /display
  const h = harness(61482, { pin: '', settings: false, display: true, control: true }); await sleep(300);
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } }); watch(p, 'web');
  await p.goto('http://127.0.0.1:61482/control'); await sleep(1000);
  assert.ok(await p.isVisible('#dispLink')); assert.strictEqual(await p.getAttribute('#dispLink', 'href'), '/display'); await p.screenshot({ path: path.join(out, 'v12-web-phone.png') });
  h.core.saveSettings({ web: { display: false } }); await sleep(600); assert.ok(!(await p.isVisible('#dispLink'))); console.log('ok Link zu /display (nur wenn aktiv)');
  h.stop();
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
