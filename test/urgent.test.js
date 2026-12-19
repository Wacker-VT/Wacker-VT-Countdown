'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const rel = [];
  for (const [w, h] of [[1920, 1080], [400, 225], [1280, 720], [3840, 2160]]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
    await p.evaluate(() => { __engine.setDuration(339); __engine.setMessage('Bitte zum Ende kommen', true); }); await sleep(500);
    const r = await p.evaluate(() => { const a = document.getElementById('urgentText').getBoundingClientRect(), b = document.getElementById('urgentTime').getBoundingClientRect(); return [a.left, a.top, a.width, a.height, b.top].map(v => v / innerWidth); });
    rel.push(r); await p.screenshot({ path: path.join(out, `urgent-${w}.png`) }); await p.close();
  }
  for (const r of rel) r.forEach((v, i) => assert.ok(Math.abs(v - rel[0][i]) < 0.006, 'unterschiedliche Skalierung ' + JSON.stringify(rel)));
  console.log('ok dringende Nachricht ist bei allen Auflösungen gleich skaliert');
  // anderes Seitenverhältnis: gleiche Aufteilung, Ränder statt Verzerrung
  const p = await browser.newPage({ viewport: { width: 400, height: 300 } }); await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  await p.evaluate(() => { __engine.setDuration(339); __engine.setMessage('Bitte zum Ende kommen', true); }); await sleep(400); await p.screenshot({ path: path.join(out, 'urgent-4x3.png') });
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
