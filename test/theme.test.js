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
  const th = p => p.evaluate(() => document.documentElement.dataset.theme);
  // System hell -> auto = hell; System dunkel -> auto = dunkel
  for (const [scheme, exp] of [['light', 'light'], ['dark', 'dark']]) {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 1360, height: 900 } }); const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(mock);
    await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
    assert.strictEqual(await th(p), exp, 'auto folgt System ' + scheme); await ctx.close();
  }
  console.log('ok Automatik folgt dem System');
  const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 1360, height: 900 } }); const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(mock);
  await p.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  await p.click('#btnSettings'); await p.click('#tabs [data-tab=look]'); await sleep(200); await p.selectOption('#theme', 'dark'); await sleep(200); assert.strictEqual(await th(p), 'dark'); assert.strictEqual(await p.evaluate(() => __settings().theme), 'dark');
  await p.screenshot({ path: path.join(out, 'dark-drawer.png') });
  await p.click('#btnCloseSettings'); await p.click('[data-qmu="1"]'); await p.click('#btnStart'); await sleep(300); await p.screenshot({ path: path.join(out, 'dark-main.png') }); await p.click('#btnSettings');
  await p.click('#tabs [data-tab=sounds]'); await sleep(200); await p.screenshot({ path: path.join(out, 'dark-sounds.png') });
  await p.click('#tabs [data-tab=look]'); await sleep(200); await p.click('[data-act=changelog]'); await sleep(200); await p.screenshot({ path: path.join(out, 'dark-modal.png') }); await p.keyboard.press('Escape');
  await p.click('#tabs [data-tab=look]'); await sleep(200); await p.selectOption('#theme', 'light'); await sleep(200); assert.strictEqual(await th(p), 'light'); console.log('ok Umschalten Hell/Dunkel');
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
