'use strict';
// Erzeugt legal/DRITTANBIETER.md aus den tatsächlich installierten Paketen (node_modules).
// Läuft automatisch vor jedem Bau (npm run dist). Fehlt node_modules, bleibt die vorhandene Datei unverändert.
const fs = require('fs');
const path = require('path');
const root = __dirname;
const out = path.join(root, 'legal', 'DRITTANBIETER.md');
const nm = path.join(root, 'node_modules');
if (!fs.existsSync(nm)) { console.log('make-licenses: node_modules fehlt, Datei bleibt unverändert'); process.exit(0); }

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const licenseText = dir => {
  const f = fs.readdirSync(dir).find(n => /^(licen[cs]e|copying)(\.|$)/i.test(n));
  return f ? fs.readFileSync(path.join(dir, f), 'utf8').trim() : '';
};
// Alle Laufzeit-Abhängigkeiten (dependencies, rekursiv)
const seen = new Map();
(function walk(deps) {
  for (const name of Object.keys(deps || {})) {
    if (seen.has(name)) continue;
    const dir = path.join(nm, name);
    if (!fs.existsSync(path.join(dir, 'package.json'))) continue;
    const pj = readJson(path.join(dir, 'package.json'));
    seen.set(name, { name, version: pj.version, license: pj.license || '', home: pj.homepage || '', text: licenseText(dir) });
    walk(pj.dependencies);
  }
})(readJson(path.join(root, 'package.json')).dependencies);

const pkgs = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
const ePj = path.join(nm, 'electron', 'package.json');
const electron = fs.existsSync(ePj) ? readJson(ePj) : null;
const eLic = electron && fs.existsSync(path.join(nm, 'electron', 'dist', 'LICENSE')) ? fs.readFileSync(path.join(nm, 'electron', 'dist', 'LICENSE'), 'utf8').trim() : '';

let md = `# Drittanbieter-Lizenzen / Third-party licenses\n\nWVT Countdown enthält folgende Software Dritter, die ihren eigenen Lizenzbedingungen unterliegt.\nWVT Countdown includes the following third-party software, which is subject to its own license terms.\n\n`;
if (electron) md += `## Electron ${electron.version} (MIT)\nhttps://www.electronjs.org\n\n\`\`\`\n${eLic}\n\`\`\`\n\nElectron enthält Chromium, Node.js und weitere Bibliotheken. Deren Lizenztexte sind in der mitgelieferten Datei LICENSES.chromium.html enthalten.\n\n`;
for (const p of pkgs) md += `## ${p.name} ${p.version} (${p.license || 'siehe Text'})\n${p.home}\n\n\`\`\`\n${p.text || '(kein Lizenztext im Paket gefunden)'}\n\`\`\`\n\n`;
md += `## Schriftart im Startbild\nInter, Rasmus Andersson, SIL Open Font License 1.1.\n`;
fs.writeFileSync(out, md);
console.log(`make-licenses: ${out} (${pkgs.length + (electron ? 1 : 0)} Pakete)`);
