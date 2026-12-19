'use strict';
// Erzeugt QR-Codes, rendert sie im Browser zu PNG und liest sie mit OpenCV wieder aus
const fs = require('fs'); const path = require('path'); const assert = require('assert'); const { execFileSync } = require('child_process');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const QR = require('../app/qr.js');
const urls = ['http://192.168.1.20:61080/control', 'http://192.168.100.200:61080/display', 'http://10.0.0.5:61080/control', 'http://localhost:61080/display',
  'http://192.168.178.120:61080/control', 'http://example-host.local:61080/display?x=äöü', 'http://a.b/' + 'x'.repeat(120)];
(async () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'qr-')); const browser = await chromium.launch(); const p = await browser.newPage({ viewport: { width: 520, height: 520 } });
  const files = [];
  for (let i = 0; i < urls.length; i++) {
    await p.setContent(`<body style="margin:0;background:#fff">${QR.toSvg(urls[i], 500)}</body>`); const f = path.join(dir, i + '.png'); await p.screenshot({ path: f }); files.push(f);
  }
  await browser.close();
  const py = `import cv2,sys,json\nd=cv2.QRCodeDetector();out=[]\nfor f in sys.argv[1:]:\n  img=cv2.imread(f);t,_,_=d.detectAndDecode(img);out.append(t)\nprint(json.dumps(out))`;
  const res = JSON.parse(execFileSync('python3', ['-c', py, ...files]).toString());
  res.forEach((r, i) => { assert.strictEqual(r, urls[i], 'QR-Dekodierung ' + i + ': ' + r); });
  console.log('ok QR-Codes werden von einem Lesewerkzeug korrekt dekodiert (' + urls.length + ' Links, Versionen 3–9)');
})().catch(e => { console.error(e); process.exit(1); });
