'use strict';
// Erzeugt THIRD-PARTY-LICENSES.txt aus den tatsächlich installierten Paketen (node_modules).
// Läuft vor jedem Bau (npm run dist). Fehlt node_modules, bleibt die vorhandene Datei unverändert.
const fs = require('fs');
const path = require('path');
const root = __dirname;
const out = path.join(root, 'THIRD-PARTY-LICENSES.txt');
const nm = path.join(root, 'node_modules');
if (!fs.existsSync(nm)) { console.log('make-licenses: node_modules fehlt, Datei bleibt unverändert'); process.exit(0); }

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const read = p => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').trim() : '');
const licenseText = dir => {
  const f = fs.readdirSync(dir).find(n => /^(licen[cs]e|copying)(\.|$)/i.test(n));
  return f ? read(path.join(dir, f)) : '';
};
const line = '='.repeat(78);
const block = (title, meta, text) => `${line}\n${title}\n${meta.filter(Boolean).join('\n')}\n${line}\n\n${text || '(Kein Lizenztext im Paket enthalten.)'}\n\n`;

// Laufzeit-Abhängigkeiten (dependencies, rekursiv)
const seen = new Map();
(function walk(deps) {
  for (const name of Object.keys(deps || {})) {
    if (seen.has(name)) continue;
    const dir = path.join(nm, name);
    if (!fs.existsSync(path.join(dir, 'package.json'))) continue;
    const pj = readJson(path.join(dir, 'package.json'));
    seen.set(name, { name, version: pj.version, license: pj.license || '', home: pj.homepage || (pj.repository && pj.repository.url) || '', text: licenseText(dir) });
    walk(pj.dependencies);
  }
})(readJson(path.join(root, 'package.json')).dependencies);
const pkgs = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));

const eDir = path.join(nm, 'electron');
const electron = fs.existsSync(path.join(eDir, 'package.json')) ? readJson(path.join(eDir, 'package.json')) : null;
const chromiumHtml = path.join(eDir, 'dist', 'LICENSES.chromium.html');

let txt = `WVT Countdown – Drittanbieter-Lizenzen / Third-party licenses
${line}

WVT Countdown enthält die folgende Software Dritter. Sie unterliegt den jeweils
aufgeführten Lizenzbedingungen.

WVT Countdown includes the following third-party software, which is subject to
the license terms listed below.

`;
if (electron) {
  txt += block(`Electron ${electron.version}`, ['Lizenz / License: MIT', 'https://www.electronjs.org'], read(path.join(eDir, 'dist', 'LICENSE')) || licenseText(eDir));
  let list = '';
  if (fs.existsSync(chromiumHtml)) {
    const html = fs.readFileSync(chromiumHtml, 'utf8');
    const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const items = [...html.matchAll(/<span class="title">([\s\S]*?)<\/span>\s*<span class="homepage"><a href="([^"]*)"/g)].map(m => `- ${dec(m[1]).trim()} (${dec(m[2])})`);
    list = `\n\nEnthaltene Komponenten / Included components (${items.length}):\n\n${items.join('\n')}`;
  }
  txt += block('Chromium, Node.js und weitere Komponenten von Electron / Chromium, Node.js and other components of Electron', ['Verschiedene Lizenzen / Various licenses'],
    `Electron enthält Chromium, Node.js und weitere Bibliotheken. Deren vollständige
Lizenztexte stehen in der Datei LICENSES.chromium.html, die mit dem Programm
ausgeliefert wird. Im Programm: Einstellungen › Allgemein › Lizenz & Datenschutz
› Chromium-Lizenzen.

Electron includes Chromium, Node.js and other libraries. Their complete license
texts are contained in the file LICENSES.chromium.html shipped with the program.
In the program: Settings › General › License & privacy › Chromium licenses.${list}`);
}
for (const p of pkgs) txt += block(`${p.name} ${p.version}`, [`Lizenz / License: ${p.license || 'siehe Text / see text'}`, p.home.replace(/^git\+/, '').replace(/\.git$/, '')], p.text);
fs.writeFileSync(out, txt);
console.log(`make-licenses: ${out} (Electron${pkgs.length ? ', ' + pkgs.map(p => p.name).join(', ') : ''})`);
