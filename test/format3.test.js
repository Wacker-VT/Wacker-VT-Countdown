'use strict';
// UPDATEMODE 3, OVERLAY, PRESET: node test/format3.test.js
const assert = require('assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { createCore } = require('../core');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wvt3-'));
let fake = Date.now();
const core = createCore({ settingsFile: path.join(dir, 's.json'), now: () => fake });
core.load();
const e = core.engine, conn = { updates: false, mode: 1 };
const h = c => e.handleCommand(c, conn);
const line = () => e.updateLine(3, e.snapshot(fake));
const kv = l => Object.fromEntries(l.split('&').map(p => p.split('=')));

assert.strictEqual(h('UPDATEMODE 3'), 'OK'); assert.strictEqual(conn.mode, 3);
assert.strictEqual(h('UPDATEMODE 4'), 'ERROR');
h('RESET 10');
assert.strictEqual(line(), 'TIME=+00:10:00&STATE=STOPPED&DISPLAY=TIMER&MESSAGE=FALSE&ALERT=FALSE&CLOCK=DIGITAL&MODE=COUNTDOWN&OVER=FALSE&SPEED=100&OVERLAY=FALSE&DURATION=00:10:00&TARGET=&MSGTEXT=&SHOWN=10%3A00');
console.log('ok Format 3 Grundzustand');

h('MESSAGE "dezent"'); let k = kv(line()); assert.strictEqual(k.MESSAGE, 'TRUE'); assert.strictEqual(k.ALERT, 'FALSE');
h('ALERT "laut"'); k = kv(line()); assert.strictEqual(k.MESSAGE, 'TRUE'); assert.strictEqual(k.ALERT, 'TRUE');
h('MESSAGE CLEAR'); k = kv(line()); assert.strictEqual(k.MESSAGE, 'FALSE'); assert.strictEqual(k.ALERT, 'FALSE');
h('DISPLAY ANALOG'); k = kv(line()); assert.strictEqual(k.CLOCK, 'ANALOG'); assert.strictEqual(k.DISPLAY, 'CLOCK');
h('DISPLAY DIGITAL'); assert.strictEqual(kv(line()).CLOCK, 'DIGITAL');
h('DISPLAY TIMER'); h('TIMEWARP 150'); assert.strictEqual(kv(line()).SPEED, '150'); h('TIMEWARP 100');
console.log('ok ALERT, CLOCK, SPEED');

assert.strictEqual(h('OVERLAY ON'), 'OK'); assert.strictEqual(kv(line()).OVERLAY, 'TRUE'); assert.strictEqual(core.getSettings().clockOverlay.enabled, true);
assert.strictEqual(h('OVERLAY TOGGLE'), 'OK'); assert.strictEqual(kv(line()).OVERLAY, 'FALSE');
assert.strictEqual(h('OVERLAY off'), 'OK'); assert.strictEqual(kv(line()).OVERLAY, 'FALSE');
assert.strictEqual(h('OVERLAY MAYBE'), 'ERROR'); assert.strictEqual(h('OVERLAY'), 'ERROR');
console.log('ok OVERLAY');

const p1 = core.getSettings().presets[0];
assert.strictEqual(h('PRESET 1'), 'OK'); assert.strictEqual(e.snapshot(fake).durationMs, p1.sec * 1000); assert.strictEqual(e.snapshot(fake).state, 'STOPPED');
core.saveSettings({ presetAutoStart: true }); assert.strictEqual(h('PRESET 1'), 'OK'); assert.strictEqual(e.snapshot(fake).state, 'PLAYING'); core.saveSettings({ presetAutoStart: false });
assert.strictEqual(h('PRESET 99'), 'INVALID'); assert.strictEqual(h('PRESET 0'), 'INVALID'); assert.strictEqual(h('PRESET x'), 'ERROR'); assert.strictEqual(h('PRESET'), 'ERROR');
console.log('ok PRESET');

