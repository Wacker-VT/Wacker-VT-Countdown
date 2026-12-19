'use strict';
// Aktionen bei Restzeit: Sound (läuft im Steuerfenster), TCP-Befehl oder UDP-Paket
const net = require('net');
const dgram = require('dgram');

function unescapeCtl(s) {
  return String(s || '')
    .replace(/\\r/g, '\r').replace(/\\n/g, '\n').replace(/\\t/g, '\t')
    .replace(/\\x([0-9a-fA-F]{2})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

// Gibt ein Promise zurück: { ok: true } oder { ok: false, error }
function runAction(a, { playSound } = {}) {
  const type = a.type || 'sound';
  if (type === 'sound') { if (playSound) playSound({ sound: a.sound, repeat: a.repeat || 1 }); return Promise.resolve({ ok: true }); }
  const port = parseInt(a.port, 10), host = String(a.host || '').trim();
  if (!host || !(port > 0 && port < 65536)) return Promise.resolve({ ok: false, error: 'Host/Port fehlt' });
  const payload = unescapeCtl(a.payload);

  if (type === 'tcp') {
    return new Promise(resolve => {
      let done = false;
      const fin = r => { if (!done) { done = true; try { sock.destroy(); } catch (e) {} resolve(r); } };
      const sock = net.connect({ host, port });
      sock.setTimeout(3000, () => fin({ ok: false, error: 'Zeitüberschreitung' }));
      sock.on('error', e => fin({ ok: false, error: e.code || e.message }));
      sock.on('connect', () => {
        sock.write(payload + (a.eol === false ? '' : '\r\n'), () => setTimeout(() => fin({ ok: true }), 250));
      });
    });
  }
  if (type === 'udp') {
    return new Promise(resolve => {
      const s = dgram.createSocket('udp4');
      s.on('error', e => { try { s.close(); } catch (x) {} resolve({ ok: false, error: e.code || e.message }); });
      s.bind(0, () => {
        try { s.setBroadcast(true); } catch (e) {}
        s.send(Buffer.from(payload, 'latin1'), port, host, err => { try { s.close(); } catch (x) {} resolve(err ? { ok: false, error: err.code || err.message } : { ok: true }); });
      });
    });
  }
  return Promise.resolve({ ok: false, error: 'Unbekannte Art' });
}

module.exports = { runAction, unescapeCtl };
