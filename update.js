'use strict';
// Manuelle Update-Prüfung: eine einzelne Anfrage an GitHub, nur auf Klick in der Steuerung.
const https = require('https');
const http = require('http');

const RELEASES_API = 'https://api.github.com/repos/Wacker-VT/wacker-vt-countdown/releases/latest';
const RELEASES_PAGE = 'https://github.com/Wacker-VT/wacker-vt-countdown/releases/latest';

// Versionen numerisch vergleichen: 1.13.1 < 1.14.0, 1.9.0 < 1.10.0. Ergebnis -1, 0, 1.
function compareVersions(a, b) {
  const pa = String(a).trim().replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map(n => parseInt(n, 10) || 0);
  const pb = String(b).trim().replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function getJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('http:') ? http : https;
    const req = lib.get(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'WVT-Countdown' }, timeout: timeoutMs }, res => {
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => { body += c; if (body.length > 2e6) req.destroy(new Error('too large')); });
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

// Ergebnis: { status: 'newer' | 'current' | 'error', latest }
async function checkForUpdate(currentVersion, { url = RELEASES_API, timeoutMs = 8000 } = {}) {
  try {
    const data = await getJson(url, timeoutMs);
    const tag = data && typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    if (!/^v?\d+(\.\d+){0,2}/i.test(tag)) return { status: 'error' };
    const latest = tag.replace(/^v/i, '');
    return { status: compareVersions(latest, currentVersion) > 0 ? 'newer' : 'current', latest };
  } catch (e) {
    return { status: 'error' };
  }
}

module.exports = { compareVersions, checkForUpdate, RELEASES_API, RELEASES_PAGE };
