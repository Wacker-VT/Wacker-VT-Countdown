'use strict';
// Startet Kern + Webserver wie main.js (ohne Electron) für Tests
const path = require('path'); const fs = require('fs'); const os = require('os');
const { createCore } = require('../core'); const { createWebServer } = require('../webserver');
module.exports = function harness(port, webPatch = {}) {
  let counts = { control: 0, display: 0 };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wvt-'));
  const core = createCore({ settingsFile: path.join(dir, 'settings.json') });
  core.load();
  const web = createWebServer({ core, appDir: path.join(__dirname, '..', 'app'), assetsDir: path.join(__dirname, '..', 'assets'), version: '1.1.0-test', changelog: '# Test', onClients: c => { counts = c; } });
  core.hooks.settingsChanged = () => web.pushSettings();
  core.saveSettings({ web: { enabled: true, port, ...webPatch } });
  web.restart();
  const timer = setInterval(() => { core.engine.tick(); web.pushState(core.engine.snapshot()); }, 100);
  return { core, web, dir, counts: () => counts, stop() { clearInterval(timer); web.stop(); } };
};