h('RESET 1'); h('GO'); fake += 61000; e.tick(fake); k = kv(line()); assert.strictEqual(k.OVER, 'TRUE'); assert.ok(k.TIME.startsWith('-'));
h('STOPWATCH'); k = kv(line()); assert.strictEqual(k.MODE, 'STOPWATCH'); assert.strictEqual(k.OVER, 'FALSE');
h('RESET 5'); h('TARGET 23:59:30'); k = kv(line()); assert.strictEqual(k.TARGET, '23:59:30'); assert.ok(/^\d\d:\d\d:\d\d$/.test(k.DURATION));
console.log('ok OVER, MODE, TARGET');

// MSGTEXT
const T1 = 'Fragen & Antworten = ä ö ü, 100 %';
assert.strictEqual(h('RESET 10') && kv(line()).MSGTEXT === '', true);
h(`MESSAGE "${T1}"`); let L = line(); assert.strictEqual(decodeURIComponent(kv(L).MSGTEXT), T1); assert.ok(!/[&=]/.test(L.split('&MSGTEXT=')[1].split('&SHOWN=')[0]));
h('ALERT "STOP – Zeit ist um"'); k = kv(line()); assert.strictEqual(k.ALERT, 'TRUE'); assert.strictEqual(decodeURIComponent(k.MSGTEXT), 'STOP – Zeit ist um');
h('MESSAGE CLEAR'); assert.strictEqual(kv(line()).MSGTEXT, '');
const long = 'x'.repeat(150); core.cmd('message', { text: long, urgent: false }); assert.strictEqual(decodeURIComponent(kv(line()).MSGTEXT), long);
core.cmd('message', { text: '', urgent: false });
console.log('ok MSGTEXT');


// SHOWN: Haupttext der Ausgabe
{
  const shown = () => decodeURIComponent(kv(line()).SHOWN);
  const hh = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  h('DISPLAY TIMER');
  h('RESET 10'); assert.strictEqual(shown(), '10:00');
  h('RESET 1:05:00'); assert.strictEqual(shown(), '1:05:00'.replace(/^1/, '01'));
  core.saveSettings({ timeFormat: 'hms' }); h('RESET 10'); assert.strictEqual(shown(), '00:10:00');
  core.saveSettings({ timeFormat: 'ms' }); h('RESET 90'); assert.strictEqual(shown(), '90:00');
  core.saveSettings({ timeFormat: 'auto' }); h('RESET 1'); h('GO'); fake += 61000; e.tick(fake); assert.strictEqual(shown().startsWith('-'), true); assert.strictEqual(kv(line()).OVER, 'TRUE');
  h('RESET 10');
  core.saveSettings({ clockFormat: 'hms' }); h('DISPLAY CLOCK'); const d = new Date(fake);
  assert.strictEqual(shown(), hh(d) + ':' + String(d.getSeconds()).padStart(2, '0'));
  core.saveSettings({ clockFormat: 'hm' }); assert.strictEqual(shown(), hh(d));
  const digHm = shown(); h('DISPLAY ANALOG'); assert.strictEqual(kv(line()).CLOCK, 'ANALOG'); assert.strictEqual(kv(line()).DISPLAY, 'CLOCK');
  assert.strictEqual(shown(), hh(d)); assert.strictEqual(shown(), digHm);
  core.saveSettings({ clockFormat: 'hms' }); assert.strictEqual(shown(), hh(d) + ':' + String(d.getSeconds()).padStart(2, '0'));
  h('DISPLAY BLACK'); assert.strictEqual(shown(), ''); h('DISPLAY TEST'); assert.strictEqual(shown(), '');
  h('DISPLAY DIGITAL'); h('DISPLAY TIMER');
  console.log('ok SHOWN (Timer, Uhr digital/analog, Schwarz, Test)');
}

// Format 1 und 2 unverändert
conn.mode = 2; h('RESET 10'); assert.strictEqual(e.updateLine(2, e.snapshot(fake)), 'TIME=+00:10:00&STATE=STOPPED&DISPLAY=TIMER&MESSAGE=FALSE');
assert.strictEqual(e.updateLine(1, e.snapshot(fake)), '00:10:00 STOPPED TIMER'); assert.ok(!e.updateLine(2, e.snapshot(fake)).includes('MSGTEXT') && !e.updateLine(2, e.snapshot(fake)).includes('SHOWN'));
console.log('ok Format 1 und 2 unverändert'); console.log('FORMAT3 OK');
