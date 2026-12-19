'use strict';
const assert = require('assert');
const { createCore } = require('../core');
global.window = undefined; const root = {}; require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../app/common.js', 'utf8'), { window: root, globalThis: root }, {});
// common.js hängt an window/globalThis
const Common = root.Common || (globalThis.Common);
let now = 1e12; const core = createCore({ now: () => now }); const e = core.engine; const fired = []; core.hooks.playSound = s => fired.push(s);
// Engine feuert über dispatch -> hooks.playSound nur bei type sound
core.saveSettings({ colors: { rules: [{ unit: 'pct', pct: 20, fg: '#o', bg: '#0', blink: false }, { at: 30, fg: '#r', bg: '#0', blink: false }] }, sounds: [{ id: 'a', enabled: true, type: 'sound', unit: 'pct', pct: 10, sound: 'builtin:beep', repeat: 1 }] });
const col = () => Common.styleFor(e.snapshot(), core.getSettings()).fg;
for (const [dur, at, exp] of [[3600, 800, '#ffffff'], [3600, 700, '#o'], [300, 70, '#ffffff'], [300, 55, '#o'], [300, 20, '#r']]) {
  e.setDuration(dur); e.go(); now += (dur - at) * 1000; e.tick(); assert.strictEqual(col(), exp, `Dauer ${dur}s, Rest ${at}s`); e.reset();
}
console.log('ok Farbregel in % (60-min-Timer wird früher orange als 5-min-Timer)');
// Aktion bei 10 %
e.setDuration(600); e.go(); fired.length = 0; now += 539000; e.tick(); assert.strictEqual(fired.length, 0); now += 2000; e.tick(); assert.strictEqual(fired.length, 1); now += 5000; e.tick(); assert.strictEqual(fired.length, 1); console.log('ok Aktion in % löst einmal bei 10 % aus');
// ±-Tasten verschieben die Bezugsgröße
e.reset(); e.setDuration(600); e.go(); e.jog(600, false); assert.strictEqual(e.snapshot().refMs, 1200000); console.log('ok ±-Tasten verschieben die Bezugsgröße');
// Stoppuhr ignoriert %-Regeln
e.stopwatch(); assert.strictEqual(Common.styleFor(e.snapshot(), core.getSettings()).fg, '#ffffff'); console.log('PCT OK');
