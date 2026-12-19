'use strict';
// Konfigurationsdatei (.wvtcd) = ZIP mit config.json, optional logo.<ext> und sounds/<id>.<ext>
const fs = require('fs');
const path = require('path');
const { createZip, readZip } = require('./zip');

const FORMAT = 'wvt-countdown-config';
const MAX_BYTES = 300 * 1024 * 1024;
const LOGO_EXT = ['.png', '.jpg', '.jpeg', '.svg', '.webp'];
const clone = o => JSON.parse(JSON.stringify(o));
const safeId = id => String(id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 40);

// Liefert die Datei als Buffer. opts: {version, withPin}
function buildExport(settings, opts = {}) {
  const s = clone(settings), files = [];
  let logoName = '';
  if (s.logo && s.logo.customFile && fs.existsSync(s.logo.customFile)) {
    logoName = 'logo' + path.extname(s.logo.customFile).toLowerCase();
    files.push({ name: logoName, data: fs.readFileSync(s.logo.customFile), store: true });
  }
  const cs = [];
  for (const c of s.customSounds || []) {
    if (!c.file || !fs.existsSync(c.file)) continue;
    const fn = 'sounds/' + safeId(c.id) + path.extname(c.file).toLowerCase();
    files.push({ name: fn, data: fs.readFileSync(c.file), store: true });
    cs.push({ id: c.id, name: c.name, file: fn });
  }
  s.customSounds = cs;
  if (s.logo) { delete s.logo.customFile; delete s.logo.customUrl; delete s.logo.customV; }
  delete s.output; // rechnerspezifisch
  if (s.web) { if (!opts.withPin) s.web.pin = ''; }
  const meta = { format: FORMAT, formatVersion: 1, app: 'WVT Countdown', appVersion: opts.version || '', created: new Date().toISOString(), pinIncluded: !!opts.withPin, logo: logoName, settings: s };
  files.unshift({ name: 'config.json', data: Buffer.from(JSON.stringify(meta, null, 2), 'utf8') });
  return createZip(files);
}

// -> { ok, error, data: {meta, files} }
function parseConfig(buf) {
  let files;
  try { files = readZip(buf); } catch (e) { return { ok: false, error: 'zip' }; }
  if (!files['config.json']) return { ok: false, error: 'format' };
  let meta;
  try { meta = JSON.parse(files['config.json'].toString('utf8')); } catch (e) { return { ok: false, error: 'format' }; }
  if (!meta || meta.format !== FORMAT || !meta.settings || typeof meta.settings !== 'object') return { ok: false, error: 'format' };
  if (meta.formatVersion > 1) return { ok: false, error: 'newer' };
  return { ok: true, data: { meta, files } };
}

// Schreibt Logo/Sounds nach userDir/soundDir, liefert die komplett zu übernehmenden Einstellungen
function prepareImport(data, { current, userDir, soundDir, toUrl }) {
  const { meta, files } = data, s = clone(meta.settings);
  for (const c of current.customSounds || []) { try { if (c.file) fs.unlinkSync(c.file); } catch (e) {} }
  if (current.logo && current.logo.customFile) { try { fs.unlinkSync(current.logo.customFile); } catch (e) {} }
  fs.mkdirSync(soundDir, { recursive: true });
  const cs = [];
  for (const c of s.customSounds || []) {
    const buf = files[c.file];
    if (!buf) continue;
    const ext = path.extname(String(c.file)).toLowerCase();
    if (!/^\.[a-z0-9]{1,5}$/.test(ext)) continue;
    const id = safeId(c.id) || ('c' + Date.now().toString(36));
    const dest = path.join(soundDir, id + ext);
    fs.writeFileSync(dest, buf);
    cs.push({ id: c.id, name: String(c.name || id), url: toUrl(dest), file: dest });
  }
  s.customSounds = cs;
  s.logo = s.logo || {};
  const lext = path.extname(String(meta.logo || '')).toLowerCase();
  if (meta.logo && files[meta.logo] && LOGO_EXT.includes(lext)) {
    fs.mkdirSync(userDir, { recursive: true });
    const dest = path.join(userDir, 'logo' + lext);
    fs.writeFileSync(dest, files[meta.logo]);
    Object.assign(s.logo, { customFile: dest, customUrl: toUrl(dest), customV: Date.now() });
  } else Object.assign(s.logo, { customFile: '', customUrl: '', customV: Date.now() });
  const ids = new Set(cs.map(c => 'custom:' + c.id));
  const fix = x => (x && typeof x.sound === 'string' && x.sound.startsWith('custom:') && !ids.has(x.sound) ? { ...x, sound: 'builtin:gong' } : x);
  if (Array.isArray(s.sounds)) s.sounds = s.sounds.map(fix);
  s.output = clone(current.output);
  if (s.web && !meta.pinIncluded) s.web.pin = (current.web && current.web.pin) || '';
  return s;
}

module.exports = { buildExport, parseConfig, prepareImport, MAX_BYTES, FORMAT };
