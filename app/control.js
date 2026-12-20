'use strict';
(async function () {
  const api = window.api;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  const init = await api.init();
  let settings = init.settings, S = init.state, displays = init.displays, status = init.status, network = init.network;
  let tab = 'colors';
  const WEB = !!window.__WEB__;
  if (WEB) document.body.classList.add('web');
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const curLang = () => (WEB && lsGet('wvt-lang')) || settings.lang;
  const t = k => ((I18N[curLang()] || I18N.de)[k]) ?? k;
  const curTheme = () => (WEB ? lsGet('wvt-theme') : settings.theme) || 'auto';
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const th = curTheme();
    document.documentElement.dataset.theme = th === 'dark' || (th === 'auto' && mq && mq.matches) ? 'dark' : 'light';
  }
  if (mq) (mq.addEventListener ? mq.addEventListener('change', applyTheme) : mq.addListener(applyTheme));
  const can = g => !WEB || !!(window.__perm && window.__perm[g]);

  // ---------- Vorschau (iframe) ----------
  const pv = $('#pv'), pvwrap = $('#pvwrap');
  if (WEB) pv.src = 'output.html?web';
  const post = (type, v) => { try { pv.contentWindow.postMessage({ t: type, v }, '*'); } catch (e) {} };
  const scalePv = () => { pv.style.transform = `scale(${pvwrap.clientWidth / 1920})`; };
  new ResizeObserver(scalePv).observe(pvwrap); scalePv();
  pv.addEventListener('load', () => { post('settings', settings); post('state', S); });

  // ---------- Hilfen ----------
  const get = p => p.split('.').reduce((o, k) => (o == null ? o : o[k]), settings);
  function set(p, v) {
    const ks = p.split('.'); let o = settings;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }
  function save(top) {
    if (WEB && !can('settings')) return;
    Promise.resolve(api.saveSettings({ [top]: settings[top] })).catch(() => {});
    post('settings', settings);
  }
  function closeDrawer() { document.body.classList.remove('settings-open'); $('#btnSettings').classList.remove('open'); }
  function applyPerm() {
    $$('[data-perm]').forEach(e => e.classList.toggle('noperm', !can(e.dataset.perm)));
    // Ohne Einstellungs-Recht bleibt im Browser nur "Darstellung" (gilt nur für das eigene Gerät)
    const canSet = can('settings');
    $$('#tabs button').forEach(b => b.classList.toggle('noperm', !canSet && b.dataset.tab !== 'look'));
    if (!canSet && tab !== 'look') { tab = 'look'; renderPane(); }
  }
  window.addEventListener('permchange', applyPerm);
  const fitHeader = () => { const h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hh', h.offsetHeight + 'px'); };
  window.addEventListener('resize', fitHeader); setTimeout(fitHeader, 0); setTimeout(fitHeader, 600);


  // ---------- Anordnung der Blöcke ----------
  const CARDS = ['live', 'control', 'message', 'timewarp'];
  const DEF_LAYOUT = { left: ['live', 'control'], right: ['message', 'timewarp'] };
  function normLayout(l) {
    const out = { left: [], right: [] }, seen = new Set();
    for (const side of ['left', 'right']) for (const id of (l && Array.isArray(l[side]) ? l[side] : [])) if (CARDS.includes(id) && !seen.has(id)) { seen.add(id); out[side].push(id); }
    for (const id of DEF_LAYOUT.left.concat(DEF_LAYOUT.right)) if (!seen.has(id)) out[DEF_LAYOUT.left.includes(id) ? 'left' : 'right'].push(id);
    return out;
  }
  function getLayout() {
    if (WEB) { try { return normLayout(JSON.parse(lsGet('wvt-layout') || 'null')); } catch (e) { return normLayout(null); } }
    return normLayout(settings.layout);
  }
  function setLayout(l) {
    if (WEB) lsSet('wvt-layout', JSON.stringify(l)); else { settings.layout = l; Promise.resolve(api.saveSettings({ layout: l })).catch(() => {}); }
    applyLayout();
  }
  function applyLayout() {
    const l = getLayout();
    for (const [side, col] of [['left', $('#colL')], ['right', $('#colR')]]) for (const id of l[side]) {
      const card = document.querySelector(`[data-card="${id}"]`); if (card) col.appendChild(card);
    }
    $$('.arr').forEach(a => a.remove());
    if (document.body.classList.contains('arranging')) {
      for (const side of ['left', 'right']) l[side].forEach((id, i) => {
        const card = document.querySelector(`[data-card="${id}"]`); if (!card) return;
        const bar = document.createElement('div'); bar.className = 'arr';
        bar.innerHTML = `<button data-move="up" data-id="${id}" ${i === 0 ? 'disabled' : ''} title="${t('arrUp')}">▲</button><button data-move="down" data-id="${id}" ${i === l[side].length - 1 ? 'disabled' : ''} title="${t('arrDown')}">▼</button><button data-move="side" data-id="${id}" title="${t('arrSide')}">⇄</button>`;
        card.insertBefore(bar, card.firstChild);
      });
    }
  }
  function setArranging(on) {
    document.body.classList.toggle('arranging', on);
    $('#arrBar').hidden = !on;
    if (on) closeDrawer();
    applyLayout();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-move]'); if (!b) return;
    const l = getLayout(), id = b.dataset.id, side = l.left.includes(id) ? 'left' : 'right', arr = l[side], i = arr.indexOf(id);
    if (b.dataset.move === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    else if (b.dataset.move === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
    else if (b.dataset.move === 'side') { arr.splice(i, 1); l[side === 'left' ? 'right' : 'left'].push(id); }
    setLayout(l);
  });
  $('#arrDone').onclick = () => setArranging(false);
  $('#arrReset').onclick = () => setLayout(clone(DEF_LAYOUT));
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- Dialog ----------
  function hideModal() { $('#modal').hidden = true; }
  function showModal(title, body, buttons) {
    $('#mTitle').textContent = title; $('#mBody').innerHTML = body;
    const bar = $('#mBtns'); bar.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button'); el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => { hideModal(); if (b.onClick) b.onClick(); };
      bar.appendChild(el);
    });
    $('#modal').hidden = false;
  }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') hideModal(); });
  const flash = el => { el.classList.add('bad'); setTimeout(() => el.classList.remove('bad'), 900); };
  const hhmmss = ms => { const d = new Date(ms); return `${Common.p2(d.getHours())}:${Common.p2(d.getMinutes())}:${Common.p2(d.getSeconds())}`; };
  const stepLabel = s => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`);

  let updState = null;
  function updHtml() {
    if (updState.busy) return esc(t('updChecking'));
    if (updState.status === 'newer') return `<span>${esc(t('updNewer').replace('{v}', updState.latest))}</span> <button class="primary" data-act="openReleases">${t('updOpen')}</button>`;
    return esc(updState.status === 'current' ? t('updCurrent') : t('updError'));
  }
  function legalModal(title, text) { showModal(title, `<pre class="legal">${esc((text || '').replace(/```/g, '').trim() || '–')}</pre>`, [{ label: t('close'), cls: 'primary' }]); }

  // Kleines Spiel (Easter Egg, app/egg.js): Zeitjagd – Retro-Jump-'n'-Run
  function eggGame() {
    showModal(curLang() === 'en' ? 'Chasing Time' : 'Zeitjagd', '<div id="egg"></div>', [{ label: t('close'), cls: 'primary' }]);
    if (window.WVTEgg) window.WVTEgg.mount(document.getElementById('egg'), curLang());
  }

  function applyI18n() {
    document.documentElement.lang = curLang();
    applyTheme();
    $$('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(e => { e.placeholder = t(e.dataset.i18nPh); });
    const dl = $('#dispLink'); dl.title = dl.ariaLabel = t('dispLink'); $('#btnSettings').title = t('settings');
    document.title = WEB ? 'Wacker-VT Timer' : 'WVT Countdown';
  }

  // ---------- Steuerung (links) ----------
  function renderControls() {
    const js = settings.jogSteps.filter(x => x > 0);
    const rev = [...js].sort((a, b) => b - a), asc = [...js].sort((a, b) => a - b);
    $('#jogRow').innerHTML =
      rev.map(s => `<button data-jog="${-s}">−${stepLabel(s)}</button>`).join('') +
      asc.map(s => `<button data-jog="${s}">+${stepLabel(s)}</button>`).join('');
    $('#presetRow').innerHTML = settings.presets.map(p =>
      `<button data-preset="${p.sec}">${esc(p.label || Common.secsToText(p.sec))}</button>`).join('');
    $('#quickRow').innerHTML = settings.quickMessages.filter(Boolean).map((m, i) =>
      `<span class="inline"><button class="small" data-qm="${i}">${esc(m)}</button><button class="small" data-qmu="${i}">!</button></span>`).join('');
  }

  function updateLive() {
    const badge = $('#stateBadge');
    badge.className = 'badge ' + S.state; badge.textContent = t(S.state);
    $('#miniBadge').className = 'badge ' + S.state; $('#miniBadge').textContent = t(S.state);
    // Ausgabe hält bei 00:00 (kein Hochzählen) – die Steuerung zeigt die Überzeit trotzdem
    const shownSecs = S.over && S.kind === 'countdown' && S.secs >= 0 && S.overSecs > 0 ? -S.overSecs : S.secs;
    $('#bigTime').textContent = $('#miniTime').textContent = Common.formatTime(shownSecs, settings.timeFormat);
    const st = Common.styleFor(S, settings);
    $('#bigTime').style.color = $('#miniTime').style.color = S.display === 'TIMER' && S.over ? '#c62828' : '';
    $('#endsLbl').textContent = S.state === 'PLAYING' ? t('endsAt') : t('endsAtIdle');
    $('#endsAt').textContent = S.endsAt ? hhmmss(S.endsAt) : '–';
    $('#loaded').textContent = S.kind === 'countdown' ? `${t('loaded')}: ${Common.secsToText(Math.round(S.durationMs / 1000))}` : '';
    $('#btnStart').textContent = S.state === 'PAUSED' ? t('resume') : t('start');
    $('#btnStart').disabled = S.state === 'PLAYING';
    $('#btnPause').disabled = S.state !== 'PLAYING';
    $('#btnStop').disabled = S.state === 'STOPPED' && !S.over && S.kind === 'countdown' && Math.round(S.valueMs) === S.durationMs;
    $$('#modeSeg button').forEach(b => b.classList.toggle('active', b.dataset.mode === S.kind));
    $$('#dispRow button').forEach(b => {
      const d = b.dataset.disp;
      b.classList.toggle('active', d === 'TIMER' ? S.display === 'TIMER' : d === 'CLOCKD' ? S.display === 'CLOCK' && S.clockStyle === 'digital'
        : d === 'CLOCKA' ? S.display === 'CLOCK' && S.clockStyle === 'analog' : S.display === d);
    });
    $('#btnOverlay').classList.toggle('active', !!settings.clockOverlay.enabled);
    $('#dispLink').hidden = !(WEB && settings.web && settings.web.display);
    const pct = Math.round(S.speed * 100);
    if (document.activeElement !== $('#twNum')) $('#twNum').value = pct;
    if (document.activeElement !== $('#twRange')) $('#twRange').value = Math.min(300, Math.max(10, pct));
    const m = S.message;
    const on = !!m.text;
    $('#btnMsg').classList.toggle('active', on && !m.urgent); $('#btnUrgent').classList.toggle('active', on && !!m.urgent);
    $$('#quickRow [data-qm]').forEach(b => b.classList.toggle('active', on && !m.urgent && settings.quickMessages.filter(Boolean)[+b.dataset.qm] === m.text));
    $$('#quickRow [data-qmu]').forEach(b => b.classList.toggle('active', on && !!m.urgent && settings.quickMessages.filter(Boolean)[+b.dataset.qmu] === m.text));
    $('#msgActive').innerHTML = m.text ? `${t('msgActive')}: <b>${esc(m.text)}</b> (${t(m.urgent ? 'msgUrgentTag' : 'msgNormalTag')})` : t('msgNone');
  }

  // ---------- Klicks links ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.jog) api.cmd('jog', +d.jog);
    else if (d.preset) api.cmd('preset', +d.preset);
    else if (d.disp) {
      if (d.disp === 'CLOCKD') api.cmd('clockStyle', 'digital');
      else if (d.disp === 'CLOCKA') api.cmd('clockStyle', 'analog');
      else api.cmd('display', d.disp);
    } else if (d.mode) api.cmd(d.mode === 'stopwatch' ? 'stopwatch' : 'countdownMode');
    else if (d.qm !== undefined) api.cmd('message', { text: settings.quickMessages.filter(Boolean)[+d.qm], urgent: false });
    else if (d.qmu !== undefined) api.cmd('message', { text: settings.quickMessages.filter(Boolean)[+d.qmu], urgent: true });
  });
  $('#btnStart').onclick = () => api.cmd('go');
  $('#btnPause').onclick = () => api.cmd('pause');
  $('#btnStop').onclick = () => api.cmd('stop');
  const doSet = () => {
    const sec = Common.parseTime($('#setTime').value);
    if (sec === null || sec < 0) return flash($('#setTime'));
    api.cmd('setDuration', sec); $('#setTime').value = '';
  };
  $('#btnSet').onclick = doSet;
  $('#setTime').addEventListener('keydown', e => { if (e.key === 'Enter') doSet(); });
  $('#twRange').addEventListener('input', e => { $('#twNum').value = e.target.value; api.cmd('timewarp', +e.target.value); });
  $('#twNum').addEventListener('change', e => { const v = Math.min(1000, Math.max(1, +e.target.value || 100)); e.target.value = v; api.cmd('timewarp', v); });
  $('#twReset').onclick = () => api.cmd('timewarp', 100);
  const twStep = d => { const v = Math.min(1000, Math.max(1, (+$('#twNum').value || Math.round(S.speed * 100)) + d)); $('#twNum').value = v; api.cmd('timewarp', v); };
  $('#twMinus').onclick = () => twStep(-1); $('#twPlus').onclick = () => twStep(1);
  $('#btnTarget').onclick = () => {
    const m = $('#targetTime').value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return flash($('#targetTime'));
    api.cmd('target', { h: +m[1], m: +m[2], s: +(m[3] || 0) });
  };
  const sendMsg = urgent => { const text = $('#msgText').value.trim(); if (!text) return flash($('#msgText')); api.cmd('message', { text, urgent }); };
  $('#btnMsg').onclick = () => sendMsg(false);
  $('#btnUrgent').onclick = () => sendMsg(true);
  $('#btnMsgClear').onclick = () => { api.cmd('clearMessage'); $('#msgText').value = ''; };
  $('#msgText').addEventListener('keydown', e => { if (e.key === 'Enter') sendMsg(e.shiftKey); });
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && can('startStop') && !/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement.tagName)) { e.preventDefault(); api.cmd('togglePause'); }
  });
  $('#btnSettings').onclick = () => { const o = document.body.classList.toggle('settings-open'); $('#btnSettings').classList.toggle('open', o); };
  $('#btnCloseSettings').onclick = closeDrawer;
  $('#btnOverlay').onclick = () => api.cmd('overlay');
  $('#btnStopSound').onclick = () => stopAllSounds();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { stopAllSounds(); hideModal(); } });
  let toastTimer = null;
  function toast(msg, err) {
    const el = $('#toast'); el.textContent = msg; el.className = 'show' + (err ? ' err' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = ''; }, 4500);
  }
  document.addEventListener('change', e => {
    if (e.target.id !== 'theme') return;
    const v = e.target.value;
    if (WEB) lsSet('wvt-theme', v); else { settings.theme = v; save('theme'); }
    applyTheme();
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'lang') return;
    const l = e.target.value;
    if (WEB) lsSet('wvt-lang', l); else { settings.lang = l; save('lang'); }
    applyI18n(); renderControls(); renderPane(); updateLive(); renderNet();
  });

  // ---------- Einstellungs-Tabs ----------
  const colorRow = (path, label) => `<label>${t(label)} <input type="color" data-path="${path}" value="${get(path)}"></label>`;
  const check = (path, label) => `<label><input type="checkbox" data-path="${path}" ${get(path) ? 'checked' : ''}> ${t(label)}</label>`;
  const timeField = (path, extra = '') => `<input type="text" class="time" data-path="${path}" data-time="1" value="${Common.secsToText(get(path))}" ${extra}>`;
  // Schwelle: Zeit (Min:Sek) oder % der eingestellten Dauer, umschaltbar pro Regel/Aktion
  const thrField = (base, r) => (r.unit === 'pct'
    ? `<span class="nw"><input type="number" min="0" max="100" class="pct" data-path="${base}.pct" data-num="1" value="${r.pct != null ? r.pct : 20}"><span>%</span></span>`
    : timeField(`${base}.at`))
    + `<select class="unit" data-path="${base}.unit" data-str="1" title="${t('unitTip')}">${opt('time', r.unit === 'pct' ? 'pct' : 'time', t('unitTime'))}${opt('pct', r.unit, t('unitPct'))}</select>`;
  const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;

  function paneColors() {
    const c = settings.colors;
    return `
    <div class="sect"><h3>${t('colBase')}</h3><div class="row">${colorRow('colors.base.fg', 'colText')}${colorRow('colors.base.bg', 'colBg')}</div></div>
    <div class="sect"><h3>${t('colRules')}</h3><div class="hint">${t('colRulesHint')}</div>
      ${c.rules.map((r, i) => `<div class="row"><span>${t('colAt')}</span>${thrField(`colors.rules.${i}`, r)}
        ${colorRow(`colors.rules.${i}.fg`, 'colText')}${colorRow(`colors.rules.${i}.bg`, 'colBg')}${check(`colors.rules.${i}.blink`, 'colBlink')}
        <button class="x" data-act="delRule" data-i="${i}">✕</button></div>`).join('')}
      <div class="row"><button class="small" data-act="addRule">+ ${t('colAdd')}</button></div></div>
    <div class="sect"><h3>${t('colOver')}</h3>
      <div class="row">${colorRow('colors.over.fg', 'colText')}${colorRow('colors.over.bg', 'colBg')}${check('colors.over.blink', 'colBlink')}</div>
      <div class="row">${check('colors.over.countUp', 'colCountUp')}</div><div class="hint">${t('colCountUpHint')}</div>
      <div class="row"><label>${t('colBlinkMode')} <select data-path="colors.blinkMode">${opt('text', c.blinkMode, t('blinkText'))}${opt('invert', c.blinkMode, t('blinkInvert'))}</select></label></div></div>
    <div class="sect"><h3>${t('colClock')}</h3>
      <div class="row">${colorRow('colors.clockFg', 'colClockFg')}${colorRow('colors.clockBg', 'colClockBg')}</div>
      <div class="row">${colorRow('colors.accent', 'colAccent')}${colorRow('messageColor', 'colMsg')}</div></div>
    <div class="sect"><h3>${t('colUrgent')}</h3>
      <div class="row">${colorRow('urgentColors.text', 'colText')}${colorRow('urgentColors.bg1', 'colUrgBg1')}${colorRow('urgentColors.bg2', 'colUrgBg2')}</div>
      <div class="hint">${t('colUrgentHint')}</div></div>`;
  }

  function paneDisplay() {
    return `
    <div class="sect"><h3>${t('secTimeClock')}</h3><div class="row"><label>${t('dispFmt')} <select data-path="timeFormat">
        ${opt('auto', settings.timeFormat, t('fmtAuto'))}${opt('hms', settings.timeFormat, t('fmtHms'))}${opt('ms', settings.timeFormat, t('fmtMs'))}</select></label></div>
      <div class="row"><label>${t('clockFmt')} <select data-path="clockFormat">${opt('hms', settings.clockFormat, t('clockHms'))}${opt('hm', settings.clockFormat, t('clockHm'))}</select></label></div>
      <div class="row">${check('analogSmooth', 'analogSmooth')}</div>
      <div class="row">${check('clockOverlay.enabled', 'overlayOn')}</div>
      <div class="row"><span>${t('overlayPos')}:</span>${posControl('clockOverlay', settings.clockOverlay)}</div>
      <div class="hint">${t('logoPosHint')}</div></div>
    <div class="sect"><h3>${t('secMessage')}</h3>
      <div class="row"><label>${t('msgPos')} <select data-path="messagePos">${opt('below', settings.messagePos, t('posBelow'))}${opt('above', settings.messagePos, t('posAbove'))}</select></label></div></div>
    ${WEB ? '' : paneFont()}${paneLogo()}${paneTest()}`;
  }

  function paneFont() {
    return `<div class="sect"><h3>${t('fontTitle')}</h3>
      <div class="row"><label>${t('fontFamily')} <input type="text" id="fontIn" data-path="fontFamily" data-str="1" value="${esc(settings.fontFamily || '')}" placeholder="Segoe UI" style="width:220px" autocomplete="off"></label>
        <button data-act="fontDefault">${t('fontDefault')}</button> <button data-act="fontLoad">${t('fontLoad')}</button></div>
      <div id="fontBox" class="fontbox" ${window.__fonts ? '' : 'hidden'}></div>
      <div class="fontprev" id="fontPrev" style="font-family: ${esc(Common.fontStack(settings.fontFamily))}">${t('fontPrev')} 0123456789 – 12:34:56</div>
      <div class="hint">${t('fontHint')}</div></div>`;
  }

  const POS = ['tl', 'tc', 'tr', 'c', 'bl', 'bc', 'br'];
  const posKey = k => 'pos' + (k === 'c' ? 'C' : k[0].toUpperCase() + k[1]) + '2';
  // Position: Preset-Auswahl plus "Frei (Prozent)" mit X/Y
  function posControl(path, cfg) {
    const o = POS.map(k => opt(k, cfg.pos, t(posKey(k)))).join('') + opt('custom', cfg.pos, t('posCustom'));
    const xy = cfg.pos === 'custom'
      ? `<label>${t('posX')} <input type="number" min="0" max="100" step="0.5" data-path="${path}.x" data-num="1" value="${cfg.x}"></label>
         <label>${t('posY')} <input type="number" min="0" max="100" step="0.5" data-path="${path}.y" data-num="1" value="${cfg.y}"></label>` : '';
    return `<select data-path="${path}.pos">${o}</select>${xy}`;
  }

  function paneLogo() {
    const lg = settings.logo;
    const modeKey = { TIMER: 'dispTimer', CLOCK: 'dispClockD', BLACK: 'dispBlack', TEST: 'dispTest' };
    return `<div class="sect"><h3>${t('logoTitle')}</h3>
      <div class="row">${check('logo.monitor', 'logoMonitor')}</div>
      <div class="row">${check('logo.web', 'logoWeb')}</div>
      <div class="row"><label>${t('logoOpacity')} <input type="number" min="10" max="100" data-path="logo.opacity" data-num="1" value="${lg.opacity}"></label></div>
      <div class="row">${check('logo.plate', 'logoPlate')}${check('logo.hideOnUrgent', 'logoHideUrgent')}</div>
      <div class="lbl">${t('logoModes')}</div>
      ${Object.keys(modeKey).map(m => `<div class="row">${check('logo.modes.' + m + '.on', modeKey[m])}${posControl('logo.modes.' + m, lg.modes[m])}<label>${t('testTextSize')} % <input type="number" min="5" max="60" title="${t('logoSize')}" data-path="logo.modes.${m}.size" data-num="1" value="${lg.modes[m].size}"></label></div>`).join('')}
      <div class="hint">${t('logoPosHint')}</div>
      ${WEB ? '' : `<div class="row"><button class="small" data-act="addLogo">${t('logoChoose')}</button><button class="small" data-act="resetLogo">${t('logoReset')}</button></div>`}</div>`;
  }

  function paneTest() {
    const T = settings.test, x = T.text;
    return `<div class="sect"><h3>${t('testTitle')}</h3>
      <div class="row">${check('test.outline', 'testOutline')}</div>
      <div class="row">${check('test.safeAreas', 'testSafe')}</div>
      <div class="row">${check('test.text.enabled', 'testTextOn')}</div>
      <div class="row"><input type="text" class="grow" placeholder="${esc(t('testTextPh'))}" data-path="test.text.value" data-str="1" value="${esc(x.value)}"></div>
      <div class="row"><span>${t('testTextPos')}:</span>${posControl('test.text', x)}</div>
      <div class="row"><label>${t('testTextSize')} % <input type="number" min="1" max="30" step="0.5" data-path="test.text.size" data-num="1" value="${x.size}"></label>
        <label>${t('testTextColor')} <input type="color" data-path="test.text.color" data-str="1" value="${esc(x.color)}"></label></div></div>`;
  }

  function paneSounds() {
    const sounds = ['builtin:gong', 'builtin:beep', 'builtin:buzzer', 'builtin:chime', 'builtin:alarm'];
    const options = cur => sounds.map(x => opt(x, cur, t(x))).join('') +
      settings.customSounds.map(c => opt('custom:' + c.id, cur, '♪ ' + esc(c.name))).join('');
    const rows = settings.sounds.map((s, i) => {
      const type = s.type || 'sound';
      const detail = type === 'sound'
        ? `<select class="grow" data-path="sounds.${i}.sound">${options(s.sound)}</select>
           <span class="nw"><input type="number" min="1" max="20" title="${t('sndRepeat')}" data-path="sounds.${i}.repeat" data-num="1" value="${s.repeat || 1}"><span>×</span></span>`
        : `<input type="text" class="host" placeholder="${esc(t('actHostPh'))}" data-path="sounds.${i}.host" data-str="1" value="${esc(s.host || '')}">
           <input type="number" class="port" min="1" max="65535" placeholder="${esc(t('actPortPh'))}" data-path="sounds.${i}.port" data-num="1" value="${s.port || ''}">`;
      const cmdRow = type === 'sound' ? '' : `<div class="row cmdrow"><input type="text" class="grow" placeholder="${esc(t('actPayloadPh'))}" data-path="sounds.${i}.payload" data-str="1" value="${esc(s.payload || '')}">${type === 'tcp' ? `<label class="nw"><input type="checkbox" data-path="sounds.${i}.eol" ${s.eol !== false ? 'checked' : ''}> CRLF</label>` : ''}</div>`;
      return `<div class="arow"><div class="row">
        <input type="checkbox" data-path="sounds.${i}.enabled" ${s.enabled !== false ? 'checked' : ''}>
        <span>${t('sndAt')}</span>${thrField(`sounds.${i}`, s)}
        <select data-path="sounds.${i}.type">${opt('sound', type, t('typeSound'))}${opt('tcp', type, t('typeTcp'))}${opt('udp', type, t('typeUdp'))}</select>
        <span class="detail">${detail}</span>
        <button class="small push" title="${t('sndTest')}" data-act="testSound" data-i="${i}">▶</button>
        <button class="x" data-act="delSound" data-i="${i}">✕</button></div>${cmdRow}</div>`;
    }).join('');
    return `
    <div class="sect"><h3>${t('actTitle')}</h3><div class="hint">${t('actHint')}</div>
      ${rows}
      <div class="hint">${t('actEsc')}</div>
      <div class="row"><button class="small" data-act="addSound">+ ${t('actAdd')}</button></div>
      <div class="row"><label>${t('volume')} <input type="range" min="0" max="1" step="0.05" data-path="soundVolume" data-num="1" value="${settings.soundVolume}"></label></div></div>
    <div class="sect"><h3>${t('sndCustom')}</h3>
      ${settings.customSounds.length ? settings.customSounds.map(c => `<div class="row"><span class="grow">♪ ${esc(c.name)}</span>
        ${WEB ? '' : `<button class="small" data-act="testFile" data-id="${c.id}">▶</button><button class="x" data-act="delFile" data-id="${c.id}">✕</button>`}</div>`).join('') : `<div class="hint">${t('sndNone')}</div>`}
      ${WEB ? '' : `<div class="row"><button class="small" data-act="addFile">+ ${t('sndAddFile')}</button></div>`}</div>`;
  }

  function panePresets() {
    return `
    <div class="sect"><h3>${t('prTitle')}</h3>
      ${settings.presets.map((p, i) => `<div class="row"><input type="text" class="grow" data-path="presets.${i}.label" placeholder="${esc(t('prLabel'))}" value="${esc(p.label || '')}">
        <span>${t('prTime')}</span>${timeField(`presets.${i}.sec`)}<button class="x" data-act="delPreset" data-i="${i}">✕</button></div>`).join('')}
      <div class="row"><button class="small" data-act="addPreset">+ ${t('prAdd')}</button></div></div>
    <div class="sect"><h3>${t('jogSteps')}</h3><div class="row">
      ${settings.jogSteps.map((x, i) => `<input type="number" min="1" max="3600" data-path="jogSteps.${i}" data-num="1" value="${x}">`).join('')}</div>
      <div class="row">${check('presetAutoStart', 'presetAuto')}</div></div>
    <div class="sect"><h3>${t('qmTitle')}</h3>
      ${settings.quickMessages.map((m, i) => `<div class="row"><input type="text" class="grow" maxlength="200" data-path="quickMessages.${i}" value="${esc(m)}">
        <button class="x" data-act="delQM" data-i="${i}">✕</button></div>`).join('')}
      <div class="row"><button class="small" data-act="addQM">+ ${t('qmAdd')}</button></div></div>`;
  }

  function paneOutput() {
    const o = settings.output;
    const dopts = opt('auto', o.displayId, t('outAuto')) + displays.map(d =>
      opt(d.id, o.displayId, `${t('outMon')} ${d.index} – ${d.w}×${d.h}${d.primary ? ' (' + t('outPrimary') + ')' : ''}`)).join('');
    const outSect = WEB ? '' : `
    <div class="sect"><h3>${t('outTitle')}</h3>
      <div class="row"><label>${t('outMonitor')} <select data-path="output.displayId" data-str="1">${dopts}</select></label></div>
      <div class="row">${check('output.fullscreen', 'outFull')}</div>
      <div class="row">${check('output.autoStart', 'outAutoStart')}</div>
      <div class="row"><button data-act="toggleOutput">${o.visible ? t('outHide') : t('outShow')}</button></div>
      <div class="hint">${t('outHint')}</div></div>`;
    const hostRows = WEB ? '' : `
      <div class="row"><b>${t('netTcp')}:</b> <code>${network.tcp}</code> &nbsp; <b>${t('netUdp')}:</b> <code>${network.udp}</code></div>`;
    const hostRows2 = WEB ? '' : `
      <div class="row"><b>${t('netClients')}:</b> <span id="clients">${status.clients}</span></div>
      <div class="row"><b>${t('netIps')}:</b> ${network.ips.map(i => `<code>${i}</code>`).join(' ') || '–'}</div>
      <div class="row err" id="netErr">${status.error ? t('netErr') + ': ' + esc(status.error) : ''}</div>`;
    return `${outSect}
    <div class="sect"><h3>${t('netTitle')}</h3>${hostRows}
      <div class="row">${check('udp.enabled', 'netUdpOn')}</div>
      <div class="row"><label>${t('netAddr')} <input type="text" data-path="udp.address" data-str="1" value="${esc(settings.udp.address)}" style="width:150px"></label>
        <label>${t('netTimerId')} <select data-path="timerId" data-num="1">${[...Array(16).keys()].map(n => opt(n, settings.timerId, n.toString(16).toUpperCase())).join('')}</select></label></div>
      ${hostRows2}</div>${WEB ? '' : paneOsc()}`;
  }

  function paneOsc() {
    const o = settings.osc || { enabled: false, port: 8000 };
    const st = status.osc === 'ok' ? `<span class="okTxt">${t('oscOk')} (UDP ${status.oscPort})</span>` : status.osc === 'error' ? `<span class="err">${esc(status.oscError || '')}</span>` : t('oscOff');
    const rows = [['/start', ''], ['/pause', ''], ['/reset', ''], ['/set', '90 | "1:30"'], ['/jog', '-10'], ['/preset', '1'], ['/display', 'timer | clock | analog | black | test'],
      ['/message', '"Text" [1 = ' + t('oscUrgent') + ']'], ['/message/urgent', '"Text"'], ['/clearmessage', ''], ['/timewarp', '100'], ['/target', '14 30 [0] | "14:30:00"'], ['/mode', 'countdown | stopwatch'], ['/overlay', '']];
    return `<div class="sect"><h3>${t('oscTitle')}</h3>
      <div class="row">${check('osc.enabled', 'oscOn')}</div>
      <div class="row"><label>${t('oscPort')} <input type="number" min="1" max="65535" data-path="osc.port" data-num="1" value="${o.port}" style="width:90px"></label> <span id="oscSt">${st}</span></div>
      <details class="oschelp"><summary>${t('oscHelp')}</summary><table>${rows.map(r => `<tr><td><code>${r[0]}</code></td><td>${esc(r[1])}</td></tr>`).join('')}</table><div class="hint">${t('oscHelpNote')}</div></details></div>`;
  }

  function paneLook() {
    const th = curTheme();
    return `<div class="sect"><h3>${t('lookTitle')}</h3>
      <div class="row"><label>${t('lookLang')} <select id="lang"><option value="de" ${curLang() === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${curLang() === 'en' ? 'selected' : ''}>English</option></select></label></div>
      <div class="row"><label>${t('lookTheme')} <select id="theme">${[['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']].map(([v, k]) => opt(v, th, t(k))).join('')}</select></label></div>
      <div class="hint">${t('lookHint')}</div></div>
    <div class="sect"><h3>${t('verTitle')}</h3>
      <div class="row"><span>WVT Countdown v${esc(init.version || '')}</span> <button data-act="changelog">${t('verBtn')}</button>${WEB || !api.checkUpdate ? '' : ` <button data-act="checkUpdate" id="updBtn"${updState && updState.busy ? ' disabled' : ''}>${t('updCheck')}</button>`}</div>
      ${WEB || !api.checkUpdate ? '' : `${updState ? `<div class="row" id="updResult">${updHtml()}</div>` : ''}<div class="hint">${t('updHint')}</div>`}</div>
    <div class="sect"><h3>${t('legalTitle')}</h3>
      <div class="row"><button data-act="legalNotes">${t('legalNotes')}</button> <button data-act="legalPrivacy">${t('legalPrivacy')}</button> <button data-act="legalThird">${t('legalThird')}</button>${WEB || !api.openChromiumLicenses ? '' : ` <button data-act="legalChromium">${t('legalChromium')}</button>`}</div>
      <div class="hint">${t('legalHint')}</div></div>
    <div class="sect"><h3>${t('arrTitle')}</h3>
      <div class="row"><button data-act="arrange">${t('arrBtn')}</button> <button data-act="arrReset">${t('arrResetBtn')}</button></div>
      <div class="hint">${t('arrHint')}${WEB ? ' ' + t('arrWeb') : ''}</div></div>${WEB ? '' : `
    <div class="sect"><h3>${t('cfgTitle')}</h3>
      <div class="row"><button data-act="cfgExport">${t('cfgSave')}</button> <button data-act="cfgImport">${t('cfgLoad')}</button></div>
      <div class="hint">${t('cfgHint')}</div></div>
    <div class="sect"><h3>${t('rstTitle')}</h3>
      <div class="row"><button class="warnbtn" data-act="resetAll">${t('rstBtn')}</button></div>
      <div class="hint">${t('rstHint')}</div></div>`}`;
  }

  function paneWeb() {
    const w = settings.web, st = status.web || 'off';
    const ips = network.ips.length ? network.ips : ['localhost'];
    const stTxt = st === 'ok' ? t('webStatusOk') : st === 'error' ? `${t('webStatusErr')}: ${esc(status.webError || '')}` : t('webStatusOff');
    const urls = w.enabled ? `<div class="lbl">${t('webAddr')}</div>` + ips.map(ip => ['control', 'display'].filter(k => w[k]).map(k => {
      const u = `http://${ip}:${w.port}/${k}`;
      return `<div class="urlrow"><code>${u}</code><button class="small" data-act="copyUrl" data-id="${u}">${t('webCopy')}</button><button class="small" data-act="qr" data-id="${u}">${t('webQr')}</button></div>`;
    }).join('')).join('') : '';
    const groups = [['startStop', 'allowStartStop'], ['time', 'allowTime'], ['timewarp', 'allowTimewarp'], ['message', 'allowMessage'], ['display', 'allowDisplay'], ['mode', 'allowMode']];
    return `
    <div class="sect"><h3>${t('webTitle')}</h3>
      <div class="row">${check('web.enabled', 'webOn')}</div>
      <div class="row"><label>${t('webPort')} <input type="number" min="1024" max="65535" data-path="web.port" data-num="1" value="${w.port}" style="width:90px"></label>
        <label>${t('webPin')} <input type="text" data-path="web.pin" data-str="1" value="${esc(w.pin)}" autocomplete="off" style="width:130px"></label></div>
      <div class="hint">${t('webPinHint')}</div>
      <div class="row ${st === 'error' ? 'err' : ''}"><b>${stTxt}</b></div>
      ${st === 'ok' ? `<div class="row" id="webConn"></div>` : ''}${urls}
      <div class="hint">${t('webWarn')}</div></div>
    <div class="sect"><h3>/display</h3><div class="row">${check('web.display', 'webDisplay')}</div></div>
    <div class="sect"><h3>/control</h3><div class="row">${check('web.control', 'webControl')}</div>
      <div class="lbl">${t('webAllow')}</div>
      ${groups.map(([k, l]) => `<div class="row">${check('web.allow.' + k, l)}</div>`).join('')}
      <div class="row"><label><input type="checkbox" data-path="web.settings" ${w.settings && w.pin ? 'checked' : ''} ${w.pin ? '' : 'disabled'}> ${t('webSettings')}</label></div>
      <div class="hint">${t('webSettingsHint')}</div></div>`;
  }

  function fillFontList() {
    const box = $('#fontBox'); if (!box || !window.__fonts) return;
    const q = ($('#fontIn').value || '').toLowerCase(), cur = settings.fontFamily || '';
    const list = window.__fonts.filter(f => !q || f.toLowerCase().includes(q) || f === cur).slice(0, 400);
    box.hidden = false;
    box.innerHTML = list.length ? list.map(f => `<div class="fi${f === cur ? ' sel' : ''}" data-font="${esc(f)}" style="font-family: ${esc(Common.fontStack(f))}">${esc(f)}<span>12:34:56</span></div>`).join('') : `<div class="fempty">${t('fontNone')}</div>`;
  }
  function renderPane() {
    $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('#pane').innerHTML = { colors: paneColors, display: paneDisplay, sounds: paneSounds, presets: panePresets, output: paneOutput, web: paneWeb, look: paneLook }[tab]();
    if (tab === 'web') renderNet();
    if (tab === 'display') fillFontList();
  }
  $('#pane').addEventListener('input', e => { if (e.target.id === 'fontIn') fillFontList(); });
  $('#pane').addEventListener('click', e => {
    const it = e.target.closest('.fi'); if (!it) return;
    const f = it.dataset.font; settings.fontFamily = f; save('fontFamily');
    $('#fontIn').value = f; const fp = $('#fontPrev'); if (fp) fp.style.fontFamily = Common.fontStack(f);
    $$('#fontBox .fi').forEach(x => x.classList.toggle('sel', x === it));
  });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; renderPane(); } });

  // Änderungen in den Einstellungen (live gespeichert)
  $('#pane').addEventListener('change', e => {
    const el = e.target, p = el.dataset.path; if (!p) return;
    let v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.dataset.time) {
      v = Common.parseTime(el.value);
      const allowNeg = p.startsWith('sounds.'), isDur = p.startsWith('presets.');
      if (v === null || (!allowNeg && v < 0) || (isDur && v <= 0)) { flash(el); el.value = Common.secsToText(get(p)); return; }
      el.value = Common.secsToText(v);
    } else if (el.dataset.num) {
      v = Number(el.value);
      if (el.type === 'number' && el.min !== '' && el.max !== '') { v = Math.min(+el.max, Math.max(+el.min, v || +el.min)); el.value = v; }
    }
    else v = el.value;
    set(p, v); save(p.split('.')[0]); renderControls(); updateLive();
    if (p === 'fontFamily') { const fp = $('#fontPrev'); if (fp) fp.style.fontFamily = Common.fontStack(settings.fontFamily); fillFontList(); }
    if (/\.unit$/.test(p)) { const o = get(p.replace(/\.unit$/, '')); if (v === 'pct' && o.pct == null) o.pct = 20; save(p.split('.')[0]); renderPane(); }
    if (p.endsWith('.type') || p.endsWith('.pos') || p === 'test.text.enabled') renderPane();
    if (p === 'web.enabled' || p === 'web.display' || p === 'web.control' || p === 'web.port') renderPane();
    if (p === 'web.pin') { if (!v) { settings.web.settings = false; save('web'); } renderPane(); }
  });

  const acts = {
    addRule() { settings.colors.rules.push({ at: 30, fg: '#ff3b30', bg: '#000000', blink: true }); save('colors'); },
    delRule(i) { settings.colors.rules.splice(i, 1); save('colors'); },
    addSound() { settings.sounds.push({ id: 't' + Date.now().toString(36), enabled: true, at: 60, type: 'sound', sound: 'builtin:beep', repeat: 1 }); save('sounds'); },
    delSound(i) { settings.sounds.splice(i, 1); save('sounds'); },
    addPreset() { settings.presets.push({ label: '', sec: 300 }); save('presets'); renderControls(); },
    delPreset(i) { settings.presets.splice(i, 1); save('presets'); renderControls(); },
    addQM() { settings.quickMessages.push(''); save('quickMessages'); },
    delQM(i) { settings.quickMessages.splice(i, 1); save('quickMessages'); renderControls(); },
    async testSound(i) {
      const s = settings.sounds[i];
      stopAllSounds();
      if ((s.type || 'sound') === 'sound') playSound(s.sound, s.repeat || 1, settings.soundVolume);
      else { const r = await api.cmd('testAction', s); toast(r.ok ? t('actSent') : `${t('actFail')}: ${r.error}`, !r.ok); }
    },
    testFile(_i, id) { stopAllSounds(); playSound('custom:' + id, 1, settings.soundVolume); },
    async addFile() { settings.customSounds = await api.addSound(); renderPane(); },
    async delFile(_i, id) { stopAllSounds(); const r = await api.removeSound(id); settings.customSounds = r.customSounds; settings.sounds = r.sounds; post('settings', settings); renderPane(); },
    async toggleOutput() {
      const o = settings.output;
      if (!o.visible && o.fullscreen && displays.length === 1) {
        showModal(t('warnTitle'),
          `<p>${t('warnText')}</p><p><b>${t('warnHow')}</b></p><ul><li>${t('warnHow1')}</li><li>${t('warnHow2')}</li><li>${t('warnHow3')}</li><li>${t('warnHow4')}</li></ul>`,
          [{ label: t('cancel') },
           { label: t('warnWindow'), onClick: () => api.cmd('toggleOutput', { fullscreen: false }) },
           { label: t('warnFull'), cls: 'primary', onClick: () => api.cmd('toggleOutput', { fullscreen: true }) }]);
        return;
      }
      await api.cmd('toggleOutput');
    },
    qr(_i, url) {
      let svg = '';
      try { svg = QR.toSvg(url, 300); } catch (e) { toast(String(e.message || e), true); return; }
      showModal(t('webQr'), `<div class="qrbox">${svg}</div><p class="qrurl"><code>${esc(url)}</code></p><div class="hint">${t('webQrHint')}${settings.web.pin ? ' ' + t('webQrPin') : ''}</div>`, [{ label: t('close'), cls: 'primary' }]);
    },
    addLogo() { return api.cmd('addLogo'); },
    resetLogo() { return api.cmd('resetLogo'); },
    arrange() { setArranging(true); },
    fontDefault() { settings.fontFamily = ''; save('fontFamily'); },
    async fontLoad() {
      if (!window.queryLocalFonts) { toast(t('fontNoApi'), true); return; }
      try {
        const list = await window.queryLocalFonts();
        window.__fonts = [...new Set(list.map(f => f.family))].sort((a, b) => a.localeCompare(b));
        toast(`${window.__fonts.length} ${t('fontLoaded')}`);
      } catch (e) { toast(t('fontNoApi'), true); }
    },
    resetAll() {
      showModal(t('rstTitle'), `<p>${t('rstWarn')}</p>`, [
        { label: t('rstBackup'), cls: 'primary', onClick: async () => {
          const r = await api.cmd('exportConfig', { withPin: true });
          if (r && r.ok) { await api.cmd('resetAll'); toast(t('rstDone')); } else if (r && !r.canceled) toast(`${t('cfgErr')}: ${r.error || ''}`, true);
        } },
        { label: t('rstNoBackup'), onClick: async () => { await api.cmd('resetAll'); toast(t('rstDone')); } },
        { label: t('cancel') }]);
    },
    arrReset() { setLayout(clone(DEF_LAYOUT)); },
    legalNotes() { const L = init.legal || {}; legalModal(t('legalNotes'), (L.notes || '') + '\n\n' + (L.license || '')); },
    legalPrivacy() { legalModal(t('legalPrivacy'), (init.legal || {}).privacy); },
    async legalChromium() { const ok = api.openChromiumLicenses && await api.openChromiumLicenses(); if (!ok) legalModal(t('legalChromium'), t('legalChromiumMissing')); },
    legalThird() { legalModal(t('legalThird'), (init.legal || {}).thirdParty); },
    async checkUpdate() {
      if (updState && updState.busy) return;
      updState = { busy: true }; renderPane();
      let r = { status: 'error' };
      try { r = await api.checkUpdate(); } catch (e) { /* bleibt Fehler */ }
      updState = r || { status: 'error' };
    },
    openReleases() { if (api.openReleases) api.openReleases(); },
    changelog() { showModal(t('changelog'), `<pre>${esc(init.changelog || '')}</pre>`, [{ label: t('close'), cls: 'primary' }]); },
    cfgExport() {
      showModal(t('cfgSave'), `<p>${t('cfgSaveInfo')}</p><label><input type="checkbox" id="expPin"> ${t('cfgWithPin')}</label>`, [
        { label: t('cfgSave'), cls: 'primary', onClick: async () => {
          const r = await api.cmd('exportConfig', { withPin: !!($('#expPin') && $('#expPin').checked) });
          if (r && r.ok) toast(`${t('cfgSaved')} (${(r.size / 1048576).toFixed(1)} MB)`); else if (r && !r.canceled) toast(`${t('cfgErr')}: ${r.error || ''}`, true);
        } },
        { label: t('cancel') }]);
    },
    cfgImport() {
      showModal(t('cfgLoad'), `<p>${t('cfgLoadWarn')}</p>`, [
        { label: t('cfgLoad'), cls: 'primary', onClick: async () => {
          const r = await api.cmd('importConfig');
          if (r && r.ok) { toast(t('cfgLoaded')); } else if (r && !r.canceled) toast(`${t('cfgErr')}: ${t('cfgE_' + r.error) !== 'cfgE_' + r.error ? t('cfgE_' + r.error) : (r.error || '')}`, true);
        } },
        { label: t('cancel') }]);
    },
    async copyUrl(_i, url) {
      try { await navigator.clipboard.writeText(url); } catch (e) {
        const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (x) {} ta.remove();
      }
      toast(t('webCopied'));
    },
  };
  $('#pane').addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    await acts[b.dataset.act](+b.dataset.i, b.dataset.id);
    renderPane();
  });

  // ---------- Netzwerk-Status ----------
  function renderNet() {
    const wc = status.webClients || { control: 0, display: 0 };
    const webTxt = status.web === 'ok' ? ` · Web: ${t('webCtl')} ${wc.control} · ${t('webDisp')} ${wc.display}` : '';
    $('#netStat').innerHTML = `TCP ${network.tcp}<i class="${status.tcp}"></i> UDP ${network.udp}<i class="${status.udp}"></i> · ${status.clients} Client${status.clients === 1 ? '' : 's'}${webTxt}`;
    const wr = $('#webConn'); if (wr) wr.textContent = `${t('webConn')}: ${t('webCtl')} ${wc.control} · ${t('webDisp')} ${wc.display}`;
    const c = $('#clients'); if (c) c.textContent = status.clients;
    const er = $('#netErr'); if (er) er.textContent = status.error ? t('netErr') + ': ' + status.error : '';
  }

  // ---------- Sounds (jederzeit stoppbar) ----------
  let AC = null, playGen = 0, busy = 0;
  const waiters = new Set(), activeAudios = new Set(), activeMasters = new Set();
  const sleep = ms => new Promise(res => { const done = () => { clearTimeout(h); waiters.delete(done); res(); }; const h = setTimeout(done, ms); waiters.add(done); });
  function setBusy(d) { busy = Math.max(0, busy + d); $('#btnStopSound').hidden = busy === 0; }
  function stopAllSounds() {
    playGen++;
    waiters.forEach(f => f());
    activeAudios.forEach(a => { try { a.pause(); a.dispatchEvent(new Event('ended')); } catch (e) {} });
    activeAudios.clear();
    activeMasters.forEach(m => { try { m.disconnect(); } catch (e) {} });
    activeMasters.clear();
  }
  function synth(name, vol) {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const master = AC.createGain(); master.gain.value = vol; master.connect(AC.destination); activeMasters.add(master);
    const now = AC.currentTime;
    const tone = (f, st, dur, type = 'sine', v = 1) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, now + st); g.gain.exponentialRampToValueAtTime(v, now + st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + st + dur);
      o.start(now + st); o.stop(now + st + dur + 0.05);
    };
    switch (name) {
      case 'gong': [[1, 1], [2.76, .5], [5.4, .3], [8.93, .15]].forEach(([m, v]) => tone(196 * m, 0, 3.6, 'sine', v * .6)); return 3.7;
      case 'beep': [0, .45, .9].forEach(x => tone(1000, x, .28, 'square', .35)); return 1.3;
      case 'buzzer': tone(120, 0, 1.2, 'sawtooth', .5); tone(123, 0, 1.2, 'square', .25); return 1.3;
      case 'chime': tone(660, 0, 1.3, 'sine', .8); tone(523, .55, 1.6, 'sine', .8); return 2.2;
      case 'alarm': for (let i = 0; i < 8; i++) tone(i % 2 ? 660 : 880, i * .2, .19, 'square', .3); return 1.7;
    }
    return 0;
  }
  async function playOnce(id, vol) {
    if (id.startsWith('custom:')) {
      const c = settings.customSounds.find(x => x.id === id.slice(7)); if (!c) return;
      const a = new Audio(c.url); a.volume = vol; activeAudios.add(a);
      await new Promise(res => { a.onended = res; a.onerror = res; a.play().catch(res); });
      activeAudios.delete(a);
    } else await sleep(synth(id.replace('builtin:', ''), vol) * 1000);
  }
  async function playSound(id, repeat, vol) {
    const gen = playGen; setBusy(1);
    try { for (let i = 0; i < (repeat || 1) && gen === playGen; i++) await playOnce(id, vol); }
    finally { setBusy(-1); }
  }

  // ---------- Events vom Hauptprozess ----------
  api.onState(s => { S = s; updateLive(); post('state', s); });
  const drawerBusy = () => document.body.classList.contains('settings-open') && $('#pane').contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);

  // IP-Adressen des Rechners regelmäßig neu lesen (WLAN-Wechsel, VPN, Kabel) und die Anzeige in den Einstellungen aktualisieren
  if (!WEB) setInterval(async () => {
    try {
      const ips = await api.cmd('ips');
      if (!Array.isArray(ips) || ips.join() === network.ips.join()) return;
      network.ips = ips;
      if (document.body.classList.contains('settings-open') && (tab === 'output' || tab === 'web') && !drawerBusy()) renderPane();
    } catch (e) {}
  }, 5000);
  api.onSettings(s => {
    settings = s; post('settings', s);
    applyI18n(); renderControls(); updateLive(); applyLayout();
    if (document.body.classList.contains('settings-open') && !drawerBusy()) renderPane();
  });
  api.onSound(m => playSound(m.sound, m.repeat, m.volume));
  api.onStatus(s => { status = s; renderNet(); if ((tab === 'web' || tab === 'output') && document.body.classList.contains('settings-open') && !drawerBusy()) renderPane(); });
  api.onToast(m => { if (typeof m === 'string') toast(m, true); else toast(t(m.key)); });
  api.onDisplays(d => { displays = d; if (tab === 'output') renderPane(); });

  $('#ver').textContent = init.version || '';
  // Versionsnummer in der Fußzeile: 5× schnell klicken = Überraschung (Änderungsprotokoll liegt unter Einstellungen > Allgemein)
  let verClicks = 0, verTimer = null;
  $('#verLink').onclick = () => {
    verClicks++; clearTimeout(verTimer);
    if (verClicks >= 5) { verClicks = 0; eggGame(); return; }
    verTimer = setTimeout(() => { verClicks = 0; }, 1500);
  };
  applyI18n(); renderControls(); renderPane(); updateLive(); renderNet(); applyPerm(); applyLayout(); post('settings', settings); post('state', S);
})();
