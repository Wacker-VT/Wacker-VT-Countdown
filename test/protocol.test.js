'use strict';
// Protokolltest: node test/protocol.test.js
const net = require('net');
const dgram = require('dgram');
const assert = require('assert');
const { createEngine } = require('../engine');
const { startNetwork } = require('../network');

const settings = {
  colors: { over: { countUp: true } },
  sounds: [{ id: 'a', at: 0, sound: 'builtin:gong', repeat: 1 }, { id: 'b', at: 60, sound: 'builtin:beep', repeat: 1 }],
  udp: { enabled: true, address: '127.0.0.1' }, timerId: 0,
};
const sounds = [];
let fake = Date.now();
const engine = createEngine({ getSettings: () => settings, onSound: s => sounds.push(s), now: () => fake });
const net_ = startNetwork({ engine, getSettings: () => settings, tcpPort: 61102, udpPort: 61103 });

const sleep = ms => new Promise(r => setTimeout(r, ms));
function client() {
  return new Promise(res => {
    const s = net.connect(61102, '127.0.0.1', () => {
      const lines = []; let buf = '';
      s.on('data', d => { buf += d; const p = buf.split('\r\n'); buf = p.pop(); lines.push(...p); });
      res({ s, lines, send: async (c, wait = 60) => { const n = lines.length; s.write(c + '\r\n'); await sleep(wait); return lines.slice(n); } });
    });
  });
}

(async () => {
  await sleep(200);
  const c = await client();
  const t = async (cmd, exp) => { const r = await c.send(cmd); assert.deepStrictEqual(r, exp, `${cmd} -> ${JSON.stringify(r)} (erwartet ${JSON.stringify(exp)})`); console.log('ok', cmd, '->', r.join('|')); };

  await t('VERSION', ['VERSION WVT-COUNTDOWN ' + require('../package.json').version + ' PROTOCOL 3']);
  await t('STATE', ['STOPPED']);
  await t('PAUSE', ['INVALID']);
  await t('RESET 25', ['OK']);
  await t('JOG 1', ['OK']); await t('REMAINING', ['1560']); await t('JOG -1', ['OK']); await t('REMAINING', ['1500']); // auch im Stopp
  await t('REMAINING', ['1500']);
  await t('RESET 00:05:30', ['OK']);
  await t('REMAINING', ['330']);
  await t('RESET 5:30', ['ERROR']);
  await t('FOO', ['ERROR']);
  await t('GO', ['OK']);
  await t('GO', ['INVALID']);
  await t('STATE', ['PLAYING']);
  fake += 10000; await sleep(150);
  await t('REMAINING', ['320']);
  await t('JOG 5', ['OK']);
  await t('REMAINING', ['620']);
  await t('JOG -5', ['OK']);
  await t('PAUSE', ['OK']);
  await t('STATE', ['PAUSED']);
  await t('TOGGLEPAUSE', ['OK']);
  await t('DISPLAY CLOCK', ['OK']);
  await t('DISPLAY BLACK', ['OK']);
  await t('DISPLAY foo', ['ERROR']);
  await t('DISPLAY TIMER', ['OK']);
  await t('MESSAGE "Mittagessen 15 Minuten früher"', ['OK']);
  assert.strictEqual(engine.state.message.text, 'Mittagessen 15 Minuten früher');
  await t('MESSAGE CLEAR', ['OK']);
  assert.strictEqual(engine.state.message.text, '');
  await t('MESSAGE "' + 'x'.repeat(120) + '"', ['OK']);
  assert.strictEqual(engine.state.message.text.length, 90);
  await t('RESET 1', ['OK']);
  await t('TIMEWARP 200', ['OK']);
  await t('GO', ['OK']);
  fake += 20000; await sleep(150);                 // 20 s real = 40 s Zeit
  assert.strictEqual(engine.snapshot(fake).secs, 20);
  console.log('ok Timewarp 200% -> 20 s Rest nach 20 s real');
  await sleep(150);
  // Sounds: 60-s-Marke (sofort, da 60 s Start) wurde vorab als "schon passiert" markiert; Ende noch nicht
  fake += 11000; await sleep(150);
  assert.ok(sounds.some(x => x.sound === 'builtin:gong'), 'Gong am Ende');
  console.log('ok Endsound ausgelöst', JSON.stringify(sounds));
  // Überzeit zählt negativ hoch
  fake += 5000; await sleep(150);
  const sn = engine.snapshot(fake);
  assert.ok(sn.secs < 0 && sn.over, 'Überzeit negativ');
  console.log('ok Überzeit', sn.secs);

  // UDP-Paket
  const u = dgram.createSocket('udp4');
  const got = new Promise(r => u.on('message', m => r(m.toString())));
  u.bind(61103, '127.0.0.1');
  const pkt = await Promise.race([got, sleep(1000).then(() => null)]);
  assert.ok(pkt && pkt.length === 20 && pkt.startsWith('WVTCD:-') && pkt.endsWith('G00000'), 'UDP ' + pkt);
  console.log('ok UDP-Paket', JSON.stringify(pkt));

  // UPDATES Mode 1 und 2
  const c2 = await client();
  await c2.send('RESET 10');
  await c2.send('UPDATES ON', 250);
  assert.ok(/^00:10:00 STOPPED TIMER$/.test(c2.lines[c2.lines.length - 1]), JSON.stringify(c2.lines));
  console.log('ok UPDATES mode1', c2.lines[c2.lines.length - 1]);
  const n = c2.lines.length;
  c2.s.write('UPDATEMODE 2\r\nMESSAGE "hi"\r\n'); await sleep(300);
  console.log('   ', c2.lines.slice(n).join(' | '));
  assert.ok(c2.lines.slice(n).some(l => l === 'TIME=+00:10:00&STATE=STOPPED&DISPLAY=TIMER&MESSAGE=TRUE'));
  console.log('ok UPDATES mode2');
  await c2.send('UPDATES OFF');
  assert.strictEqual(c2.lines[c2.lines.length - 1], 'OK');

  // Stoppuhr zählt ohne Vorzeichen hoch
  await c.send('TIMEWARP 100'); await c.send('STOPWATCH'); await c.send('GO'); fake += 7000; await sleep(150);
  assert.strictEqual(engine.snapshot(fake).secs, 7);
  console.log('ok Stoppuhr', engine.snapshot(fake).secs);

  console.log('\nALLE TESTS OK');
  net_.stop(); u.close(); process.exit(0);
})().catch(e => { console.error('FEHLER:', e.message); process.exit(1); });
