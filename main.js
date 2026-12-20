'use strict';
const { app, BrowserWindow, ipcMain, screen, dialog, globalShortcut, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { createCore, DEFAULTS, clone } = require('./core');
const configfile = require('./configfile');
const { startNetwork, TCP_PORT, UDP_PORT } = require('./network');
const { createWebServer } = require('./webserver');
const { createOsc } = require('./osc');
const { excludeFromPeek } = require('./peek');
const updater = require('./update');

let core, engine, web, net, osc, userDir, soundDir;
let controlWin = null, outWin = null;
let netStatus = { tcp: 'starting', udp: 'starting', clients: 0, error: '' };
let webStatus = { state: 'off', port: 0, error: '' };
let webClients = { control: 0, display: 0 };
let oscStatus = { state: 'off', port: 0, error: '' };
let startupNotice = null;
let lastWebKey = '';

const S = () => core.getSettings();
const sendToControl = (ch, v) => { if (controlWin && !controlWin.isDestroyed()) controlWin.webContents.send(ch, v); };
const fullStatus = () => ({ ...netStatus, web: webStatus.state, webPort: webStatus.port, webError: webStatus.error, webClients, osc: oscStatus.state, oscPort: oscStatus.port, oscError: oscStatus.error });
const emitStatus = () => sendToControl('status', fullStatus());

// ---------- Fenster ----------
function displayList() {
  const prim = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id, primary: d.id === prim, w: d.bounds.width, h: d.bounds.height, x: d.bounds.x, y: d.bounds.y, index: i + 1,
  }));
}
function pickDisplay() {
  const all = screen.getAllDisplays();
  const want = S().output.displayId;
  if (want !== 'auto') { const d = all.find(x => String(x.id) === String(want)); if (d) return d; }
  if (all.length > 1 && controlWin && !controlWin.isDestroyed()) {
    const here = screen.getDisplayMatching(controlWin.getBounds());
    const other = all.find(d => d.id !== here.id);
    if (other) return other;
  }
  return screen.getPrimaryDisplay();
}

// ---------- Ladefenster ----------
let splashWin = null, splashAt = 0;
function showSplash() {
  try {
    splashWin = new BrowserWindow({
      width: 440, height: 300, frame: false, resizable: false, movable: true, alwaysOnTop: true, center: true, show: false,
      backgroundColor: '#ffffff', skipTaskbar: false, title: 'WVT Countdown',
      icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: { sandbox: true, contextIsolation: true },
    });
    splashWin.once('ready-to-show', () => { if (splashWin && !splashWin.isDestroyed()) splashWin.show(); });
    splashWin.loadFile(path.join(__dirname, 'app', 'splash.html'), { query: { v: app.getVersion() } });
    splashAt = Date.now();
  } catch (e) { splashWin = null; }
}
function splashStatus(text, isErr) {
  if (!splashWin || splashWin.isDestroyed()) return;
  splashWin.webContents.executeJavaScript(`setStatus(${JSON.stringify(text)}, ${isErr ? 'true' : 'false'})`).catch(() => {});
}
function closeSplash() {
  const w = splashWin; if (!w || w.isDestroyed()) return;
  const wait = Math.max(0, 700 - (Date.now() - splashAt));
  setTimeout(() => { if (!w.isDestroyed()) w.close(); }, wait);
  splashWin = null;
}

