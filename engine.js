'use strict';
// Timer-Engine + Protokoll-Parser (ohne Electron-Abhängigkeit, daher einzeln testbar)

// Versionsantwort: Programmname, Programmversion und Stand des Statusformats
const APP_VERSION = (() => { try { return typeof require === 'function' ? require('./package.json').version : ''; } catch (e) { return ''; } })();
const PROTOCOL_VERSION = `WVT-COUNTDOWN ${APP_VERSION || '0'} PROTOCOL 3`;
// common.js: in Node per require, im Browser (Testumgebung) als globales Common
const getCommon = () => (typeof require === 'function' ? require('./app/common.js') : globalThis.Common);
const DISPLAY_MODES = ['TIMER', 'CLOCK', 'BLACK', 'TEST'];
const pad = (n, l = 2) => String(n).padStart(l, '0');

function hms(totalSecs) {
  const a = Math.abs(Math.trunc(totalSecs));
  return `${pad(Math.floor(a / 3600))}:${pad(Math.floor((a % 3600) / 60))}:${pad(a % 60)}`;
}

// Protokoll: "25" = Minuten, "hh:mm:ss" = Stunden/Minuten/Sekunden. Sonst null.
function parseProtocolTime(str) {
  str = String(str || '').trim();
  if (/^\d+$/.test(str)) return parseInt(str, 10) * 60;
  const m = str.match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
  if (m) {
    const [h, mi, s] = [+m[1], +m[2], +m[3]];
    if (mi > 59 || s > 59) return null;
    return h * 3600 + mi * 60 + s;
  }
  return null;
}

