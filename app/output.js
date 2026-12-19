'use strict';
// Ausgabefenster: nur Anzeige, keine Logos. Nimmt Zustand/Einstellungen per IPC (echtes Fenster)
// oder per postMessage (Vorschau im Steuerfenster) entgegen.
(function () {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), timeEl = $('time'), clockD = $('clockD'), analog = $('analog');
  const msgTop = $('msgTop'), msgBottom = $('msgBottom');
  const urgent = $('urgent'), urgentText = $('urgentText'), urgentTime = $('urgentTime');
  const testEl = $('test'), testRes = $('testRes'), testText = $('testText'), ovClock = $('ovClock'), logoLayer = $('logoLayer'), logoImg = $('logo');
  const isPreview = window.parent !== window; // Vorschau im Steuerfenster bekommt Daten nur per postMessage
  const FOR_WEB = !!window.__WEB__ || /[?&]web\b/.test(location.search);
  if (FOR_WEB) document.body.classList.add('web');
  if (isPreview) document.body.classList.add('preview');
  let S = null, ST = null, lastTime = '', lastClock = '', lastTestRes = '';

  // Ziffernblatt einmalig zeichnen
  (function buildTicks() {
    const g = $('ticks'); let h = '';
    for (let i = 0; i < 60; i++) {
      const big = i % 5 === 0;
      h += `<rect x="${big ? -9 : -2.5}" y="${big ? -440 : -440}" width="${big ? 18 : 5}" height="${big ? 74 : 30}" fill="${i === 0 ? 'var(--accent)' : (big ? '#f2f2f2' : '#9a9a9a')}" transform="rotate(${i * 6})"/>`;
    }
    g.innerHTML = h;
  })();

  function fit() {
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = logoLayer.style.transform = $('urgentBox').style.transform = `translate(-50%,-50%) scale(${k})`;
  }
  addEventListener('resize', fit); fit();

  function cells(str) {
    return [...str].map(ch => ch === ':' ? '<span class="c">:</span>' : ch === '-' ? '<span class="m">-</span>' : `<span class="d">${ch}</span>`).join('');
  }
  function emWidth(str) { return [...str].reduce((w, ch) => w + (ch === ':' ? .30 : ch === '-' ? .46 : .66), 0); }

  function render() {
    requestAnimationFrame(render);
    if (!S || !ST) return;
    const info = draw();
    renderLogo(info.urgent);
  }

  // Auffällige Nachricht (Vollbild, rot blinkend) mit kleiner Zeitangabe darunter – in Countdown- und Uhr-Modus
  function showUrgent(timeStr, t) {
    const txt = S.message.text, n = txt.length;
    urgentText.textContent = txt;
    urgentText.style.fontSize = (n <= 18 ? 230 : n <= 36 ? 175 : n <= 60 ? 135 : 105) + 'px';
    urgentTime.textContent = timeStr;
    const UC = ST.urgentColors || {}; urgent.style.color = UC.text || '#fff';
    urgent.style.background = Math.floor(t / 600) % 2 ? (UC.bg2 || '#8f0000') : (UC.bg1 || '#d40000');
    urgent.style.display = 'block';
    return true;
  }

  function drawOverlay(t, bg, shadow) {
      const d = new Date(t), p2 = Common.p2;
      ovClock.textContent = ST.clockFormat === 'hm' ? `${p2(d.getHours())}:${p2(d.getMinutes())}` : `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
      const m = /^#?([0-9a-f]{6})$/i.exec(String(bg).trim());
      const lum = m ? (parseInt(m[1].slice(0, 2), 16) * .299 + parseInt(m[1].slice(2, 4), 16) * .587 + parseInt(m[1].slice(4, 6), 16) * .114) : 0;
      ovClock.style.color = lum > 140 ? '#111' : '#fff';
      ovClock.style.textShadow = shadow ? '0 0 10px #000, 0 0 4px #000, 0 0 2px #000' : 'none';
      const st2 = ovClock.style; st2.display = 'block'; st2.right = st2.bottom = 'auto'; st2.transform = 'none';
      placeBox(ovClock, ST.clockOverlay, 1920, 1080, 0, 64, 44);
  }

  function draw() {
    const t = Date.now(), c = ST.colors;
    document.documentElement.style.setProperty('--accent', c.accent || '#e78f0a');
    timeEl.style.display = clockD.style.display = analog.style.display = 'none';
    msgTop.style.display = msgBottom.style.display = urgent.style.display = testEl.style.display = ovClock.style.display = 'none';
    let bg = '#000', fg = '#fff';
    const mode = S.display;

    if (mode === 'BLACK') { document.body.style.background = '#000'; return { urgent: false }; }
    if (mode === 'TEST') {
      document.body.style.background = '#000'; testEl.style.display = 'block';
      const dpr = window.devicePixelRatio || 1;
      let l = ST.lang; try { l = localStorage.getItem('wvt-lang') || l; } catch (e) {}
      const r = `${Math.round(innerWidth * dpr)} × ${Math.round(innerHeight * dpr)}` + (Math.abs(dpr - 1) > 0.01 ? ` (${l === 'en' ? 'scaling' : 'Skalierung'} ${Math.round(dpr * 100)} %)` : '');
      if (r !== lastTestRes) { testRes.textContent = r; lastTestRes = r; }
      const T = ST.test || {};
      testEl.querySelector('.edge').style.display = T.outline ? 'block' : 'none';
      testEl.querySelectorAll('.safe').forEach(e => e.style.display = T.safeAreas ? 'block' : 'none');
      const tt = T.text;
      if (tt && tt.enabled && tt.value) {
        testText.style.display = 'block'; testText.textContent = tt.value;
        testText.style.fontSize = (tt.size || 6) + 'vh'; testText.style.color = tt.color || '#fff';
        placeBox(testText, tt, innerWidth, innerHeight, 0.03);
      } else testText.style.display = 'none';
      if (ST.clockOverlay && ST.clockOverlay.enabled) drawOverlay(t, '#000', true);
      return { urgent: false };
    }

    let showMsg = true;
    if (mode === 'CLOCK') {
      bg = c.clockBg; fg = c.clockFg;
      const d = new Date(t);
      const cstr = ST.clockFormat === 'hm' ? `${Common.p2(d.getHours())}:${Common.p2(d.getMinutes())}` : `${Common.p2(d.getHours())}:${Common.p2(d.getMinutes())}:${Common.p2(d.getSeconds())}`;
      if (S.message.urgent && S.message.text) showMsg = !showUrgent(cstr, t);
      if (S.clockStyle === 'analog') {
        analog.style.display = 'block';
        const sec = d.getSeconds() + (ST.analogSmooth ? d.getMilliseconds() / 1000 : 0);
        const min = d.getMinutes() + sec / 60, hr = (d.getHours() % 12) + min / 60;
        $('hHand').setAttribute('transform', `rotate(${hr * 30})`);
        $('mHand').setAttribute('transform', `rotate(${min * 6})`);
        $('sHand').setAttribute('transform', `rotate(${sec * 6})`);
      } else {
        const str = cstr;
        if (str !== lastClock) { clockD.innerHTML = cells(str); lastClock = str; clockD.style.fontSize = Math.min(560, 1760 / emWidth(str)) + 'px'; }
        clockD.style.display = 'block'; clockD.style.color = fg;
      }
    } else {
      const st = Common.styleFor(S, ST);
      bg = st.bg; fg = st.fg;
      if (st.blink && Math.floor(t / 500) % 2 === 1) {
        if (c.blinkMode === 'invert') { const x = bg; bg = fg; fg = x; } else fg = 'transparent';
      }
      const str = Common.formatTime(S.secs, ST.timeFormat);
      if (str !== lastTime) { timeEl.innerHTML = cells(str); lastTime = str; timeEl.style.fontSize = Math.min(600, 1760 / emWidth(str)) + 'px'; }
      timeEl.style.display = 'block'; timeEl.style.color = fg;

      if (S.message.urgent && S.message.text) showMsg = !showUrgent(str, t);
    }
    document.body.style.background = bg; curBg = bg;
    if (mode === 'TIMER' && ST.clockOverlay && ST.clockOverlay.enabled) drawOverlay(t, bg);
    if (showMsg && S.message.text) {
      // Die Zeit bleibt mittig stehen; der Text wird darüber/darunter platziert und bei Platzmangel verkleinert
      const above = ST.messagePos === 'above', el = above ? msgTop : msgBottom;
      const refH = mode === 'CLOCK' ? (S.clockStyle === 'analog' ? 800 : parseFloat(clockD.style.fontSize) || 300) : (parseFloat(timeEl.style.fontSize) || 300);
      const key = S.message.text + '|' + above + '|' + Math.round(refH);
      el.textContent = S.message.text; el.style.display = 'block';
      el.style.color = ST.messageColor || '#ffd24a';
      if (key !== lastMsgKey) {
        const avail = Math.max(60, 540 - refH / 2 - 40 - 30);
        let fs = S.message.text.length > 60 ? 70 : 96;
        el.style.fontSize = fs + 'px';
        while (el.offsetHeight > avail && fs > 28) { fs = Math.floor(fs * 0.92); el.style.fontSize = fs + 'px'; }
        const h = el.offsetHeight;
        lastMsgPos = above ? Math.max(10, 540 - refH / 2 - 40 - h) : Math.min(1080 - h - 10, 540 + refH / 2 + 40);
        lastMsgFs = fs; lastMsgKey = key;
      }
      el.style.fontSize = lastMsgFs + 'px'; el.style.top = lastMsgPos + 'px';
    }
    return { urgent: urgent.style.display === 'block' };
  }

  // Platziert ein Element (absolute) in einer Fläche W×H: Preset (tl,tc,tr,c,bl,bc,br) oder 'custom' = Mittelpunkt in Prozent
  function placeBox(el, cfg, W, H, margin, mx, my) {
    const w = el.offsetWidth, h = el.offsetHeight, pos = cfg.pos || 'c';
    mx = mx == null ? W * margin : mx; my = my == null ? H * margin : my;
    let l, t;
    if (pos === 'custom') { l = (+cfg.x / 100) * W - w / 2; t = (+cfg.y / 100) * H - h / 2; }
    else {
      t = pos === 'c' ? (H - h) / 2 : pos[0] === 't' ? my : H - h - my;
      l = pos === 'c' || pos[1] === 'c' ? (W - w) / 2 : pos[1] === 'l' ? mx : W - w - mx;
    }
    el.style.left = Math.round(Math.max(0, Math.min(W - w, l))) + 'px';
    el.style.top = Math.round(Math.max(0, Math.min(H - h, t))) + 'px';
  }

  let lastMsgKey = '', lastMsgPos = 0, lastMsgFs = 96;
  let lastLogoSrc = '', curBg = '#000';
  const isDark = c => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(c).trim()); if (!m) return true; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); const v = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) < 140; };
  function renderLogo(urgentOn) {
    const L = ST.logo;
    const M = L && L.modes && L.modes[S.display];
    const on = L && (FOR_WEB ? L.web : L.monitor) && M && M.on && !(urgentOn && L.hideOnUrgent);
    if (!on) { logoLayer.style.display = 'none'; return; }
    const src = L.customUrl ? (FOR_WEB ? '/userlogo?v=' + L.customV : L.customUrl) : (!L.plate && isDark(curBg) ? '../assets/logo-dark.svg' : '../assets/logo.svg');
    if (src !== lastLogoSrc) { logoImg.src = src; lastLogoSrc = src; }
    const st = logoImg.style;
    st.width = Math.round(19.2 * (M.size || 16)) + 'px'; st.height = 'auto'; st.opacity = String(L.opacity / 100);
    st.background = L.plate ? '#fff' : 'transparent'; st.padding = L.plate ? '14px' : '0';
    st.position = 'absolute'; st.transform = 'none';
    logoLayer.style.display = 'block';
    placeBox(logoImg, M, 1920, 1080, 0, 64, 44);
  }

  function setState(s) { S = s; }
  function setTitle() {
    if (!FOR_WEB || isPreview || !ST) return;
    let l = ST.lang; try { l = localStorage.getItem('wvt-lang') || l; } catch (e) {}
    document.title = l === 'en' ? 'Speaker Time' : 'Redezeit';
  }
  function setSettings(s) { ST = s; setTitle(); Common.applyFont(s); }

  if (window.api && !isPreview) {
    window.api.init().then(d => { S = d.state; ST = d.settings; setTitle(); Common.applyFont(ST); });
    window.api.onState(setState);
    window.api.onSettings(setSettings);
  }
  // Esc: blendet das Ausgabefenster aus (Hauptprozess erlaubt das nur bei einem Monitor)
  addEventListener('keydown', e => { if (e.key === 'Escape' && window.api && !isPreview && !FOR_WEB) window.api.cmd('escapeOutput'); });
  if (FOR_WEB && !isPreview) {
    const fsBtn = $('fsBtn'); let hideT = null;
    const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); };
    const showUi = () => { document.body.classList.add('showui'); clearTimeout(hideT); hideT = setTimeout(() => document.body.classList.remove('showui'), 2500); };
    ['mousemove', 'touchstart'].forEach(ev => addEventListener(ev, showUi, { passive: true }));
    fsBtn.addEventListener('click', e => { e.stopPropagation(); toggleFs(); });
    addEventListener('dblclick', toggleFs);
    // Bildschirm anbehalten (wie beim Video-Schauen): Wake-Lock-API (nur bei https/localhost) und als Ersatz ein unsichtbares Endlos-Video,
    // das im Browser auch über http funktioniert. Das Video darf erst nach der ersten Berührung starten.
    let lock = null;
    const getLock = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { lock = null; } };
    getLock();
    const vid = document.createElement('video');
    vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('loop', ''); vid.muted = true; vid.loop = true; vid.playsInline = true;
    vid.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    vid.innerHTML = '<source src="data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAJKEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggI07AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECPQAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYgscV4ih3XDXZyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAvrwgDgibCBQLqBQJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYgscV4ih3XDXWfIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDEuMDAwMDAwMDAwAB9DtnVAj+eBAKOqgQAAgPACAJ0BKkAAQAAARwiFhYiFhIgCAgAGcDxCYAqyIPcwAP7/q1CAo5aBAMgA0QEAARAQABgAGFgv9AAIjoAAo5aBAZAA0QEAARAQABgAGFgv9AAIjoAAo5aBAlgA0QEAARAQABgAGFgv9AAIjoAAo5aBAyAA0QEAARAQABgAGFgv9AAIjoAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==" type="video/webm"><source src="data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAN5bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAqN0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAEAAAABAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAQAAABAAAAAAIbbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABxm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAYZzdGJsAAAAwnN0c2QAAAAAAAAAAQAAALJhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAEAAQABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAAOGF2Y0MBZAAK/+EAGmdkAAqscgREJsBEAAADAAQAAAMAKDxIlhGAAQAHaOhDg5LIsP34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAYOAAAGDgAAAAYc3R0cwAAAAAAAAABAAAABQAACAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAADhjdHRzAAAAAAAAAAUAAAABAAAQAAAAAAEAACgAAAAAAQAAEAAAAAABAAAAAAAAAAEAAAgAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAAFAAAAAQAAAChzdHN6AAAAAAAAAAAAAAAFAAAC0wAAAA0AAAANAAAADQAAAA0AAAAUc3RjbwAAAAAAAAABAAADqQAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjAuMTYuMTAwAAAACGZyZWUAAAMPbWRhdAAAAq8GBf//q9xF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjQgcjMxMDggMzFlMTlmOSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjMgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0xIHJlZj0xNiBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MTMzIG1lPXVtaCBzdWJtZT0xMCBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTI0IGNocm9tYV9tZT0xIHRyZWxsaXM9MiA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTIgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz04IGJfcHlyYW1pZD0yIGJfYWRhcHQ9MiBiX2JpYXM9MCBkaXJlY3Q9MyB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTIga2V5aW50PTI1MCBrZXlpbnRfbWluPTUgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD02MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTQwLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAAcZYiBAAJf/t4jwKYeR0XVc8ZHqGY2Zs/J41mB6QAAAAlBmgiNiH//ATEAAAAJQZ4QRxBD/zghAAAACQGeGCaIf/87oAAAAAkBnhhtSH//O6E=" type="video/mp4">';
    document.body.appendChild(vid);
    const startVid = () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}); };
    ['touchstart', 'click', 'keydown'].forEach(ev => addEventListener(ev, () => { if (vid.paused) startVid(); if (!lock) getLock(); }, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { getLock(); if (vid.paused) startVid(); } });
    // Pausiert Android das Video (z. B. durch einen Benachrichtigungston), sofort und zur Sicherheit alle paar Sekunden neu starten
    vid.addEventListener('pause', () => { if (document.visibilityState === 'visible') setTimeout(startVid, 200); });
    setInterval(() => { if (vid.paused && document.visibilityState === 'visible') startVid(); if (!lock) getLock(); }, 5000);
    startVid();
  }
  addEventListener('message', e => {
    const m = e.data || {};
    if (m.t === 'state') setState(m.v); else if (m.t === 'settings') setSettings(m.v);
  });
  requestAnimationFrame(render);
})();
