'use strict';
const fs = require('fs'); const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const mainSrc = fs.readFileSync(path.join(root, 'core.js'), 'utf8');
const defaults = mainSrc.match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8')
  .replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8'))
  .replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  // --- Ausgabe in 1920x1080 ---
  const op = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  op.on('pageerror', e => errors.push('output: ' + e.message)); op.on('console', m => m.type() === 'error' && errors.push('output console: ' + m.text()));
  await op.addInitScript(mock);
  await op.goto('file://' + path.join(root, 'app', 'output.html'));
  const shot = async (name) => { await sleep(350); await op.screenshot({ path: path.join(out, name + '.png') }); };
  const ev = f => op.evaluate(f);
  await ev(() => { __engine.setDuration(754); });
  await shot('out-1-normal');
  await ev(() => { __engine.setDuration(45); __engine.go(); }); await shot('out-2-rot-45s');
  await ev(() => { __engine.setDuration(200); __engine.reset(); __engine.go(); }); await shot('out-3-amber');
  await ev(() => { __engine.setMessage('Bitte zum Ende kommen', false); }); await shot('out-4-message');
  await ev(() => { __engine.setMessage('Zeit überschritten – bitte abschließen', true); }); await shot('out-5-urgent');
  await ev(() => { __engine.setMessage('', false); __engine.setDuration(2); __engine.go(); });
  await sleep(4800); await shot('out-6-overtime');
  await ev(() => { __engine.setDisplay('CLOCK'); __engine.setClockStyle('analog'); }); await shot('out-7-analog');
  await ev(() => { __engine.setClockStyle('digital'); }); await shot('out-8-clock');
  await ev(() => { __engine.setDisplay('TEST'); }); await shot('out-9-test');
  await ev(() => { __engine.setDisplay('TIMER'); __engine.setDuration(5400); }); await shot('out-10-hours');
  await ev(() => { __engine.stopwatch(); __engine.go(); }); await sleep(2200); await shot('out-11-stopwatch');
  await ev(() => { __engine.state.kind = 'countdown'; __engine.setDuration(754); __engine.setDisplay('TIMER'); __settings().clockOverlay.enabled = true; }); await shot('out-12-overlay');
  await ev(() => { __settings().clockOverlay.enabled = false; });
  console.log('Ausgabe-Shots fertig, Sounds:', JSON.stringify(await ev(() => window.__sounds)));

  // --- Steuerung ---
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  cp.on('pageerror', e => errors.push('control: ' + e.message)); cp.on('console', m => m.type() === 'error' && errors.push('control console: ' + m.text()));
  await cp.addInitScript(mock);
  await cp.goto('file://' + path.join(root, 'app', 'control.html'));
  await sleep(500);
  await cp.fill('#setTime', '12:30'); await cp.click('#btnSet');
  await cp.click('#btnStart'); await sleep(400);
  await cp.click('[data-jog="60"]');
  await cp.fill('#msgText', 'Noch 5 Minuten'); await cp.click('#btnMsg');
  await sleep(500); await cp.evaluate(() => document.querySelectorAll('.col').forEach(c => c.scrollTop = 0)); await cp.screenshot({ path: path.join(out, 'ctl-1.png') });
  const cmds = await cp.evaluate(() => window.__cmds.map(c => c[0] + ':' + JSON.stringify(c[1])));
  console.log('Befehle:', cmds.join(' '));
  const big = await cp.textContent('#bigTime'); const ends = await cp.textContent('#endsAt'); console.log('Anzeige:', big, 'endet', ends);
  await cp.click('#btnSettings'); await sleep(400); await cp.screenshot({ path: path.join(out, 'ctl-drawer-colors.png') });
  await cp.click('#tabs [data-tab=sounds]'); await cp.click('[data-act=addSound]'); await sleep(150);
  await cp.selectOption('[data-path="sounds.1.type"]', 'tcp'); await sleep(150);
  await cp.fill('[data-path="sounds.1.host"]', '192.168.1.50'); await cp.fill('[data-path="sounds.1.port"]', '61002'); await cp.fill('[data-path="sounds.1.payload"]', 'GO');
  await cp.press('[data-path="sounds.1.payload"]', 'Tab'); await sleep(200);
  console.log('Aktion:', await cp.evaluate(() => JSON.stringify(window.__settings().sounds[1])));
  await cp.screenshot({ path: path.join(out, 'ctl-drawer-actions.png') });
  await cp.click('#btnOverlay'); await sleep(200);
  console.log('Overlay an:', await cp.evaluate(() => window.__settings().clockOverlay.enabled));
  await cp.click('#btnCloseSettings'); await sleep(300); await cp.screenshot({ path: path.join(out, 'ctl-closed.png') });
  await cp.click('#btnSettings'); await sleep(300);
  for (const tab of ['display', 'sounds', 'presets', 'output']) { await cp.click(`#tabs [data-tab=${tab}]`); await sleep(200); await cp.screenshot({ path: path.join(out, 'ctl-' + tab + '.png') }); }
  await cp.click('#tabs [data-tab=look]');
  await cp.selectOption('#lang', 'en'); await sleep(300); await cp.screenshot({ path: path.join(out, 'ctl-en.png') });
  await cp.selectOption('#lang', 'de'); await cp.click('#tabs [data-tab=colors]');
  // Zeitfeld-Validierung + Regel anlegen
  await cp.click('#tabs [data-tab=colors]'); await cp.click('[data-act=addRule]'); await sleep(150);
  const rules = await cp.evaluate(() => window.__settings().colors.rules.length); console.log('Regeln nach Add:', rules);
  await cp.fill('#setTime', 'abc'); await cp.click('#btnSet'); console.log('ungültig -> bad:', await cp.evaluate(() => document.getElementById('setTime').classList.contains('bad')));
  await cp.fill('#targetTime', '23:59:30'); await cp.click('#btnTarget'); await sleep(300);
  console.log('Ziel:', await cp.evaluate(() => JSON.stringify([__engine.snapshot().state, __engine.snapshot().targetLabel])));
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
