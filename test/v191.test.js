'use strict';
// Auffällige Nachricht: eigene Farben; Uhr-Einblendung: freie Position in Prozent
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errors = [];
  // Ausgabe
  const o = await b.newPage({ viewport: { width: 1920, height: 1080 } }); o.on('pageerror', e => errors.push(e.message));
  await o.addInitScript(mock + ";Object.assign(window.__settings().clockOverlay,{enabled:true,pos:'custom',x:25,y:50});window.__settings().urgentColors={text:'#00ff00',bg1:'#0000ff',bg2:'#0000ff'};"); await o.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(400);
  await o.evaluate(() => { __engine.setDuration(300); __engine.go(); });
  await sleep(700);
  const r = await o.evaluate(() => { const e = document.getElementById('ovClock').getBoundingClientRect(); return { cx: e.left + e.width / 2, cy: e.top + e.height / 2, vis: getComputedStyle(document.getElementById('ovClock')).display }; });
  assert.strictEqual(r.vis, 'block'); assert.ok(Math.abs(r.cx - 480) < 4 && Math.abs(r.cy - 540) < 4, 'Uhr bei 25/50 %: ' + JSON.stringify(r));
  console.log('ok Uhr-Einblendung frei positioniert', JSON.stringify(r));
  await o.evaluate(() => { __engine.setMessage('Bitte kommen', true); }); await sleep(700);
  const u = await o.evaluate(() => { const e = document.getElementById('urgent'); return [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]; });
  assert.deepStrictEqual(u, ['rgb(0, 0, 255)', 'rgb(0, 255, 0)']); console.log('ok Farben der auffälligen Nachricht', JSON.stringify(u));
  // Steuerung
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(400);
  await p.click('#btnSettings'); await p.click('#tabs [data-tab=colors]'); await sleep(300);
  assert.ok((await p.textContent('#pane')).includes('Auffällige Nachricht')); assert.strictEqual(await p.locator('[data-path="urgentColors.bg1"]').count(), 1);
  await p.click('#tabs [data-tab=display]'); await sleep(300);
  await p.selectOption('[data-path="clockOverlay.pos"]', 'custom'); await sleep(300);
  assert.strictEqual(await p.locator('[data-path="clockOverlay.x"]').count(), 1);
  console.log('ok Einstellungen'); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
