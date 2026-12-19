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
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  cp.on('pageerror', e => errors.push(e.message)); cp.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await cp.addInitScript("window.queryLocalFonts = async () => Array.from({length: 80}, (_, i) => ({ family: 'Font' + i }));"); await cp.addInitScript(mock); await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  // Timewarp-Slider breit
  const w = await cp.$eval('#twRange', e => e.getBoundingClientRect().width); assert.ok(w >= 260, 'Slider breit: ' + w); console.log('ok Timewarp-Slider breit:', Math.round(w), 'px');
  await cp.screenshot({ path: path.join(out, 'v182-main.png') });
  // %-Regeln
  await cp.click('#btnSettings'); await cp.click('#tabs [data-tab=colors]'); await sleep(200);
  await cp.selectOption('[data-path="colors.rules.0.unit"]', 'pct'); await sleep(200);
  assert.ok(await cp.isVisible('[data-path="colors.rules.0.pct"]')); await cp.fill('[data-path="colors.rules.0.pct"]', '25'); await cp.dispatchEvent('[data-path="colors.rules.0.pct"]', 'change'); await sleep(150);
  assert.deepStrictEqual(await cp.evaluate(() => { const r = __settings().colors.rules[0]; return [r.unit, r.pct]; }), ['pct', 25]);
  await cp.screenshot({ path: path.join(out, 'v182-colors.png') });
  await cp.click('#tabs [data-tab=sounds]'); await sleep(200); await cp.selectOption('[data-path="sounds.0.unit"]', 'pct'); await sleep(200);
  assert.ok(await cp.isVisible('[data-path="sounds.0.pct"]')); await cp.screenshot({ path: path.join(out, 'v182-sounds.png') });
  await cp.selectOption('[data-path="sounds.0.unit"]', 'time'); await sleep(150); assert.ok(await cp.isVisible('[data-path="sounds.0.at"]')); console.log('ok %-Auswahl bei Farbregeln und Aktionen');
  // Schrift: nur Ausgabebild, Liste scrollbar mit Vorschau
  await cp.click('#tabs [data-tab=display]'); await sleep(200);
  const guiFont = () => cp.evaluate(() => getComputedStyle(document.body).fontFamily);
  const g0 = await guiFont(); assert.ok(/Segoe UI/.test(g0), g0);
  await cp.click('[data-act=fontLoad]'); await sleep(300);
  assert.ok(await cp.isVisible('#fontBox'));
  const sc = await cp.$eval('#fontBox', e => ({ sh: e.scrollHeight, ch: e.clientHeight, oy: getComputedStyle(e).overflowY })); assert.ok(sc.sh > sc.ch && sc.oy === 'auto', JSON.stringify(sc));
  await cp.$eval('#fontBox', e => { e.scrollTop = 400; }); assert.ok((await cp.$eval('#fontBox', e => e.scrollTop)) > 0, 'Liste scrollt');
  const ff = await cp.$$eval('#fontBox .fi', els => els.slice(0, 5).map(e => [e.dataset.font, e.style.fontFamily])); assert.ok(ff.every(([n, f]) => f.startsWith(n + ',')), JSON.stringify(ff));
  await cp.fill('#fontIn', 'Font7'); await sleep(200); assert.ok((await cp.$$eval('#fontBox .fi', e => e.length)) <= 12);
  await cp.click('#fontBox .fi[data-font="Font7"]'); await sleep(200);
  assert.strictEqual(await cp.evaluate(() => __settings().fontFamily), 'Font7');
  assert.strictEqual(await guiFont(), g0, 'Steuerung bleibt unverändert');
  const pv = cp.frames().find(f => f !== cp.mainFrame()); assert.ok(/Font7/.test(await pv.evaluate(() => getComputedStyle(document.body).fontFamily)), 'Ausgabebild übernimmt die Schrift');
  assert.ok(/Font7/.test(await cp.$eval('#fontPrev', e => e.style.fontFamily)));
  await cp.screenshot({ path: path.join(out, 'v182-font.png') });
  await cp.click('[data-act=fontDefault]'); await sleep(200); assert.strictEqual(await cp.evaluate(() => __settings().fontFamily), '');
  assert.ok(/Segoe UI/.test(await pv.evaluate(() => getComputedStyle(document.body).fontFamily))); console.log('ok Schriftliste scrollt, Vorschau je Eintrag, nur Ausgabebild, Standard-Knopf');
  // Gesamt-Reset
  await cp.evaluate(() => { __settings().colors.base.fg = '#123456'; __settings().presetAutoStart = true; });
  await cp.click('#tabs [data-tab=look]'); await sleep(200); await cp.click('[data-act=resetAll]'); await sleep(200); assert.ok(await cp.isVisible('#modal')); await cp.screenshot({ path: path.join(out, 'v182-reset.png') });
  await cp.click('#mBtns button:nth-child(2)'); await sleep(400);
  assert.strictEqual(await cp.evaluate(() => __settings().colors.base.fg), '#ffffff'); assert.strictEqual(await cp.evaluate(() => __settings().presetAutoStart), false); console.log('ok Gesamt-Reset');
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
