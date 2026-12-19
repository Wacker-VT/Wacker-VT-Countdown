'use strict';
// OSC-Empfang (UDP): steuert den Timer von QLab, grandMA, Companion usw.
const dgram = require('dgram');

function pad4(n) { return (n + 3) & ~3; }
function readStr(buf, p) {
  let e = p; while (e < buf.length && buf[e] !== 0) e++;
  return [buf.toString('utf8', p, e), pad4(e + 1)];
}
// -> [{address, args:[...]}]  (Bundles werden aufgelöst)
function parseOsc(buf) {
  const out = [];
  if (buf.length >= 16 && buf.toString('ascii', 0, 8) === '#bundle\0') {
    let p = 16;
    while (p + 4 <= buf.length) {
      const len = buf.readInt32BE(p); p += 4;
      if (len <= 0 || p + len > buf.length) break;
      out.push(...parseOsc(buf.subarray(p, p + len))); p += len;
    }
    return out;
  }
  if (!buf.length || buf[0] !== 0x2f) return out;
  let [address, p] = readStr(buf, 0);
  const args = [];
  if (p < buf.length && buf[p] === 0x2c) {
    let tags; [tags, p] = readStr(buf, p);
    for (const t of tags.slice(1)) {
      if (t === 'i') { args.push(buf.readInt32BE(p)); p += 4; }
      else if (t === 'f') { args.push(buf.readFloatBE(p)); p += 4; }
      else if (t === 'd') { args.push(buf.readDoubleBE(p)); p += 8; }
      else if (t === 'h') { args.push(Number(buf.readBigInt64BE(p))); p += 8; }
      else if (t === 's' || t === 'S') { let s; [s, p] = readStr(buf, p); args.push(s); }
      else if (t === 'T') args.push(true);
      else if (t === 'F') args.push(false);
      else if (t === 'N' || t === 'I') args.push(null);
      else if (t === 'b') { const n = buf.readInt32BE(p); p += 4 + pad4(n); args.push(null); }
      else if (t === 't') p += 8;
      else if (t === 'c') { args.push(String.fromCharCode(buf.readInt32BE(p))); p += 4; }
      else if (t === 'r' || t === 'm') p += 4;
      else break;
    }
  }
  out.push({ address, args });
  return out;
}

// "90", 90, "1:30", "1:05:00" -> Sekunden (oder null)
function toSecs(v) {
  if (typeof v === 'number') return isFinite(v) ? Math.round(v) : null;
  const s = String(v == null ? '' : v).trim().replace(',', '.');
  if (/^-?\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s));
  const m = s.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/);
  if (m) return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
  return null;
}
const truthy = v => v === true || (typeof v === 'number' && v !== 0) || /^(1|true|on|ja|urgent|dringend)$/i.test(String(v));

// Wendet eine OSC-Nachricht auf core an; liefert true wenn bekannt
function handleMessage(core, msg) {
  const a = msg.address.toLowerCase().replace(/^\/wvt(?=\/)/, '').replace(/\/+$/, '') || '/';
  const g = msg.args, S = core.getSettings();
  const num = i => { const n = toSecs(g[i]); return n; };
  switch (a) {
    case '/start': case '/go': core.cmd('go'); return true;
    case '/pause': core.cmd('pause'); return true;
    case '/togglepause': core.cmd('togglePause'); return true;
    case '/reset': case '/stop': core.cmd('stop'); return true;
    case '/set': { const n = num(0); if (n === null || n < 0) return false; core.cmd('setDuration', n); return true; }
    case '/jog': { const n = num(0); if (n === null) return false; core.cmd('jog', n); return true; }
    case '/preset': {
      const i = Math.round(Number(g[0])) - 1, p = S.presets[i];
      if (!p) return false; core.cmd('preset', p.sec); return true;
    }
    case '/display': {
      const d = String(g[0] || '').toLowerCase();
      if (d === 'timer') core.cmd('display', 'TIMER');
      else if (d === 'clock' || d === 'uhr') core.cmd('clockStyle', 'digital');
      else if (d === 'analog') core.cmd('clockStyle', 'analog');
      else if (d === 'black' || d === 'schwarz') core.cmd('display', 'BLACK');
      else if (d === 'test') core.cmd('display', 'TEST');
      else return false;
      return true;
    }
    case '/message': case '/message/urgent': {
      const text = g.length ? String(g[0]) : ''; if (!text) return false;
      core.cmd('message', { text, urgent: a === '/message/urgent' || (g.length > 1 && truthy(g[1])) }); return true;
    }
    case '/clearmessage': case '/message/clear': core.cmd('clearMessage'); return true;
    case '/timewarp': { const n = Number(g[0]); if (!isFinite(n)) return false; core.cmd('timewarp', n); return true; }
    case '/target': {
      let h, m, s = 0;
      if (typeof g[0] === 'string' && g[0].includes(':')) { const x = g[0].split(':').map(Number); [h, m, s = 0] = x; }
      else { h = Number(g[0]); m = Number(g[1]); s = Number(g[2] || 0); }
      if (![h, m, s].every(isFinite)) return false;
      core.cmd('target', { h, m, s }); return true;
    }
    case '/mode': {
      const d = String(g[0] || '').toLowerCase();
      if (d === 'stopwatch' || d === 'stoppuhr') core.cmd('stopwatch'); else if (d === 'countdown') core.cmd('countdownMode'); else return false;
      return true;
    }
    case '/overlay': core.cmd('overlay'); return true;
    default: return false;
  }
}

function createOsc({ core, onStatus }) {
  let sock = null, status = { state: 'off', port: 0, error: '' };
  const emit = () => onStatus && onStatus({ ...status });
  function stop() { if (sock) { try { sock.close(); } catch (e) {} sock = null; } status = { state: 'off', port: 0, error: '' }; }
  function restart() {
    stop();
    const o = core.getSettings().osc;
    if (!o || !o.enabled) { emit(); return; }
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    sock = s;
    s.on('error', e => { status = { state: 'error', port: o.port, error: 'OSC ' + o.port + ': ' + (e.code || e.message) }; try { s.close(); } catch (x) {} if (sock === s) sock = null; emit(); });
    s.on('message', buf => { try { for (const m of parseOsc(buf)) handleMessage(core, m); } catch (e) {} });
    s.bind(o.port, '0.0.0.0', () => { status = { state: 'ok', port: o.port, error: '' }; emit(); });
  }
  return { restart, stop, status: () => ({ ...status }) };
}

module.exports = { createOsc, parseOsc, handleMessage, toSecs };
