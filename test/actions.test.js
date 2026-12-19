'use strict';
const net = require('net'); const dgram = require('dgram'); const assert = require('assert');
const { runAction } = require('../actions');
(async () => {
  const got = [];
  const srv = net.createServer(s => s.on('data', d => got.push(d.toString()))).listen(61202, '127.0.0.1');
  const u = dgram.createSocket('udp4'); const gotU = new Promise(r => u.on('message', m => r(m.toString()))); u.bind(61203, '127.0.0.1');
  await new Promise(r => setTimeout(r, 100));
  let r = await runAction({ type: 'tcp', host: '127.0.0.1', port: 61202, payload: 'RESET 5\\nGO' });
  assert.ok(r.ok, JSON.stringify(r)); await new Promise(r => setTimeout(r, 100));
  assert.strictEqual(got.join(''), 'RESET 5\nGO\r\n'); console.log('ok TCP', JSON.stringify(got.join('')));
  r = await runAction({ type: 'udp', host: '127.0.0.1', port: 61203, payload: 'hello\\x21' });
  assert.ok(r.ok); assert.strictEqual(await gotU, 'hello!'); console.log('ok UDP');
  r = await runAction({ type: 'tcp', host: '127.0.0.1', port: 1, payload: 'x' }); assert.ok(!r.ok); console.log('ok Fehlerfall:', r.error);
  r = await runAction({ type: 'tcp', host: '', port: 0 }); assert.ok(!r.ok);
  let played = null; await runAction({ type: 'sound', sound: 'builtin:gong', repeat: 2 }, { playSound: s => { played = s; } });
  assert.deepStrictEqual(played, { sound: 'builtin:gong', repeat: 2 }); console.log('ok Sound-Dispatch');
  console.log('ACTIONS OK'); srv.close(); u.close(); process.exit(0);
})().catch(e => { console.error('FEHLER', e); process.exit(1); });