function createControl() {
  controlWin = new BrowserWindow({
    width: 1360, height: 900, minWidth: 1100, minHeight: 700,
    title: 'WVT Countdown', backgroundColor: '#eef2f6', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  controlWin.loadFile(path.join(__dirname, 'app', 'control.html'));
  let shown = false;
  const showControl = () => { if (shown || !controlWin || controlWin.isDestroyed()) return; shown = true; controlWin.show(); closeSplash(); };
  controlWin.once('ready-to-show', showControl);
  setTimeout(showControl, 20000); // Rückfall: nie ewig im Ladefenster hängen
  // Steuerfenster aus der Taskleiste zurückgeholt: Ausgabe nicht flackern lassen, notfalls ohne Fokusklau wieder anzeigen
  const keepOut = () => { if (outWin && !outWin.isDestroyed() && !outWin.isVisible()) outWin.showInactive(); };
  controlWin.on('restore', keepOut);
  controlWin.on('show', keepOut);
  controlWin.on('closed', () => { controlWin = null; app.quit(); });
}

function applyOutputWindow() {
  const o = S().output;
  if (!o.visible) { if (outWin && !outWin.isDestroyed()) outWin.close(); return; }
  const d = pickDisplay(), b = d.bounds, fs_ = o.fullscreen;
  if (outWin && !outWin.isDestroyed()) {
    outWin.setFullScreen(false);
    if (fs_) { outWin.setBounds(b); outWin.setFullScreen(true); outWin.setAlwaysOnTop(true, 'screen-saver'); }
    else { outWin.setAlwaysOnTop(false); outWin.setBounds({ x: b.x + 60, y: b.y + 60, width: 960, height: 540 }); }
    return;
  }
  outWin = new BrowserWindow({
    x: fs_ ? b.x : b.x + 60, y: fs_ ? b.y : b.y + 60, width: fs_ ? b.width : 960, height: fs_ ? b.height : 540,
    frame: !fs_, fullscreen: false, autoHideMenuBar: true, backgroundColor: '#000000',
    title: 'Ausgabe', icon: path.join(__dirname, 'build', 'icon.png'), show: false, skipTaskbar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  outWin.setMenuBarVisibility(false);
  outWin.setSkipTaskbar(true);          // Ausgabe nicht in der Taskleiste anzeigen
  excludeFromPeek(outWin);              // und vom Windows-Peek ausnehmen
  outWin.on('show', () => excludeFromPeek(outWin));
  outWin.loadFile(path.join(__dirname, 'app', 'output.html'));
  outWin.once('ready-to-show', () => {
    outWin.show();
    if (fs_) { outWin.setFullScreen(true); outWin.setAlwaysOnTop(true, 'screen-saver'); }
    if (controlWin && !controlWin.isDestroyed() && screen.getAllDisplays().length > 1) controlWin.focus();
  });
  outWin.on('closed', () => {
    outWin = null;
    // Fenster per Alt+F4 o. Ä. geschlossen -> Schalter in der GUI nachziehen
    if (S().output.visible && controlWin) core.saveSettings({ output: { visible: false } });
  });
}

function broadcastSettings(exceptContents) {
  for (const w of [controlWin, outWin]) if (w && !w.isDestroyed() && w.webContents !== exceptContents) w.webContents.send('settings', S());
}
function setOutput(visible, fullscreen) {
  const patch = { output: { visible } };
  if (fullscreen !== undefined) patch.output.fullscreen = fullscreen;
  core.saveSettings(patch);
  return S().output.visible;
}

// ---------- Hilfen ----------
function localIps() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  return out;
}
const readChangelog = () => { try { return fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8'); } catch (e) { return ''; } };
// Lizenz, Haftung, Datenschutz, Drittanbieter (Einstellungen > Allgemein)
const readLegal = () => {
  const rd = f => { try { return fs.readFileSync(path.join(__dirname, f), 'utf8'); } catch (e) { return ''; } };
  return { notes: rd('legal/HINWEISE.md'), license: rd('LICENSE'), privacy: rd('legal/DATENSCHUTZ.md'), thirdParty: rd('THIRD-PARTY-LICENSES.txt') };
};

// ---------- IPC ----------
ipcMain.handle('init', () => ({
  state: engine.snapshot(), settings: S(), displays: displayList(), status: fullStatus(),
  network: { ips: localIps(), tcp: TCP_PORT, udp: UDP_PORT },
  version: app.getVersion(), changelog: readChangelog(), legal: readLegal(),
}));

ipcMain.handle('cmd', async (_e, name, arg) => {
  switch (name) {
    case 'ips': return localIps();
    case 'toggleOutput': return setOutput(!S().output.visible, arg && arg.fullscreen !== undefined ? arg.fullscreen : undefined);
    case 'escapeOutput':
      // Esc blendet das Ausgabefenster nur aus, wenn nur ein Monitor angeschlossen ist
      if (screen.getAllDisplays().length === 1 && outWin && !outWin.isDestroyed()) setOutput(false);
      return true;
    case 'addLogo': {
      const r = await dialog.showOpenDialog(controlWin, { properties: ['openFile'], filters: [{ name: 'Bild', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }] });
      if (r.canceled || !r.filePaths[0]) return false;
      const dest = path.join(userDir, 'logo' + path.extname(r.filePaths[0]).toLowerCase());
      fs.copyFileSync(r.filePaths[0], dest);
      core.saveSettings({ logo: { customFile: dest, customUrl: pathToFileURL(dest).href, customV: Date.now() } });
      return true;
    }
    case 'exportConfig': {
      const stamp = new Date().toISOString().slice(0, 10);
      const r = await dialog.showSaveDialog(controlWin, { defaultPath: 'wvt-countdown-' + stamp + '.wvtcd', filters: [{ name: 'WVT Countdown', extensions: ['wvtcd'] }, { name: 'Alle Dateien', extensions: ['*'] }] });
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      try {
        core.flush();
        fs.writeFileSync(r.filePath, configfile.buildExport(S(), { version: app.getVersion(), withPin: !!(arg && arg.withPin) }));
        return { ok: true, file: r.filePath, size: fs.statSync(r.filePath).size };
      } catch (e) { return { ok: false, error: String(e.message || e) }; }
    }
    case 'importConfig': {
      const r = await dialog.showOpenDialog(controlWin, { properties: ['openFile'], filters: [{ name: 'WVT Countdown', extensions: ['wvtcd'] }, { name: 'Alle Dateien', extensions: ['*'] }] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
      try {
        if (fs.statSync(r.filePaths[0]).size > configfile.MAX_BYTES) return { ok: false, error: 'size' };
        const p = configfile.parseConfig(fs.readFileSync(r.filePaths[0]));
        if (!p.ok) return { ok: false, error: p.error };
        const next = configfile.prepareImport(p.data, { current: S(), userDir, soundDir, toUrl: f => pathToFileURL(f).href });
        core.replaceSettings(next, { source: null });
        return { ok: true, file: r.filePaths[0] };
      } catch (e) { return { ok: false, error: String(e.message || e) }; }
    }
    case 'resetAll': {
      const cur = S();
      for (const c of cur.customSounds || []) { try { if (c.file) fs.unlinkSync(c.file); } catch (e) {} }
      try { if (cur.logo && cur.logo.customFile) fs.unlinkSync(cur.logo.customFile); } catch (e) {}
      const next = clone(DEFAULTS); next.output = clone(cur.output);
      core.replaceSettings(next, { source: null });
      return true;
    }
    case 'resetLogo': core.saveSettings({ logo: { customFile: '', customUrl: '', customV: Date.now() } }); return true;
    default: return core.cmd(name, arg);
  }
});

// Update-Prüfung nur auf Klick im Steuerfenster
ipcMain.handle('checkUpdate', () => updater.checkForUpdate(app.getVersion()));
ipcMain.handle('openReleases', () => shell.openExternal(updater.RELEASES_PAGE));
// Lizenztexte von Chromium/Electron (LICENSES.chromium.html wird mit dem Programm ausgeliefert)
let chromiumWin = null;
ipcMain.handle('openChromiumLicenses', () => {
  const file = [path.join(process.resourcesPath || '', '..', 'LICENSES.chromium.html'), path.join(__dirname, 'node_modules', 'electron', 'dist', 'LICENSES.chromium.html')].find(f => { try { return fs.existsSync(f); } catch (e) { return false; } });
  if (!file) return false;
  if (chromiumWin && !chromiumWin.isDestroyed()) { chromiumWin.focus(); return true; }
  chromiumWin = new BrowserWindow({ width: 900, height: 750, title: 'Chromium – Lizenzen', autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false } });
  chromiumWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  chromiumWin.webContents.on('will-navigate', (e, url) => { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); });
  chromiumWin.on('closed', () => { chromiumWin = null; });
  chromiumWin.loadFile(file);
  return true;
});
ipcMain.handle('saveSettings', (e, partial) => { core.saveSettings(partial, { source: e.sender }); return true; });

ipcMain.handle('addSound', async () => {
  const r = await dialog.showOpenDialog(controlWin, {
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Audio', extensions: ['wav', 'mp3', 'ogg', 'm4a', 'aac', 'flac'] }],
  });
  if (r.canceled) return S().customSounds;
  fs.mkdirSync(soundDir, { recursive: true });
  const list = S().customSounds.slice();
  for (const f of r.filePaths) {
    const id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    const dest = path.join(soundDir, id + path.extname(f));
    fs.copyFileSync(f, dest);
    list.push({ id, name: path.basename(f), url: pathToFileURL(dest).href, file: dest });
  }
  core.saveSettings({ customSounds: list }, { source: controlWin && controlWin.webContents });
  return S().customSounds;
});

ipcMain.handle('removeSound', (e, id) => {
  const s = S().customSounds.find(x => x.id === id);
  if (s) { try { fs.unlinkSync(s.file); } catch (err) {} }
  core.saveSettings({
    customSounds: S().customSounds.filter(x => x.id !== id),
    sounds: S().sounds.map(t => (t.sound === 'custom:' + id ? { ...t, sound: 'builtin:gong' } : t)),
  }, { source: e.sender });
  return { customSounds: S().customSounds, sounds: S().sounds };
});

// ---------- Start ----------
if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (controlWin) { if (controlWin.isMinimized()) controlWin.restore(); controlWin.focus(); } });
  app.whenReady().then(() => {
   showSplash();
   try {
    Menu.setApplicationMenu(null);
    splashStatus('Konfiguration wird geladen …');
    userDir = app.getPath('userData');
    soundDir = path.join(userDir, 'sounds');
    core = createCore({ settingsFile: path.join(userDir, 'settings.json') });
    core.load();
    engine = core.engine;

    // Nur ein Monitor: Vollbild-Ausgabe nicht automatisch starten, sie würde die Steuerung verdecken
    if (screen.getAllDisplays().length === 1) {
      if (S().output.visible && S().output.fullscreen) {
        core.saveSettings({ output: { visible: false } });
        startupNotice = { key: 'outHiddenSingle' };
      }
    } else if (S().output.autoStart && (!S().output.visible || !S().output.fullscreen)) {
      // Zwei oder mehr Monitore: Ausgabe beim Start automatisch im Vollbild öffnen
      core.saveSettings({ output: { visible: true, fullscreen: true } });
    }

    splashStatus('Netzwerk und Fernsteuerung werden vorbereitet …');
    core.hooks.playSound = s => sendToControl('sound', s);
    core.hooks.toast = m => sendToControl('toast', m);
    core.hooks.settingsChanged = (keys, source) => {
      if (keys.includes('output')) applyOutputWindow();
      if (keys.includes('web')) { const k = JSON.stringify([S().web.enabled, S().web.port]); if (k !== lastWebKey) { lastWebKey = k; web.restart(); } }
      if (keys.includes('osc')) osc.restart();
      broadcastSettings(source);
      web.pushSettings();
    };

    web = createWebServer({
      core, appDir: path.join(__dirname, 'app'), assetsDir: path.join(__dirname, 'assets'),
      version: app.getVersion(), changelog: readChangelog(), legal: readLegal(),
      onStatus: st => { webStatus = st; emitStatus(); },
      onClients: c => { webClients = c; emitStatus(); },
    });

    splashStatus('Oberfläche wird geladen …');
    osc = createOsc({ core, onStatus: st => { oscStatus = st; emitStatus(); } });
    createControl();
    controlWin.webContents.once('did-finish-load', () => {
      applyOutputWindow();
      if (startupNotice) sendToControl('toast', startupNotice);
    });
    lastWebKey = JSON.stringify([S().web.enabled, S().web.port]);
    web.restart();
    osc.restart();

    net = startNetwork({
      engine, getSettings: S,
      onStatus: st => { netStatus = st; emitStatus(); },
      onTick: snap => {
        for (const w of [controlWin, outWin]) if (w && !w.isDestroyed()) w.webContents.send('state', snap);
        web.pushState(snap);
      },
    });

    const refresh = () => {
      sendToControl('displays', displayList());
      applyOutputWindow();
      if (screen.getAllDisplays().length === 1 && outWin && !outWin.isDestroyed() && S().output.fullscreen) sendToControl('toast', { key: 'singleNow' });
    };
    screen.on('display-added', refresh);
    screen.on('display-removed', refresh);

    // Notfall-Schalter: Ausgabe ein/aus, auch wenn nur ein Monitor vorhanden ist
    globalShortcut.register('CommandOrControl+Alt+O', () => setOutput(!S().output.visible));
   } catch (e) {
    splashStatus('Start fehlgeschlagen', true); closeSplash();
    dialog.showErrorBox('WVT Countdown', 'Start fehlgeschlagen:\n' + (e && e.stack || e)); app.quit();
   }
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); if (core) core.flush(); if (net) net.stop(); if (web) web.stop(); if (osc) osc.stop(); });
  app.on('window-all-closed', () => app.quit());
}
