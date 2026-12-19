'use strict';
// Kern ohne Electron: Einstellungen (laden/speichern), Engine, Befehle. Einzeln testbar.
const fs = require('fs');
const { createEngine } = require('./engine');
const { runAction } = require('./actions');

const DEFAULTS = {
  theme: 'auto', // auto | light | dark (Steuerung)
  lang: 'de',
  fontFamily: '',            // leer = Standard (Segoe UI)
  timeFormat: 'auto',        // auto | hms | ms
  clockFormat: 'hms',        // hms | hm
  clockStyle: 'digital',     // digital | analog
  analogSmooth: true,
  messagePos: 'below',       // below | above
  messageColor: '#ffd24a',
  colors: {
    accent: '#e78f0a',
    blinkMode: 'text',       // text | invert
    base: { fg: '#ffffff', bg: '#000000' },
    rules: [
      { at: 300, fg: '#ffb000', bg: '#000000', blink: false },
      { at: 60, fg: '#ff3b30', bg: '#000000', blink: false },
    ],
    over: { fg: '#ffffff', bg: '#c40000', blink: true, countUp: true },
    clockFg: '#ffffff', clockBg: '#000000',
  },
  presets: [
    { label: '', sec: 60 }, { label: '', sec: 300 }, { label: '', sec: 600 },
    { label: '', sec: 900 }, { label: '', sec: 1200 }, { label: '', sec: 1800 },
  ],
  presetAutoStart: false,
  jogSteps: [60, 600],
  quickMessages: ['Bitte zum Ende kommen', 'Noch 5 Minuten', 'Zeit überschritten – bitte abschließen'],
  sounds: [{ id: 't1', enabled: true, at: 0, type: 'sound', sound: 'builtin:gong', repeat: 1 }], // Aktionen bei Restzeit (sound | tcp | udp)
  customSounds: [],
  soundVolume: 0.8,
  clockOverlay: { enabled: false, pos: 'tr', x: 90, y: 8 }, // pos: Preset oder 'custom' (Mittelpunkt in Prozent)
  urgentColors: { text: '#ffffff', bg1: '#d40000', bg2: '#8f0000' }, // auffällige Nachricht: Textfarbe, Hintergrund (wechselt zwischen 1 und 2)
  logo: {
    monitor: false, web: false, opacity: 100, plate: true, hideOnUrgent: true,
    // je Anzeigemodus: an/aus, Position (Preset oder 'custom' = Prozent von Breite/Höhe, Mittelpunkt des Logos)
    modes: {
      TIMER: { on: true, pos: 'br', x: 90, y: 90, size: 16 }, CLOCK: { on: false, pos: 'br', x: 90, y: 90, size: 16 },
      BLACK: { on: false, pos: 'br', x: 90, y: 90, size: 16 }, TEST: { on: false, pos: 'br', x: 90, y: 90, size: 16 },
    },
    customUrl: '', customFile: '', customV: 0,
  },
  test: { outline: true, safeAreas: false, text: { enabled: false, value: '', pos: 'c', x: 50, y: 50, size: 6, color: '#ffffff' } },
  output: { displayId: 'auto', fullscreen: true, visible: true, autoStart: true },
  udp: { enabled: true, address: '255.255.255.255' },
  osc: { enabled: false, port: 8000 }, // OSC-Empfang (QLab, grandMA, Companion ...)
  layout: { left: ['live', 'control'], right: ['message', 'timewarp'] }, // Reihenfolge der Blöcke (Steuerung)
  timerId: 0,
  web: {
    enabled: false, port: 61080, pin: '', display: true, control: true, settings: false,
    allow: { startStop: true, time: true, timewarp: true, message: true, display: true, mode: true },
  },
};

const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const clone = o => JSON.parse(JSON.stringify(o));
function mergeDeep(base, add) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  for (const k of Object.keys(add || {})) {
    out[k] = isObj(add[k]) && isObj(base[k]) ? mergeDeep(base[k], add[k]) : add[k];
  }
  return out;
}

// Befehl -> Rechtegruppe (für die Weboberfläche)
const CMD_GROUP = {
  go: 'startStop', pause: 'startStop', togglePause: 'startStop', stop: 'startStop',
  setDuration: 'time', preset: 'time', jog: 'time',
  timewarp: 'timewarp', target: 'timewarp',
  message: 'message', clearMessage: 'message',
  display: 'display', clockStyle: 'display', overlay: 'display',
  stopwatch: 'mode', countdownMode: 'mode',
};

// Alte Einstellungen (1.1.x): logo.modes.X war ein Wahrheitswert, logo.pos galt für alle Modi
function migrate(s) {
  if (s && Array.isArray(s.jogSteps) && s.jogSteps.join() === '10,60,300') s.jogSteps = [60, 600];
  const lg = s && s.logo;
  if (lg && lg.modes) {
    for (const m of Object.keys(lg.modes)) {
      if (typeof lg.modes[m] === 'boolean') lg.modes[m] = { on: lg.modes[m], pos: lg.pos || 'br' };
    }
  }
  if (lg && lg.modes && lg.size != null) {
    for (const m of Object.keys(lg.modes)) if (lg.modes[m] && lg.modes[m].size == null) lg.modes[m].size = lg.size;
  }
  if (lg) { delete lg.pos; delete lg.size; }
  return s;
}

