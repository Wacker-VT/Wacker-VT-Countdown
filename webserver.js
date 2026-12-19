'use strict';
// Kleiner Webserver (ohne Zusatzpakete): /display (Spiegel), /control (Steuerung), API + Server-Sent-Events
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { CMD_GROUP } = require('./core');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};
const APP_FILES = new Set(['common.js', 'output.js', 'control.js', 'i18n.js', 'webapi.js', 'qr.js', 'egg.js', 'control.css', 'output.css', 'wvt-theme.css']);
const ASSET_FILES = new Set(['logo.png', 'logo.svg', 'logo-dark.svg', 'icon.png', 'icon.svg']);

function createWebServer({ core, appDir, assetsDir, version = '', changelog = '', legal = {}, onStatus, onClients }) {
  let server = null;
  const clients = new Set();
  const status = { state: 'off', port: 0, error: '' };
  const fails = new Map(); // IP -> { n, t } gegen PIN-Raten
  const emit = () => onStatus && onStatus({ ...status });
  const W = () => core.getSettings().web;

  function permFor(role) {
    const w = W();
    if (role !== 'control') return { startStop: false, time: false, timewarp: false, message: false, display: false, mode: false, settings: false };
    return { ...w.allow, settings: !!(w.settings && w.pin) };
  }
  function pinOk(req, u) {
    const pin = W().pin;
    if (!pin) return true;
    const ip = req.socket.remoteAddress;
    const f = fails.get(ip);
    if (f && f.n >= 8 && Date.now() - f.t < 60000) return 'locked';
    const given = String(req.headers['x-pin'] || u.searchParams.get('pin') || '');
    const a = Buffer.from(given), b = Buffer.from(pin);
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!ok) fails.set(ip, { n: (f && Date.now() - f.t < 60000 ? f.n : 0) + 1, t: Date.now() }); else fails.delete(ip);
    return ok;
  }
  function roleAllowed(role) { const w = W(); return role === 'control' ? w.control : role === 'display' ? w.display : false; }

  function send(res, code, body, type = 'text/plain; charset=utf-8', extra = {}) {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
    res.end(body);
  }
  const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8');
  function readBody(req) {
    return new Promise((resolve, reject) => {
      let d = ''; req.on('data', c => { d += c; if (d.length > 200000) { reject(new Error('too large')); req.destroy(); } });
      req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(e); } });
      req.on('error', reject);
    });
  }
  function page(res, file) {
    let h = fs.readFileSync(path.join(appDir, file), 'utf8');
    h = h.replace('<script src="common.js"></script>', '<script src="webapi.js"></script>\n<script src="common.js"></script>');
    send(res, 200, h, MIME['.html']);
  }
  function serveFile(res, file) {
    try { send(res, 200, fs.readFileSync(file), MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'); }
    catch (e) { send(res, 404, 'Not found'); }
  }

  const initPayload = role => ({
    state: core.engine.snapshot(), settings: core.settingsForWeb(), perm: permFor(role),
    version, changelog, legal, role, displays: [], network: { ips: [], tcp: 61002, udp: 61003 },
    status: { tcp: 'ok', udp: 'ok', clients: 0, error: '' },
  });

  async function handler(req, res) {
    const u = new URL(req.url, 'http://x'); const p = u.pathname;
    const w = W();
    try {
      if (p === '/' || p === '') {
        const to = w.control ? '/control' : '/display';
        return send(res, 302, '', 'text/plain', { Location: to });
      }
      if (p === '/display') return w.display ? page(res, 'output.html') : send(res, 404, 'Display disabled');
      if (p === '/control') return w.control ? page(res, 'control.html') : send(res, 404, 'Control disabled');
      if (p === '/output.html') return (w.display || w.control) ? serveFile(res, path.join(appDir, 'output.html')) : send(res, 404, 'Not found');
      if (p === '/manifest.webmanifest') {
        return send(res, 200, JSON.stringify({ name: 'WVT Countdown', short_name: 'Countdown', start_url: '/control', display: 'standalone', background_color: '#eef2f6', theme_color: '#254562', icons: [{ src: '/assets/icon.png', sizes: '512x512', type: 'image/png' }] }), MIME['.webmanifest']);
      }
      if (p === '/userlogo') {
        const f = core.getSettings().logo.customFile;
        return f ? serveFile(res, f) : send(res, 404, 'No logo');
      }
      if (p.startsWith('/assets/')) { const n = p.slice(8); return ASSET_FILES.has(n) ? serveFile(res, path.join(assetsDir, n)) : send(res, 404, 'Not found'); }
      if (p.length > 1 && APP_FILES.has(p.slice(1))) return serveFile(res, path.join(appDir, p.slice(1)));

      if (p === '/api/init' || p === '/events') {
        const role = u.searchParams.get('role') === 'display' ? 'display' : 'control';
        if (!roleAllowed(role)) return json(res, 403, { error: 'disabled' });
        if (role === 'control') { const a = pinOk(req, u); if (a === 'locked') return json(res, 429, { error: 'locked' }); if (!a) return json(res, 401, { error: 'pin' }); }
        if (p === '/api/init') return json(res, 200, initPayload(role));
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        res.write('retry: 1000\n\n');
        const c = { res, role };
        clients.add(c); emitClients();
        req.on('close', () => { clients.delete(c); emitClients(); });
        write(c, 'settings', { settings: core.settingsForWeb(), perm: permFor(role) });
        write(c, 'state', core.engine.snapshot());
        return;
      }
      if (p === '/api/cmd' && req.method === 'POST') {
        if (!w.control) return json(res, 403, { error: 'disabled' });
        const a = pinOk(req, u); if (a === 'locked') return json(res, 429, { error: 'locked' }); if (!a) return json(res, 401, { error: 'pin' });
        const body = await readBody(req);
        const group = CMD_GROUP[body.name];
        if (!group || !w.allow[group]) return json(res, 403, { error: 'forbidden' });
        return json(res, 200, { ok: true, result: core.cmd(body.name, body.arg) });
      }
      if (p === '/api/settings' && req.method === 'POST') {
        if (!w.control || !w.settings || !w.pin) return json(res, 403, { error: 'forbidden' });
        const a = pinOk(req, u); if (a === 'locked') return json(res, 429, { error: 'locked' }); if (!a) return json(res, 401, { error: 'pin' });
        const body = await readBody(req);
        core.saveSettings(body, { web: true });
        return json(res, 200, { ok: true });
      }
      return send(res, 404, 'Not found');
    } catch (e) {
      return json(res, 400, { error: String(e.message || e) });
    }
  }

  function counts() { let control = 0, display = 0; for (const c of clients) { if (c.role === 'control') control++; else display++; } return { control, display }; }
  let lastCounts = '';
  function emitClients() { const k = JSON.stringify(counts()); if (k === lastCounts) return; lastCounts = k; onClients && onClients(counts()); }
  function write(c, event, data) {
    try {
      if (c.res.writableLength > 1e6) { c.res.destroy(); clients.delete(c); emitClients(); return; }
      c.res.write(`event: ${event}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
    } catch (e) { clients.delete(c); emitClients(); }
  }
  function pushState(snap) {
    if (!clients.size) return;
    const s = JSON.stringify(snap);
    for (const c of clients) write(c, 'state', s);
  }
  function pushSettings() {
    for (const c of clients) write(c, 'settings', { settings: core.settingsForWeb(), perm: permFor(c.role) });
  }
  setInterval(() => { for (const c of clients) { try { c.res.write(': ka\n\n'); } catch (e) { clients.delete(c); emitClients(); } } }, 15000).unref();

  function stop() {
    for (const c of clients) { try { c.res.end(); } catch (e) {} }
    clients.clear(); emitClients();
    if (server) { try { server.close(); } catch (e) {} server = null; }
  }
  function restart() {
    stop();
    const w = W();
    if (!w.enabled) { status.state = 'off'; status.error = ''; status.port = w.port; return emit(); }
    status.port = w.port; status.state = 'starting'; status.error = ''; emit();
    server = http.createServer((req, res) => { handler(req, res); });
    server.on('error', e => { status.state = 'error'; status.error = `Port ${w.port}: ${e.code || e.message}`; emit(); });
    server.listen(w.port, '0.0.0.0', () => { status.state = 'ok'; emit(); });
  }

  return { restart, stop, pushState, pushSettings, status, permFor, counts };
}

module.exports = { createWebServer };
