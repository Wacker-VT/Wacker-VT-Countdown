'use strict';
// Windows "Peek": Beim Hovern über eine Taskleisten-Miniatur blendet Windows alle anderen Fenster aus,
// auch das Vollbild-Ausgabefenster. Dieses Modul nimmt ein Fenster von Peek aus (DwmSetWindowAttribute).
// Nur unter Windows und nur wenn die Bibliothek "koffi" vorhanden ist; bei jedem Fehler passiert nichts.
let fn = null, failed = false;
const DWMWA_DISALLOW_PEEK = 11, DWMWA_EXCLUDED_FROM_PEEK = 12;

function load() {
  if (fn || failed) return fn;
  try {
    const koffi = require('koffi');
    const dwm = koffi.load('dwmapi.dll');
    fn = dwm.func('int32_t __stdcall DwmSetWindowAttribute(uintptr_t hwnd, uint32_t attr, _In_ int32_t *val, uint32_t size)');
  } catch (e) { failed = true; console.warn('Peek-Ausschluss nicht verfuegbar:', e && e.message); }
  return fn;
}

function excludeFromPeek(win) {
  if (process.platform !== 'win32' || !win || win.isDestroyed()) return false;
  const f = load(); if (!f) return false;
  try {
    const buf = win.getNativeWindowHandle();
    const hwnd = buf.length >= 8 ? Number(buf.readBigUInt64LE(0)) : buf.readUInt32LE(0);
    const r1 = f(hwnd, DWMWA_EXCLUDED_FROM_PEEK, [1], 4);
    const r2 = f(hwnd, DWMWA_DISALLOW_PEEK, [1], 4);
    return r1 === 0 || r2 === 0;
  } catch (e) { console.warn('Peek-Ausschluss fehlgeschlagen:', e && e.message); return false; }
}

module.exports = { excludeFromPeek };
