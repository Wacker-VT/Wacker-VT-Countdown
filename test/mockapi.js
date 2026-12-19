// Läuft im Browser (Playwright): bildet main.js nach, damit die GUI ohne Electron getestet werden kann
(function () {
  const module = { exports: {} };
  (function(){ /*ENGINE*/ })();
  const createEngine2 = module.exports.createEngine;
  const DEFAULTS = /*DEFAULTS*/;
  let settings = JSON.parse(JSON.stringify(DEFAULTS));
  const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
  const merge = (b, a) => { const o = { ...b }; for (const k in a) o[k] = isObj(a[k]) && isObj(b[k]) ? merge(b[k], a[k]) : a[k]; return o; };
  const cbs = { state: [], settings: [], sound: [], status: [], displays: [] };
  window.__sounds = [];
  const engine = createEngine2({ getSettings: () => settings, onSound: s => { window.__sounds.push(s); cbs.sound.forEach(f => f({ ...s, volume: 0 })); } });
  window.__engine = engine; window.__settings = () => settings;
  setInterval(() => { engine.tick(); const s = engine.snapshot(); cbs.state.forEach(f => f(s)); }, 100);
  window.api = {
    init: async () => ({ state: engine.snapshot(), settings, displays: window.__ONE ? [{ id: 1, primary: true, w: 1920, h: 1080, index: 1 }] : [{ id: 1, primary: true, w: 1920, h: 1080, index: 1 }, { id: 2, primary: false, w: 1920, h: 1080, index: 2 }], status: { tcp: 'ok', udp: 'ok', clients: 1, error: '', web: 'ok', webPort: 61080 }, network: { ips: ['192.168.1.20'], tcp: 61002, udp: 61003 }, version: '1.1.0', changelog: '# Changelog\n\n## 1.1.0', legal: { notes: '# Hinweise Haftung', license: 'MIT License', privacy: '# Datenschutz keine Daten', thirdParty: '# Drittanbieter Electron' } }),
    cmd: async (n, a) => { window.__cmds = (window.__cmds || []).concat([[n, a]]);
      switch (n) {
        case 'go': return engine.go(); case 'pause': return engine.pause(); case 'togglePause': return engine.togglePause() || engine.go();
        case 'stop': return engine.reset({ keepKind: true }); case 'setDuration': return engine.setDuration(a);
        case 'preset': engine.setDuration(a); return true; case 'jog': return engine.jog(a, true);
        case 'stopwatch': return engine.stopwatch(); case 'countdownMode': return engine.reset();
        case 'target': return engine.targetTime(a.h, a.m, a.s || 0); case 'timewarp': return engine.timewarp(a);
        case 'display': return engine.setDisplay(a); case 'clockStyle': engine.setClockStyle(a); engine.setDisplay('CLOCK'); return true;
        case 'message': return engine.setMessage(a.text, a.urgent); case 'clearMessage': return engine.setMessage('', false);
        case 'testAction': return { ok: true };
        case 'ips': return window.__IPS || ['192.168.1.20'];
        case 'overlay': settings.clockOverlay.enabled = !settings.clockOverlay.enabled; return true;
        case 'addLogo': case 'resetLogo': return true;
        case 'exportConfig': return { ok: true, size: 123456 }; case 'resetAll': settings = merge(JSON.parse(JSON.stringify(DEFAULTS)), { output: settings.output }); cbs.settings.forEach(f => f(settings)); return true; case 'importConfig': return { ok: false, error: 'format' };
        case 'toggleOutput': if (a && typeof a.fullscreen === 'boolean') settings.output.fullscreen = a.fullscreen; settings.output.visible = !settings.output.visible; return settings.output.visible; } },
    saveSettings: async p => { settings = merge(settings, p); engine.resetFired(); return true; },
    addSound: async () => settings.customSounds, removeSound: async id => ({ customSounds: [], sounds: settings.sounds }),
    onState: f => cbs.state.push(f), onSettings: f => cbs.settings.push(f), onSound: f => cbs.sound.push(f), onStatus: f => cbs.status.push(f), onToast: f => {}, onDisplays: f => cbs.displays.push(f),
  };
})();
