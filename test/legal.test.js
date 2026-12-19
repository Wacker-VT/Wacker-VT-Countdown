'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert'); const os = require('os'); const { execFileSync } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
// 1) Dateien vorhanden, kein Bezug auf fremde Produkte
for (const f of ['LICENSE', 'legal/HINWEISE.md', 'legal/DATENSCHUTZ.md', 'legal/DRITTANBIETER.md']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').length > 200, f);
const pj = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.strictEqual(pj.license, 'MIT'); assert.ok(pj.build.files.includes('LICENSE') && pj.build.files.includes('legal/**'));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'node_modules' || e.name === 'shots' || e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(root).filter(f => /\.(js|md|html|css|json|yml|bat)$/.test(f) && !f.endsWith('legal.test.js'))) assert.ok(!/iris|IDCT|2\.0\.10/i.test(fs.readFileSync(f, 'utf8')), 'Fremdbezug in ' + f);
console.log('ok Lizenzdateien, keine Fremdbezüge');
// 2) Lizenz-Generator mit nachgebauten Paketen
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lic-'));
fs.mkdirSync(path.join(tmp, 'legal')); fs.copyFileSync(path.join(root, 'make-licenses.js'), path.join(tmp, 'make-licenses.js'));
fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ dependencies: { koffi: '^2' } }));
const mk = (n, pjx, lic) => { const d = path.join(tmp, 'node_modules', n); fs.mkdirSync(path.join(d, 'dist'), { recursive: true }); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify(pjx)); if (lic) fs.writeFileSync(path.join(d, lic[0]), lic[1]); };
mk('koffi', { version: '2.9.9', license: 'MIT', dependencies: { tiny: '1' } }, ['LICENSE.txt', 'Copyright Koffi-Test']);
mk('tiny', { version: '1.0.0', license: 'ISC' }, ['LICENSE', 'ISC Tiny']);
mk('electron', { version: '44.1.0' }, null); fs.writeFileSync(path.join(tmp, 'node_modules/electron/dist/LICENSE'), 'Copyright (c) Electron contributors');
execFileSync('node', [path.join(tmp, 'make-licenses.js')]);
const md = fs.readFileSync(path.join(tmp, 'legal/DRITTANBIETER.md'), 'utf8');
assert.ok(md.includes('Electron 44.1.0') && md.includes('Copyright Koffi-Test') && md.includes('tiny 1.0.0 (ISC)') && md.includes('LICENSES.chromium.html'));
console.log('ok Generator sammelt Electron, Abhängigkeiten und Unter-Abhängigkeiten');
// 3) GUI
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(mock); await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(400);
  await p.click('#btnSettings'); await sleep(400); await p.click('#tabs [data-tab=look]'); await sleep(200);
  for (const [act, txt] of [['legalNotes', 'MIT License'], ['legalPrivacy', 'keine Daten'], ['legalThird', 'Electron']]) {
    await p.click(`[data-act=${act}]`); await sleep(150); assert.ok((await p.textContent('#mBody')).includes(txt), act); await p.click('#mBtns button'); await sleep(100);
  }
  fs.mkdirSync(path.join(root, 'test', 'shots'), { recursive: true }); await p.screenshot({ path: path.join(root, 'test', 'shots', 'legal.png') });
  console.log('ok Lizenz, Datenschutz, Drittanbieter im Programm'); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
