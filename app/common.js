'use strict';
// Gemeinsame Hilfsfunktionen für Steuerung und Ausgabe
(function (root) {
  const p2 = n => String(n).padStart(2, '0');

  // fmt: 'auto' (Stunden nur wenn nötig) | 'hms' | 'ms'
  function formatTime(secs, fmt) {
    const neg = secs < 0, a = Math.abs(secs);
    const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), s = a % 60;
    const body = (fmt === 'hms' || (fmt === 'auto' && h > 0))
      ? `${p2(h)}:${p2(m)}:${p2(s)}`
      : `${p2(Math.floor(a / 60))}:${p2(s)}`;
    return (neg ? '-' : '') + body;
  }

  // Farben/Blinken passend zur Restzeit
  function styleFor(snap, set) {
    const c = set.colors;
    if (snap.kind === 'countdown') {
      if (snap.over) return c.over;
      let best = null;
      const thr = r => (r.unit === 'pct' ? ((snap.refMs != null ? snap.refMs : snap.durationMs) / 1000) * (Number(r.pct) || 0) / 100 : r.at);
      let bt = Infinity;
      for (const r of c.rules) { const a = thr(r); if (snap.secs <= a && a < bt) { best = r; bt = a; } }
      if (best) return best;
    }
    return c.base;
  }

  // "25" -> 25 min, "12:30" -> mm:ss, "1:05:00" -> h:mm:ss, mit optionalem "-" (für Sounds). null = ungültig
  function parseTime(str) {
    str = String(str || '').trim();
    let neg = false;
    if (str[0] === '-') { neg = true; str = str.slice(1); }
    let sec = null;
    if (/^\d+$/.test(str)) sec = parseInt(str, 10) * 60;
    else {
      const m = str.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
      if (m) sec = m[3] !== undefined ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]);
    }
    if (sec === null) return null;
    return neg ? -sec : sec;
  }

  function secsToText(sec) {
    const neg = sec < 0, a = Math.abs(sec);
    const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), s = a % 60;
    return (neg ? '-' : '') + (h ? `${h}:${p2(m)}:${p2(s)}` : `${m}:${p2(s)}`);
  }

  const FONT_STACK = "'Segoe UI', Selawik, system-ui, -apple-system, Roboto, 'Helvetica Neue', Arial, sans-serif";
  const fontStack = f => { f = String(f || '').replace(/[\\'"<>;{}]/g, '').trim(); return f ? `'${f}', ${FONT_STACK}` : FONT_STACK; };
  function applyFont(set) { document.documentElement.style.setProperty('--font', fontStack(set && set.fontFamily)); }
  // Haupttext, den die Ausgabe gerade darstellt (für Statusformat 3, Feld SHOWN)
  function shownText(snap, set) {
    if (snap.display === 'TIMER') return formatTime(snap.secs, set.timeFormat);
    if (snap.display === 'CLOCK') { // digital und analog: Uhrzeit des Tool-Rechners
      const d = new Date(snap.now);
      return set.clockFormat === 'hm' ? `${p2(d.getHours())}:${p2(d.getMinutes())}` : `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
    }
    return '';
  }

  root.Common = { applyFont, fontStack, FONT_STACK, formatTime, styleFor, parseTime, secsToText, shownText, p2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Common;
})(typeof window !== 'undefined' ? window : globalThis);
