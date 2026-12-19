'use strict';
const path = require('path'); const assert = require('assert');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const harness = require('./webharness');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const h = harness(61485, { pin: '', settings: false, display: true, control: true }); await sleep(300);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const errors = [];
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto('http://127.0.0.1:61485/display'); await sleep(1200);
  const st = await p.evaluate(() => { const v = document.querySelector('video'); return v ? { paused: v.paused, muted: v.muted, loop: v.loop, srcs: v.querySelectorAll('source').length } : null; });
  assert.ok(st && st.muted && st.loop && st.srcs === 2, JSON.stringify(st)); assert.strictEqual(st.paused, false, 'Video läuft'); console.log('ok Display hält den Bildschirm wach (Endlos-Video läuft)', JSON.stringify(st));
  h.stop(); console.log('FEHLER:', errors.length ? errors.join('\n') : 'keine'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
