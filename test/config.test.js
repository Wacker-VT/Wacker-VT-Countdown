'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), zlib = require('zlib');
const { createZip, readZip } = require('../zip'); const cf = require('../configfile'); const { DEFAULTS, clone, mergeDeep } = require('../core');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wvt-'));
// ZIP-Rundlauf inkl. Binärdaten
const bin = require('crypto').randomBytes(5000), txt = Buffer.from('Hällo '.repeat(500));
const z = readZip(createZip([{ name: 'a.bin', data: bin, store: true }, { name: 'sounds/b.txt', data: txt }]));
assert.ok(z['a.bin'].equals(bin) && z['sounds/b.txt'].equals(txt)); console.log('ok ZIP Rundlauf');
// Mit python (Standard-ZIP-Leser) gegenprüfen
fs.writeFileSync(path.join(tmp, 't.zip'), createZip([{ name: 'a.bin', data: bin, store: true }, { name: 'sounds/b.txt', data: txt }]));
const r = require('child_process').spawnSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(sorted(z.namelist()))`, path.join(tmp, 't.zip')]); assert.strictEqual(r.status, 0, String(r.stderr)); console.log('ok ZIP von Python lesbar', String(r.stdout).trim());
// Export/Import
const snd = path.join(tmp, 'x.wav'); fs.writeFileSync(snd, bin); const lg = path.join(tmp, 'l.png'); fs.writeFileSync(lg, txt);
const cur = clone(DEFAULTS); cur.customSounds = [{ id: 'c1', name: 'Gong.wav', url: 'file://x', file: snd }]; cur.logo.customFile = lg; cur.logo.customUrl = 'file://l'; cur.web.pin = '4711'; cur.sounds[0].sound = 'custom:c1'; cur.presets = [{ sec: 90, label: 'x' }]; cur.output.monitor = 7;
const buf = cf.buildExport(cur, { version: '9', withPin: false });
const p = cf.parseConfig(buf); assert.ok(p.ok); assert.strictEqual(p.data.meta.settings.web.pin, '', 'PIN nicht enthalten'); assert.strictEqual(p.data.meta.settings.output, undefined);
const dest = { userDir: path.join(tmp, 'u'), soundDir: path.join(tmp, 'u', 's'), toUrl: f => 'file://' + f };
const now = clone(DEFAULTS); now.web.pin = 'ABCD'; now.output.monitor = 2;
const n = cf.prepareImport(p.data, { current: now, ...dest });
assert.strictEqual(n.web.pin, 'ABCD'); assert.strictEqual(n.output.monitor, 2); assert.strictEqual(n.presets[0].sec, 90);
assert.ok(fs.readFileSync(n.customSounds[0].file).equals(bin)); assert.ok(fs.readFileSync(n.logo.customFile).equals(txt)); assert.strictEqual(n.sounds[0].sound, 'custom:c1');
const full = mergeDeep(DEFAULTS, n); assert.ok(full.timerId !== undefined);
const withPin = cf.parseConfig(cf.buildExport(cur, { withPin: true })); assert.strictEqual(cf.prepareImport(withPin.data, { current: now, ...dest }).web.pin, '4711');
console.log('ok Export/Import (Sounds, Logo, PIN nur auf Wunsch, Ausgabe unverändert)');
assert.strictEqual(cf.parseConfig(Buffer.from('kein zip')).error, 'zip'); assert.strictEqual(cf.parseConfig(createZip([{ name: 'foo.txt', data: Buffer.from('x') }])).error, 'format');
console.log('ok Fehlerfälle'); console.log('CONFIG OK');
