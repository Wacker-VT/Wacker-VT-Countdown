'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert'); const http = require('http');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { createEngine } = require('../engine');
(async () => {
  // Engine: Überzeit ohne Hochzählen
  let t = 1000000; const st = { colors: { over: { countUp: false } }, sounds: [] };
  const e = createEngine({ getSettings: () => st, onSound() {}, now: () => t });
  e.setDuration(5); e.go(); t += 5000; e.tick(); t += 100; e.tick(); t += 12000;
  let sn = e.snapshot(); assert.strictEqual(sn.secs, 0); assert.ok(sn.over); assert.ok(sn.overSecs >= 12 && sn.overSecs <= 12, 'overSecs ' + sn.overSecs);
  e.reset(); assert.strictEqual(e.snapshot().overSecs, 0); console.log('ok Engine: Überzeit läuft intern weiter (secs bleibt 0)');
  st.colors.over.countUp = true; e.setDuration(5); e.go(); t += 5000; e.tick(); t += 7000; e.tick(); sn = e.snapshot(); assert.strictEqual(sn.secs, -7); assert.strictEqual(sn.overSecs, 7); console.log('ok Engine: mit Hochzählen unverändert');
  const browser = await chromium.launch(); const errors = [];
  // Ausgabe: dezenter Text verschiebt Zeit nicht
  const op = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); op.on('pageerror', x => errors.push(x.message));
  await op.addInitScript(mock); await op.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  await op.evaluate(() => { __engine.setDuration(754); }); await sleep(400);
  const top = () => op.evaluate(() => Math.round(document.getElementById('time').getBoundingClientRect().top));
  const t0 = await top(); await op.screenshot({ path: path.join(out, 'v15-msg-0.png') });
  await op.evaluate(() => __engine.setMessage('Bitte zum Ende kommen', false)); await sleep(400); const t1 = await top();
  assert.strictEqual(t1, t0, 'Zeit verschoben ' + t0 + ' -> ' + t1); await op.screenshot({ path: path.join(out, 'v15-msg-below.png') });
  await op.evaluate(() => { __settings().messagePos = 'above'; }); await sleep(400); assert.strictEqual(await top(), t0); await op.screenshot({ path: path.join(out, 'v15-msg-above.png') });
  await op.evaluate(() => __engine.setMessage('Das ist ein sehr langer Hinweistext, der über mehrere Zeilen laufen muss und trotzdem die Uhrzeit nicht verdrängen darf, auch nicht bei sehr großer Zeit', false)); await sleep(400);
  assert.strictEqual(await top(), t0); const mb = await op.evaluate(() => { const r = document.getElementById('msgTop').getBoundingClientRect(), tm = document.getElementById('time').getBoundingClientRect(); return [r.bottom, tm.top]; });
  assert.ok(mb[0] <= mb[1] + 60, 'Text überlappt Zeit zu stark ' + mb); await op.screenshot({ path: path.join(out, 'v15-msg-long.png') }); console.log('ok dezenter Text lässt die Zeit stehen (oben/unten/lang)');
  // Steuerung: Überzeit in der GUI, Ausgabe bleibt 00:00
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } }); cp.on('pageerror', x => errors.push(x.message));
  await cp.addInitScript(mock); await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  await cp.evaluate(() => { __settings().colors.over.countUp = false; __engine.setDuration(2); __engine.go(); }); await sleep(5200);
  const big = (await cp.textContent('#bigTime')).trim(); assert.ok(/^-00:0[1-9]$/.test(big), 'GUI-Zeit ' + big);
  const fr = cp.frames().find(f => /output\.html/.test(f.url())); const pv = await fr.evaluate(() => document.getElementById('time').textContent.replace(/\s/g, ''));
  assert.strictEqual(pv, '00:00', 'Vorschau ' + pv); console.log('ok GUI zeigt', big, ', Vorschau/Ausgabe bleibt', pv);
  await cp.screenshot({ path: path.join(out, 'v15-gui-over.png') });
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