function createEngine(opts) {
  const getSettings = opts.getSettings;
  const onSound = opts.onSound || (() => {});
  const external = opts.external || {}; // Rückgriffe auf den Kern (Uhr-Einblendung, Presets)
  const nowFn = opts.now || Date.now;

  const s = {
    kind: 'countdown',      // countdown | stopwatch
    state: 'STOPPED',       // STOPPED | PLAYING | PAUSED
    durationMs: 10 * 60000, // zuletzt gesetzte Dauer
    refMs: 10 * 60000,      // Bezugsgröße für %-Regeln: Dauer, mit ±-Tasten mitverschoben
    baseMs: 10 * 60000,
    startReal: 0,
    speed: 1,               // Timewarp-Faktor
    ended: false,           // Nullpunkt wurde erreicht
    overSince: null,        // Zeitpunkt des Nullpunkts, falls die Zeit dort anhält (kein Hochzählen)
    display: 'TIMER',
    clockStyle: null,       // null = aus Einstellungen
    message: { text: '', urgent: false },
    fired: new Set(),
    targetLabel: '',
  };

  // Schwelle einer Regel/Aktion in Sekunden: absolut (at) oder in % der Bezugsdauer (nur Countdown)
  const thrSecs = tr => (tr.unit === 'pct' ? (s.refMs / 1000) * (Number(tr.pct) || 0) / 100 : tr.at);
  const triggers = () => (getSettings().sounds || []).filter(t => t.enabled !== false);

  function value(t = nowFn()) {
    if (s.state !== 'PLAYING') return s.baseMs;
    const el = (t - s.startReal) * s.speed;
    return s.kind === 'countdown' ? s.baseMs - el : s.baseMs + el;
  }
  function rebase(t = nowFn()) { s.baseMs = value(t); s.startReal = t; }

  function resetFired() {
    s.fired.clear();
    if (s.kind !== 'countdown') return;
    const v = value();
    for (const tr of triggers()) if (v <= thrSecs(tr) * 1000) s.fired.add(tr.id);
  }
  function unfire() {
    const v = value();
    for (const id of [...s.fired]) {
      const tr = triggers().find(x => x.id === id);
      if (!tr || v > thrSecs(tr) * 1000) s.fired.delete(id);
    }
  }

  // ---------- Aktionen (true = ok, false = INVALID) ----------
  function go() {
    const t = nowFn();
    if (s.state === 'PLAYING') return false;
    if (s.state === 'STOPPED') {
      if (s.kind === 'countdown') { s.baseMs = s.durationMs; s.refMs = s.durationMs; s.ended = false; s.overSince = null; }
      resetFired();
    }
    s.startReal = t; s.state = 'PLAYING';
    return true;
  }
  function pause() {
    if (s.state !== 'PLAYING') return false;
    rebase(); s.state = 'PAUSED'; return true;
  }
  function togglePause() {
    if (s.state === 'PLAYING') return pause();
    if (s.state === 'PAUSED') return go();
    return false;
  }
  function reset({ keepKind = false } = {}) {
    s.state = 'STOPPED'; s.ended = false; s.overSince = null; s.targetLabel = '';
    if (!keepKind) s.kind = 'countdown';
    s.baseMs = s.kind === 'countdown' ? s.durationMs : 0;
    s.refMs = s.durationMs;
    resetFired();
    return true;
  }
  function setDuration(sec) {
    s.kind = 'countdown'; s.durationMs = Math.max(0, Math.round(sec * 1000));
    return reset();
  }
  function jog(deltaSec, allowStopped = false) {
    const d = deltaSec * 1000;
    if (s.state === 'STOPPED') {
      if (!allowStopped) return false;
      if (s.kind === 'countdown') { s.durationMs = Math.max(0, s.durationMs + d); s.baseMs = s.durationMs; s.refMs = s.durationMs; s.ended = false; s.overSince = null; resetFired(); }
      else s.baseMs = Math.max(0, s.baseMs + d);
      return true;
    }
    rebase();
    if (s.kind === 'countdown') {
      s.baseMs += d; s.refMs = Math.max(1, s.refMs + d);
      if (s.baseMs > 0 && s.ended) s.ended = false; s.overSince = null; // aus der Überzeit zurück
    } else s.baseMs = Math.max(0, s.baseMs + d);
    unfire();
    return true;
  }
  function stopwatch() {
    s.kind = 'stopwatch'; s.state = 'STOPPED'; s.ended = false; s.overSince = null; s.baseMs = 0; s.targetLabel = ''; s.fired.clear();
    return true;
  }
  function targetTime(h, m, sec = 0) {
    const t = new Date(nowFn());
    const tg = new Date(t.getFullYear(), t.getMonth(), t.getDate(), h, m, sec, 0);
    if (tg.getTime() <= t.getTime()) tg.setDate(tg.getDate() + 1);
    s.kind = 'countdown'; s.speed = 1;
    s.durationMs = tg.getTime() - t.getTime();
    reset();
    s.targetLabel = `${pad(h)}:${pad(m)}${sec ? ':' + pad(sec) : ''}`;
    go();
    return true;
  }
  function timewarp(pct) {
    pct = Math.min(1000, Math.max(1, Number(pct) || 100));
    if (s.state === 'PLAYING') rebase();
    s.speed = pct / 100;
    return true;
  }
  function setDisplay(mode) {
    mode = String(mode).toUpperCase();
    if (!DISPLAY_MODES.includes(mode)) return false;
    s.display = mode; return true;
  }
  function setClockStyle(style) { s.clockStyle = style === 'analog' ? 'analog' : 'digital'; }
  function setMessage(text, urgent = false, maxLen = 200) {
    text = String(text || '').trim().slice(0, maxLen);
    s.message = { text, urgent: !!text && !!urgent };
    return true;
  }

  // ---------- Ticker ----------
  function tick() {
    if (s.state !== 'PLAYING' || s.kind !== 'countdown') return;
    const v = value();
    for (const tr of triggers()) {
      if (!s.fired.has(tr.id) && v <= thrSecs(tr) * 1000) {
        s.fired.add(tr.id);
        onSound({ ...tr, repeat: tr.repeat || 1 });
      }
    }
    if (v <= 0 && !s.ended) {
      s.ended = true;
      if (!(getSettings().colors.over || {}).countUp) { s.overSince = nowFn() + v / (s.speed || 1); s.baseMs = 0; s.state = 'STOPPED'; }
    }
  }

  function snapshot(t = nowFn()) {
    const v = value(t);
    let secs;
    if (s.kind === 'countdown') secs = v > 0 ? Math.ceil(v / 1000) : (-Math.floor(-v / 1000) || 0);
    else secs = Math.floor(v / 1000);
    return {
      kind: s.kind, state: s.state, display: s.display,
      clockStyle: s.clockStyle || getSettings().clockStyle || 'digital',
      valueMs: v, secs, over: s.kind === 'countdown' && s.ended,
      overSecs: s.kind === 'countdown' && s.ended ? Math.max(0, s.overSince != null ? Math.floor((t - s.overSince) * s.speed / 1000) : Math.floor(-v / 1000)) : 0,
      speed: s.speed, message: { ...s.message },
      endsAt: s.kind === 'countdown' && v > 0 ? t + v / s.speed : null,
      durationMs: s.durationMs, refMs: s.refMs, targetLabel: s.targetLabel, now: t,
    };
  }

  // ---------- Protokoll ----------
  function updateLine(mode, snap = snapshot()) {
    const disp = snap.display, msg = snap.message.text ? 'TRUE' : 'FALSE';
    if (mode === 3) {
      const b = v => (v ? 'TRUE' : 'FALSE');
      const S = getSettings();
      return `TIME=${snap.secs < 0 ? '-' : '+'}${hms(snap.secs)}&STATE=${snap.state}&DISPLAY=${disp}&MESSAGE=${msg}`
        + `&ALERT=${b(snap.message.urgent)}&CLOCK=${snap.clockStyle === 'analog' ? 'ANALOG' : 'DIGITAL'}`
        + `&MODE=${snap.kind === 'stopwatch' ? 'STOPWATCH' : 'COUNTDOWN'}&OVER=${b(snap.over)}`
        + `&SPEED=${Math.round(snap.speed * 100)}&OVERLAY=${b(S.clockOverlay && S.clockOverlay.enabled)}`
        + `&DURATION=${hms(snap.durationMs / 1000)}&TARGET=${snap.targetLabel || ''}`
        + `&MSGTEXT=${encodeURIComponent(snap.message.text || '')}`
        + `&SHOWN=${encodeURIComponent(getCommon().shownText(snap, S))}`;
    }
    if (mode === 2) return `TIME=${snap.secs < 0 ? '-' : '+'}${hms(snap.secs)}&STATE=${snap.state}&DISPLAY=${disp}&MESSAGE=${msg}`;
    return `${hms(snap.secs)} ${snap.state} ${disp}`;
  }

  // conn = { updates: bool, mode: 1|2 }. Rückgabe: Antwortzeile oder null.
  function handleCommand(line, conn = { updates: false, mode: 1 }) {
    line = String(line).trim();
    if (!line) return null;
    const m = line.match(/^(\S+)\s*([\s\S]*)$/);
    const cmd = m[1].toUpperCase(), arg = m[2].trim();
    const ok = b => (b ? 'OK' : 'INVALID');
    switch (cmd) {
      case 'GO': return ok(go());
      case 'PAUSE': return ok(pause());
      case 'TOGGLEPAUSE': return ok(togglePause());
      case 'RESET': {
        if (!arg) return ok(reset());
        const sec = parseProtocolTime(arg);
        if (sec === null) return 'ERROR';
        return ok(setDuration(sec));
      }
      case 'REMAINING': return String(snapshot().secs);
      case 'STATE': return s.state;
      case 'JOG': {
        if (!/^[+-]?\d+(\.\d+)?$/.test(arg)) return 'ERROR';
        return ok(jog(parseFloat(arg) * 60, true)); // auch im Stopp-Zustand (wie in der Steuerung): ändert die geladene Dauer
      }
      case 'DISPLAY': {
        const a = arg.toUpperCase();
        if (a === 'ANALOG') { setClockStyle('analog'); return ok(setDisplay('CLOCK')); } // Erweiterung
        if (a === 'DIGITAL') { setClockStyle('digital'); return ok(setDisplay('CLOCK')); } // Erweiterung
        return DISPLAY_MODES.includes(a) ? ok(setDisplay(a)) : 'ERROR';
      }
      case 'UPDATES': {
        const a = arg.toUpperCase();
        if (a === 'ON') { conn.updates = true; return null; }
        if (a === 'OFF') { conn.updates = false; return 'OK'; }
        return 'ERROR';
      }
      case 'UPDATEMODE':
        if (arg === '1' || arg === '2' || arg === '3') { conn.mode = +arg; return 'OK'; }
        return 'ERROR';
      case 'VERSION': return 'VERSION ' + PROTOCOL_VERSION;
      case 'MESSAGE': {
        if (/^clear$/i.test(arg)) return ok(setMessage('', false, 90));
        const q = arg.match(/^["“„”](.*?)["“”]?$/s);
        if (!q) return 'ERROR';
        return ok(setMessage(q[1], false, 90));
      }
      // ----- weitere Befehle -----
      case 'STOPWATCH': return ok(stopwatch());
      case 'TIMEWARP': {
        if (!/^\d+(\.\d+)?$/.test(arg)) return 'ERROR';
        return ok(timewarp(parseFloat(arg)));
      }
      case 'TARGET': {
        const t = arg.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
        if (!t || +t[1] > 23 || +t[2] > 59 || +(t[3] || 0) > 59) return 'ERROR';
        return ok(targetTime(+t[1], +t[2], +(t[3] || 0)));
      }
      case 'OVERLAY': {
        const a = arg.toUpperCase();
        if (!['ON', 'OFF', 'TOGGLE'].includes(a) || !external.overlay) return 'ERROR';
        return ok(external.overlay(a));
      }
      case 'PRESET': {
        if (!/^\d+$/.test(arg) || !external.preset) return 'ERROR';
        return ok(external.preset(+arg));
      }
      case 'ALERT': {
        if (/^clear$/i.test(arg)) return ok(setMessage('', false, 90));
        const q = arg.match(/^["“„”](.*?)["“”]?$/s);
        if (!q) return 'ERROR';
        return ok(setMessage(q[1], true, 90));
      }
      default: return 'ERROR';
    }
  }

  return {
    state: s, value, snapshot, tick, handleCommand, updateLine, resetFired,
    go, pause, togglePause, reset, setDuration, jog, stopwatch, targetTime, timewarp,
    setDisplay, setClockStyle, setMessage,
  };
}

// UDP-Broadcast-Paket (20 Zeichen): "WVTCD:" ± 6-stellige Sekunden, Timer-ID (hex), Farbe, Blinken, 4 unbenutzt
function buildUdpPacket(snap, timerId = 0, color = 'G', blink = 0) {
  const secs = Math.min(999999, Math.abs(snap.secs));
  const sign = snap.secs < 0 ? '-' : '+';
  const id = (timerId & 15).toString(16).toUpperCase();
  return Buffer.from('WVTCD:' + sign + String(secs).padStart(6, '0') + id + color + blink + '0000', 'ascii');
}

module.exports = { createEngine, buildUdpPacket, parseProtocolTime, hms, PROTOCOL_VERSION };
