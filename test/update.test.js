'use strict';
const assert = require('assert'); const http = require('http'); const path = require('path'); const fs = require('fs');
const { compareVersions, checkForUpdate } = require('../update');
(async () => {
  // Vergleich numerisch, nicht als Text
  assert.strictEqual(compareVersions('1.13.1', '1.14.0'), -1);
  assert.strictEqual(compareVersions('1.10.0', '1.9.9'), 1);
  assert.strictEqual(compareVersions('v2.0.0', '2.0.0'), 0);
  assert.strictEqual(compareVersions('1.14', '1.14.0'), 0);
  let reply = { tag_name: 'v1.14.0' }, code = 200, delay = 0, hdr = null;
  const srv = http.createServer((req, res) => { hdr = req.headers; setTimeout(() => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(typeof reply === 'string' ? reply : JSON.stringify(reply)); }, delay); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/latest`;
  let r = await checkForUpdate('1.13.1', { url }); assert.deepStrictEqual(r, { status: 'newer', latest: '1.14.0' });
  assert.strictEqual(hdr.accept, 'application/vnd.github+json'); assert.ok(hdr['user-agent']);
  r = await checkForUpdate('1.14.0', { url }); assert.strictEqual(r.status, 'current');
  r = await checkForUpdate('1.15.0', { url }); assert.strictEqual(r.status, 'current');
  code = 403; r = await checkForUpdate('1.13.1', { url }); assert.strictEqual(r.status, 'error');
  code = 200; reply = 'kein json'; r = await checkForUpdate('1.13.1', { url }); assert.strictEqual(r.status, 'error');
  reply = { tag_name: 'nightly' }; r = await checkForUpdate('1.13.1', { url }); assert.strictEqual(r.status, 'error');
  reply = { tag_name: 'v1.14.0' }; delay = 600; r = await checkForUpdate('1.13.1', { url, timeoutMs: 200 }); assert.strictEqual(r.status, 'error');
  srv.close();
  r = await checkForUpdate('1.13.1', { url: 'http://127.0.0.1:1/x', timeoutMs: 500 }); assert.strictEqual(r.status, 'error');
  // Keine automatische Abfrage: main.js ruft checkForUpdate nur im IPC-Handler auf
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.strictEqual((main.match(/checkForUpdate\(/g) || []).length, 1); assert.ok(/ipcMain\.handle\('checkUpdate'/.test(main));
  console.log('ALLE TESTS OK');
})().catch(e => { console.error(e); process.exit(1); });
