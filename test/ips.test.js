'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errors = [];
  const p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(400);
  await p.click('#btnSettings'); await p.click('#tabs [data-tab=output]'); await sleep(300);
  assert.ok((await p.textContent('#pane')).includes('192.168.1.20'));
  await p.evaluate(() => { window.__IPS = ['10.0.0.5', '192.168.1.20']; }); await sleep(5600);
  const txt = await p.textContent('#pane'); assert.ok(txt.includes('10.0.0.5'), 'neue IP erscheint von selbst');
  console.log('ok IP-Adressen aktualisieren sich automatisch');
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
