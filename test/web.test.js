'use strict';
const http = require('http'); const assert = require('assert');
const harness = require('./webharness');
const PORT = 61480; const sleep = ms => new Promise(r => setTimeout(r, ms));
const req = (method, path, body, headers = {}) => new Promise((res, rej) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: { 'content-type': 'application/json', ...headers } }, resp => {
    let d = ''; resp.on('data', c => d += c); resp.on('end', () => res({ code: resp.statusCode, body: d, headers: resp.headers }));
  }); r.on('error', rej); if (body) r.write(JSON.stringify(body)); r.end();
});
(async () => {
  const h = harness(PORT, { pin: '4711', settings: false, allow: { startStop: true, time: false, timewarp: true, message: true, display: true, mode: true } });
  await sleep(300);
  let r = await req('GET', '/display'); assert.strictEqual(r.code, 200); assert.ok(r.body.includes('webapi.js') && !r.body.includes('logo.png')); console.log('ok /display (ohne Logo, mit webapi.js)');
  r = await req('GET', '/control'); assert.strictEqual(r.code, 200); assert.ok(r.body.includes('webapi.js')); console.log('ok /control');
  r = await req('GET', '/api/init?role=display'); assert.strictEqual(r.code, 200); const j = JSON.parse(r.body);
  assert.strictEqual(j.settings.web.pin, ''); assert.strictEqual(j.settings.web.hasPin, true); assert.ok(!r.body.includes('4711')); console.log('ok Display ohne PIN, PIN nicht im Payload');
  r = await req('GET', '/api/init?role=control'); assert.strictEqual(r.code, 401); console.log('ok Control ohne PIN -> 401');
  r = await req('GET', '/api/init?role=control', null, { 'x-pin': '4711' }); assert.strictEqual(r.code, 200); assert.strictEqual(JSON.parse(r.body).perm.settings, false); console.log('ok Control mit PIN');
  const pin = { 'x-pin': '4711' };
  r = await req('POST', '/api/cmd', { name: 'setDuration', arg: 300 }, pin); assert.strictEqual(r.code, 403); console.log('ok gesperrte Gruppe (time) -> 403');
  r = await req('POST', '/api/cmd', { name: 'setDuration', arg: 300 }); assert.strictEqual(r.code, 401);
  r = await req('POST', '/api/cmd', { name: 'go' }, pin); assert.strictEqual(r.code, 200); assert.strictEqual(h.core.engine.state.state, 'PLAYING'); console.log('ok go erlaubt');
  r = await req('POST', '/api/cmd', { name: 'message', arg: { text: 'Hallo', urgent: true } }, pin); assert.strictEqual(h.core.engine.state.message.text, 'Hallo');
  r = await req('POST', '/api/cmd', { name: 'toggleOutput' }, pin); assert.strictEqual(r.code, 403); console.log('ok Host-Befehle nicht per Web');
  r = await req('POST', '/api/settings', { lang: 'en' }, pin); assert.strictEqual(r.code, 403); console.log('ok Einstellungen per Web gesperrt');
  h.core.saveSettings({ web: { settings: true } });
  r = await req('POST', '/api/settings', { lang: 'en', web: { port: 1, pin: 'x' }, output: { visible: true }, logo: { monitor: true, customFile: '/etc/passwd' } }, pin);
  assert.strictEqual(r.code, 200); const s = h.core.getSettings();
  assert.strictEqual(s.lang, 'en'); assert.strictEqual(s.web.port, PORT); assert.strictEqual(s.web.pin, '4711'); assert.strictEqual(s.logo.customFile, ''); assert.strictEqual(s.logo.monitor, true);
  console.log('ok Einstellungen per Web mit PIN; web/output/Dateipfad werden ignoriert');
  // Zähler verbundener Browser
  const open = role => http.get({ host: '127.0.0.1', port: PORT, path: '/events?role=' + role + (role === 'control' ? '&pin=4711' : '') }, r => r.resume());
  assert.deepStrictEqual(h.counts(), { control: 0, display: 0 });
  const r1 = open('display'), r2 = open('display'), r3 = open('control'); await sleep(300);
  assert.deepStrictEqual(h.counts(), { control: 1, display: 2 }); r1.destroy(); await sleep(300);
  assert.deepStrictEqual(h.counts(), { control: 1, display: 1 }); r2.destroy(); r3.destroy(); await sleep(300);
  assert.deepStrictEqual(h.counts(), { control: 0, display: 0 }); console.log('ok Browser-Zähler (control/display getrennt, live)');
  // PIN-Sperre
  for (let i = 0; i < 9; i++) await req('GET', '/api/init?role=control', null, { 'x-pin': 'falsch' });
  r = await req('GET', '/api/init?role=control', null, pin); assert.strictEqual(r.code, 429); console.log('ok PIN-Raten gesperrt (429)');
  // SSE (Display)
  const events = await new Promise(res => {
    const got = []; const rq = http.get({ host: '127.0.0.1', port: PORT, path: '/events?role=display' }, resp => {
      resp.on('data', c => { got.push(c.toString()); if (got.join('').split('event: state').length > 3) { rq.destroy(); res(got.join('')); } });
    }); setTimeout(() => { rq.destroy(); res(got.join('')); }, 2500);
  });
  assert.ok(events.includes('event: settings') && (events.match(/event: state/g) || []).length >= 3); console.log('ok SSE liefert settings + laufend state');
  r = await req('GET', '/assets/../core.js'); assert.notStrictEqual(r.code, 200); r = await req('GET', '/core.js'); assert.strictEqual(r.code, 404); console.log('ok keine Quelldateien ausgeliefert');
  h.core.saveSettings({ web: { display: false } }); r = await req('GET', '/display'); assert.strictEqual(r.code, 404); console.log('ok /display abschaltbar');
  console.log('\nWEB TESTS OK'); h.stop(); process.exit(0);
})().catch(e => { console.error('FEHLER', e); process.exit(1); });
