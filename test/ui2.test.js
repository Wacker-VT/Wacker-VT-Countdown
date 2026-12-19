'use strict';
const fs = require('fs'); const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const root = path.join(__dirname, '..');
const defaults = fs.readFileSync(path.join(root, 'core.js'), 'utf8').match(/const DEFAULTS = (\{[\s\S]*?\n\});/)[1];
const mock = fs.readFileSync(path.join(__dirname, 'mockapi.js'), 'utf8').replace('/*ENGINE*/', fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace('/*DEFAULTS*/', defaults);
const out = path.join(root, 'test', 'shots'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const harness = require('./webharness');
(async () => {
  const browser = await chromium.launch(); const errors = [];
  const watch = (p, n) => { p.on('pageerror', e => errors.push(n + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(n + ' console: ' + m.text())); };
  // 1) Desktop: Einzelmonitor-Warnung, Web-Tab, Logo, Changelog
  const cp = await browser.newPage({ viewport: { width: 1360, height: 900 } }); watch(cp, 'desk');
  await cp.addInitScript('window.__ONE = true;'); await cp.addInitScript(mock);
  await cp.goto('file://' + path.join(root, 'app', 'control.html')); await sleep(500);
  await cp.evaluate(() => { __settings().output.visible = false; });
  await cp.click('#btnSettings'); await cp.click('#tabs [data-tab=output]'); await sleep(200); await cp.click('[data-act=toggleOutput]');
  await sleep(200);
  assert.ok(!(await cp.$eval('#modal', m => m.hidden)), 'Warnung sichtbar'); await cp.screenshot({ path: path.join(out, 'v11-warn.png') });
  await cp.click('#mBtns button:nth-child(2)'); await sleep(200);
  assert.strictEqual(await cp.evaluate(() => __settings().output.fullscreen), false); assert.strictEqual(await cp.evaluate(() => __settings().output.visible), true); console.log('ok Warnung -> Testfenster');
  await cp.click('#tabs [data-tab=look]'); await sleep(200); await cp.click('[data-act=changelog]'); await sleep(200); assert.ok((await cp.textContent('#mBody')).includes('1.1.0')); await cp.screenshot({ path: path.join(out, 'v11-changelog.png') }); await cp.click('#mBtns button'); console.log('ok Changelog-Dialog');
  await sleep(200);
  await cp.click('#tabs [data-tab=web]'); await sleep(200); await cp.screenshot({ path: path.join(out, 'v11-webtab.png') });
  await cp.check('[data-path="web.enabled"]'); await sleep(200);
  assert.ok((await cp.textContent('#pane')).includes('http://192.168.1.20:61080/control')); console.log('ok Web-Tab zeigt URLs');
  await cp.click('#tabs [data-tab=display]'); await sleep(200); await cp.check('[data-path="logo.monitor"]'); await sleep(150);
  assert.strictEqual(await cp.evaluate(() => __settings().logo.monitor), true); await cp.screenshot({ path: path.join(out, 'v11-logo.png') }); console.log('ok Logo-Optionen');
  // 2) Ausgabe mit Logo
  const op = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); watch(op, 'out');
  await op.addInitScript(mock); await op.goto('file://' + path.join(root, 'app', 'output.html')); await sleep(300);
  await op.evaluate(() => { __settings().logo.monitor = true; __engine.setDuration(300); }); await sleep(500);
  await op.screenshot({ path: path.join(out, 'v11-out-logo.png') });
  // 3) Web mit echtem Server
  const h = harness(61481, { pin: '4711', settings: true, display: true, control: true });
  h.core.saveSettings({ logo: { web: true } }); h.core.cmd('setDuration', 300); await sleep(300);
  const url = 'http://127.0.0.1:61481';
  const dp = await browser.newPage({ viewport: { width: 1280, height: 720 } }); watch(dp, 'display');
  await dp.goto(url + '/display'); await sleep(900); await dp.screenshot({ path: path.join(out, 'v11-web-display.png') });
  for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); watch(p, name);
    await p.addInitScript("localStorage.setItem('wvt-pin','4711')");
    h.core.cmd('stop'); h.core.cmd('setDuration', 300);
    await p.goto(url + '/control'); await sleep(1200);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert.ok(!ov, name + ' horizontaler Overflow');
    await p.screenshot({ path: path.join(out, `v11-web-${name}.png`), fullPage: true });
    await p.click('#btnStart'); await sleep(300); assert.strictEqual(h.core.engine.state.state, 'PLAYING'); console.log('ok', name, 'steuert Timer');
    await p.click('#btnSettings'); await sleep(400); await p.screenshot({ path: path.join(out, `v11-web-${name}-settings.png`) });
    assert.strictEqual(await p.$('[data-tab=web]').then(e => e && e.isVisible()), false); await ctx.close();
  }
  h.stop();
  console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
