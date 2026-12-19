'use strict';
// Browser-Ersatz für die Electron-Schnittstelle (window.api). Wird vom Webserver vor common.js eingefügt.
(function () {
  window.__WEB__ = true;
  const role = location.pathname.indexOf('/display') === 0 ? 'display' : 'control';
  window.__perm = { startStop: false, time: false, timewarp: false, message: false, display: false, mode: false, settings: false };
  let pin = '';
  try { pin = localStorage.getItem('wvt-pin') || ''; } catch (e) {}
  const L = { state: [], settings: [], status: [] };
  let es = null, banner = null;

  function showBanner(on, text) {
    if (!banner) {
      banner = document.createElement('div');
      banner.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#c62828;color:#fff;font:700 14px/1.2 system-ui,sans-serif;text-align:center;padding:8px;display:none';
      document.addEventListener('DOMContentLoaded', () => document.body.appendChild(banner));
      if (document.body) document.body.appendChild(banner);
    }
    banner.textContent = text || '';
    banner.style.display = on ? 'block' : 'none';
  }
  const T = {
    de: { off: 'Verbindung getrennt – Anzeige nicht aktuell!', pin: 'PIN eingeben:', bad: 'Falscher PIN.', locked: 'Zu viele Versuche. Bitte eine Minute warten.', disabled: 'Diese Seite ist am Rechner deaktiviert.' },
    en: { off: 'Connection lost – display is not current!', pin: 'Enter PIN:', bad: 'Wrong PIN.', locked: 'Too many attempts. Please wait a minute.', disabled: 'This page is disabled on the computer.' },
  };
  const tt = k => (T[(navigator.language || 'de').slice(0, 2) === 'en' ? 'en' : 'de'][k]);

  async function req(path, opts = {}) {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(path, { ...opts, headers: { 'content-type': 'application/json', 'x-pin': pin } });
      if (r.status === 401) {
        const v = window.prompt(tt('pin') + (i ? '\n' + tt('bad') : ''));
        if (v === null) throw new Error('pin');
        pin = v; try { localStorage.setItem('wvt-pin', pin); } catch (e) {}
        continue;
      }
      if (r.status === 429) { alert(tt('locked')); throw new Error('locked'); }
      if (r.status === 403 && path.indexOf('/api/init') === 0) { document.title = tt('disabled'); document.body && (document.body.textContent = tt('disabled')); throw new Error('disabled'); }
      return r.json();
    }
    throw new Error('pin');
  }

  function connect() {
    if (es) es.close();
    es = new EventSource('/events?role=' + role + '&pin=' + encodeURIComponent(pin));
    es.addEventListener('state', e => { showBanner(false); const v = JSON.parse(e.data); L.state.forEach(f => f(v)); });
    es.addEventListener('settings', e => {
      const d = JSON.parse(e.data);
      Object.assign(window.__perm, d.perm);
      window.dispatchEvent(new Event('permchange'));
      L.settings.forEach(f => f(d.settings));
    });
    es.onerror = () => showBanner(true, tt('off'));
  }

  window.api = {
    init: async () => {
      const d = await req('/api/init?role=' + role);
      Object.assign(window.__perm, d.perm);
      connect();
      return d;
    },
    cmd: (name, arg) => req('/api/cmd', { method: 'POST', body: JSON.stringify({ name, arg }) }).then(r => r.result),
    saveSettings: partial => req('/api/settings', { method: 'POST', body: JSON.stringify(partial) }),
    addSound: async () => [], removeSound: async () => ({ customSounds: [], sounds: [] }),
    onState: f => L.state.push(f), onSettings: f => L.settings.push(f), onStatus: f => L.status.push(f),
    onSound: () => {}, onToast: () => {}, onDisplays: () => {},
  };
})();