function createCore({ settingsFile, now } = {}) {
  let settings = clone(DEFAULTS);
  const hooks = { playSound() {}, toast() {}, settingsChanged() {} };

  function load() {
    try { settings = clone(mergeDeep(DEFAULTS, migrate(JSON.parse(fs.readFileSync(settingsFile, 'utf8'))))); } catch (e) { settings = clone(DEFAULTS); }
  }
  let saveTimer = null;
  function persist() {
    if (!settingsFile) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); } catch (e) {} }, 300);
  }
  function flush() {
    if (!settingsFile) return;
    clearTimeout(saveTimer);
    try { fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); } catch (e) {}
  }

  const engine = createEngine({
    getSettings: () => settings, now, onSound: a => dispatch(a),
    external: {
      // OVERLAY ON|OFF|TOGGLE (TCP)
      overlay: op => {
        const cur = !!settings.clockOverlay.enabled;
        const want = op === 'TOGGLE' ? !cur : op === 'ON';
        if (want !== cur) saveSettings({ clockOverlay: { enabled: want } });
        return true;
      },
      // PRESET n (TCP): wie ein Klick auf Preset n
      preset: n => {
        const p = settings.presets[n - 1];
        if (!p) return false;
        engine.setDuration(p.sec); if (settings.presetAutoStart) engine.go();
        return true;
      },
    },
  });
  function dispatch(a) {
    runAction(a, { playSound: s => hooks.playSound({ ...s, volume: settings.soundVolume }) })
      .then(r => { if (!r.ok) hooks.toast(`${String(a.type || '').toUpperCase()} ${a.host || ''}:${a.port || ''} – ${r.error}`); });
  }

  // partial: oberste Schlüssel werden tief gemischt, Arrays ersetzt. opts.web = Anfrage aus dem Web (eingeschränkt)
  function saveSettings(partial, opts = {}) {
    partial = clone(partial || {});
    if (opts.web) {
      delete partial.output; delete partial.web; delete partial.customSounds; delete partial.osc;
      if (partial.logo) { delete partial.logo.customUrl; delete partial.logo.customFile; delete partial.logo.customV; }
    }
    const before = {};
    for (const k of Object.keys(partial)) before[k] = JSON.stringify(settings[k]);
    settings = mergeDeep(settings, partial);
    const changed = Object.keys(partial).filter(k => JSON.stringify(settings[k]) !== before[k]);
    engine.resetFired();
    persist();
    if (changed.length) hooks.settingsChanged(changed, opts.source);
    return changed;
  }

  // Ersetzt alle Einstellungen (Konfiguration laden); fehlende Werte kommen aus den Standardwerten
  function replaceSettings(full, opts = {}) {
    settings = clone(mergeDeep(DEFAULTS, migrate(clone(full))));
    engine.resetFired();
    persist();
    hooks.settingsChanged(Object.keys(settings), opts.source);
  }

  // Version der Einstellungen für Browser: ohne PIN und ohne Dateipfade
  function settingsForWeb() {
    const s = clone(settings);
    s.web.hasPin = !!s.web.pin; s.web.pin = '';
    s.customSounds = s.customSounds.map(c => ({ id: c.id, name: c.name, url: '' }));
    delete s.logo.customFile; s.logo.customUrl = s.logo.customUrl ? 'custom' : '';
    return s;
  }

  function cmd(name, arg) {
    switch (name) {
      case 'go': return engine.go();
      case 'pause': return engine.pause();
      case 'togglePause': return engine.togglePause() || engine.go();
      case 'stop': return engine.reset({ keepKind: true });
      case 'setDuration': return engine.setDuration(Number(arg) || 0);
      case 'preset': engine.setDuration(Number(arg) || 0); if (settings.presetAutoStart) engine.go(); return true;
      case 'jog': return engine.jog(Number(arg) || 0, true);
      case 'stopwatch': return engine.stopwatch();
      case 'countdownMode': return engine.reset();
      case 'target': return engine.targetTime(Number(arg.h) || 0, Number(arg.m) || 0, Number(arg.s) || 0);
      case 'timewarp': return engine.timewarp(Number(arg));
      case 'display': return engine.setDisplay(arg);
      case 'clockStyle': engine.setClockStyle(arg); engine.setDisplay('CLOCK'); return true;
      case 'message': return engine.setMessage(arg.text, arg.urgent, 200);
      case 'clearMessage': return engine.setMessage('', false);
      case 'overlay': saveSettings({ clockOverlay: { enabled: !settings.clockOverlay.enabled } }); return true;
      case 'testAction': return runAction(arg, { playSound: () => {} });
      default: return false;
    }
  }

  return { engine, hooks, load, flush, persist, saveSettings, replaceSettings, settingsForWeb, cmd, getSettings: () => settings };
}

module.exports = { migrate, createCore, DEFAULTS, CMD_GROUP, mergeDeep, clone };
