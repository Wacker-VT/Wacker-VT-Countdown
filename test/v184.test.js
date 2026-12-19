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
  for (const [vw, exp] of [[1920, 864], [1360, 650], [1500, 675], [3000, 900]]) {
    const p = await browser.newPage({ viewport: { width: vw, height: 1000 } }); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(400);
    await p.click('#btnSettings'); await p.click('#tabs [data-tab=sounds]'); await sleep(400);
    const w = await p.$eval('#drawer', e => e.getBoundingClientRect().width); assert.ok(Math.abs(w - exp) <= 2, `Breite bei ${vw}: ${w}`);
    const ov = await p.evaluate(() => { const d = document.getElementById('drawer').getBoundingClientRect(), c = document.querySelector('#colL .card').getBoundingClientRect(), c2 = document.querySelector('#colR .card').getBoundingClientRect(); return Math.max(c.right, c2.right) <= d.left + 1; });
    assert.ok(ov, 'Hauptbereich nicht verdeckt bei ' + vw);
    if (vw === 1920) await p.screenshot({ path: path.join(out, 'v184-wide.png') });
    console.log('ok Einstellungsbereich', vw, 'px Fenster ->', Math.round(w), 'px'); await p.close();
  }
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } }); await m.addInitScript(mock); await m.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(400);
  await m.click('#btnSettings'); await sleep(300); const mw = await m.$eval('#drawer', e => e.getBoundingClientRect().width); assert.ok(mw <= 390); console.log('ok Handy unverändert (volle Breite)', mw);
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
