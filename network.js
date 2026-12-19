'use strict';
const net = require('net');
const dgram = require('dgram');
const { buildUdpPacket } = require('./engine');

const TCP_PORT = 61002;
const UDP_PORT = 61003;

// Startet TCP-Server (Port 61002), UDP-Broadcast (Port 61003) und den 100-ms-Ticker.
function startNetwork({ engine, getSettings, onTick, onStatus, tcpPort = TCP_PORT, udpPort = UDP_PORT }) {
  const status = { tcp: 'starting', udp: 'starting', clients: 0, error: '' };
  const emit = () => onStatus && onStatus({ ...status });
  const conns = new Set();

  const server = net.createServer(sock => {
    const conn = { updates: false, mode: 1, last: '', sock };
    conns.add(conn); status.clients = conns.size; emit();
    let buf = '';
    sock.setEncoding('utf8');
    sock.on('data', d => {
      buf += d;
      const parts = buf.split(/\r\n|\r|\n/);
      buf = parts.pop();
      for (const line of parts) {
        const res = engine.handleCommand(line, conn);
        if (conn.updates && !res) conn.last = ''; // sofort erste Update-Zeile senden
        if (res !== null && res !== undefined && !conn.updates) sock.write(res + '\r\n');
      }
    });
    const drop = () => { conns.delete(conn); status.clients = conns.size; emit(); };
    sock.on('close', drop);
    sock.on('error', () => { try { sock.destroy(); } catch (e) {} drop(); });
  });
  server.on('error', e => { status.tcp = 'error'; status.error = 'TCP ' + tcpPort + ': ' + e.code; emit(); });
  server.listen(tcpPort, '0.0.0.0', () => { status.tcp = 'ok'; emit(); });

  const udp = dgram.createSocket('udp4');
  udp.on('error', e => { status.udp = 'error'; status.error = 'UDP ' + udpPort + ': ' + e.code; emit(); });
  udp.bind(0, () => {
    try { udp.setBroadcast(true); status.udp = 'ok'; } catch (e) { status.udp = 'error'; status.error = 'UDP: ' + e.message; }
    emit();
  });

  const timer = setInterval(() => {
    engine.tick();
    const snap = engine.snapshot();
    const set = getSettings();
    const u = set.udp || {};
    if (u.enabled !== false && status.udp === 'ok') {
      udp.send(buildUdpPacket(snap, set.timerId || 0), udpPort, u.address || '255.255.255.255', () => {});
    }
    for (const c of conns) {
      if (!c.updates) continue;
      const line = engine.updateLine(c.mode, snap);
      if (line !== c.last) { c.last = line; try { c.sock.write(line + '\r\n'); } catch (e) {} }
    }
    onTick && onTick(snap);
  }, 100);

  return {
    status,
    stop() {
      clearInterval(timer);
      for (const c of conns) try { c.sock.destroy(); } catch (e) {}
      try { server.close(); } catch (e) {}
      try { udp.close(); } catch (e) {}
    },
  };
}

module.exports = { startNetwork, TCP_PORT, UDP_PORT };
