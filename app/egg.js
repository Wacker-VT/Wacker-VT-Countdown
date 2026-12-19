/* WVT Countdown – Easter Egg „Zeitjagd“: kleines Retro-Jump-'n'-Run.
   Ein Roadie rennt über die Bühne, die Zeit läuft ab, Stoppuhren bringen Sekunden zurück.
   Wird nur in der Steuer-Oberfläche geöffnet (Versionszeile 5× klicken), nie im Ausgabebild. */
(function () {
  'use strict';
  const T = 16, W = 320, H = 180, ROWS = 12, GROUND = 10, S = 4; // S = Auflösungsfaktor, damit Schrift scharf bleibt
  const TXT = {
    de: { intro: '← → laufen, Leertaste / ↑ springen. Fang die Stoppuhren, bevor die Zeit abläuft! Auf Rückkopplungs-Boxen springen, nicht reinlaufen.',
      start: 'Start', again: 'Nochmal', best: 'Bestwert', go: 'LEERTASTE ZUM START', tap: 'START TIPPEN', over: 'ZEIT ÜBERSCHRITTEN', wrap: 'BITTE ABSCHLIESSEN', jump: 'Springen',
      result: (m, w) => `Geschafft: ${m} m Bühne, ${w} Stoppuhren gefangen.`,
      ratings: ['Das Publikum geht schon.', 'Kurz und knackig.', 'Solides Zeitmanagement.', 'Die Moderation ist beeindruckt.', 'Das reicht für eine Keynote!'] },
    en: { intro: '← → run, Space / ↑ jump. Catch the stopwatches before time runs out! Stomp the feedback speakers, don\'t run into them.',
      start: 'Start', again: 'Play again', best: 'Best', go: 'PRESS SPACE TO START', tap: 'TAP START', over: 'TIME IS UP', wrap: 'PLEASE WRAP UP', jump: 'Jump',
      result: (m, w) => `You made it ${m} m across the stage and caught ${w} stopwatches.`,
      ratings: ['The audience is already leaving.', 'Short but sweet.', 'Solid timekeeping.', 'The moderator is impressed.', 'Keynote material!'] }
  };
  // Pixel-Sprites (Roadie mit oranger Kappe, Rückkopplungs-Box)
  const PAL = { O: '#e78f0a', o: '#c77b09', S: '#f1c08f', E: '#1a1a1a', H: '#5b6470', K: '#222831', B: '#2f5277', D: '#111', R: '#c0392b', r: '#8e2a20', '#': '#2b2b2b', w: '#fff', k: '#000', g: '#777', G: '#b5b5b5', L: '#1c1c1c' };
  const TOP = ['....OOOOO...', '...OOOOOOO..', '...OOOOOOOOO', '...SSSSSS...', '..HSSSSESS..', '..HSSSSSSS..', '...SSSSS....', '..KKKKKKK...', '.KKKKOKKKK..', '.SKKKKKKKS..', '.SKKKKKKKS..'];
  const LEGS = {
    stand: ['...BBBBB....', '...BB.BB....', '...BB.BB....', '..DDD.DDD...', '............'],
    run1: ['...BBBBB....', '..BB...BB...', '.BB.....BB..', 'DD.......DD.', '............'],
    run2: ['...BBBBB....', '....BBB.....', '....BBB.....', '....DDDD....', '............'],
    jump: ['...BBBBB....', '..BB..BB....', '.DD...BB....', '......DDD...', '............']
  };
  const BOX = ['.RRRRRRRRRR.', '.R########R.', '.R#ww##ww#R.', '.R#wk##kw#R.', '.R###gg###R.', '.R##gGGg##R.', '.R###gg###R.', '.RRRRRRRRRR.'];
  const BOXFEET = [['..LL....LL..', '..LL....LL..'], ['.LL......LL.', '..L......L..']];

  function mount(root, lang) {
    const L = Object.assign({}, TXT[lang === 'en' ? 'en' : 'de']);
    const touch = matchMedia('(hover: none)').matches;
    if (touch) L.intro = L.intro.replace(/^[^.]*\./, lang === 'en' ? '◀ ▶ run, Jump button to jump.' : '◀ ▶ laufen, Springen-Taste zum Springen.');
    root.innerHTML = `<style>
      #eggCv{width:100%;max-width:640px;aspect-ratio:16/9;border-radius:8px;border:2px solid var(--navy,#254562);display:block;margin:0 auto;background:#14263a;touch-action:none}
      .eggPad{display:none;justify-content:space-between;gap:10px;margin:10px auto 0;max-width:640px;user-select:none;-webkit-user-select:none}
      .eggPad div{display:flex;gap:10px}
      .eggPad button{min-width:64px;min-height:56px;font-size:22px;border-radius:12px;border:2px solid var(--navy,#254562);background:var(--surface,#fff);color:var(--navy,#254562);touch-action:none}
      .eggPad button.j{min-width:110px;font-size:16px;font-weight:700;background:var(--orange,#e78f0a);border-color:var(--orange,#e78f0a);color:#fff}
      @media (hover:none){.eggPad{display:flex}}
    </style>
    <p id="eggInfo" style="margin:0 0 10px;text-align:center">${L.intro}</p>
    <canvas id="eggCv" width="${W * S}" height="${H * S}"></canvas>
    <div class="eggPad"><div><button data-k="l" aria-label="links">◀</button><button data-k="r" aria-label="rechts">▶</button></div><button class="j" data-k="j">${L.jump}</button></div>
    <p id="eggBest" style="margin:8px 0;text-align:center;font-size:12px;color:var(--muted,#888)"></p>
    <div style="text-align:center"><button class="primary" id="eggGo" style="min-width:140px">${L.start}</button></div>
    <p style="margin:12px 0 0;text-align:center;font-size:11px;color:var(--muted,#888)">Made by Stefan Wacker</p>`;
    const $ = id => root.querySelector('#' + id);
    const cv = $('eggCv'), ctx = cv.getContext('2d'), btn = $('eggGo');
    const KEY = 'wvt-egg-run-best';
    let best = 0; try { best = +localStorage.getItem(KEY) || 0; } catch (e) { /* ohne Speicher */ }
    const showBest = () => { $('eggBest').textContent = `${L.best}: ${best} m`; };
    const keys = { l: false, r: false, j: false };
    let g = null, raf = 0, last = performance.now(), mode = 'title';

    // ---------- Welt ----------
    function newGame() {
      g = { cols: [], items: [], foes: [], fx: [], nextCx: 0, lastGap: false, sinceWatch: 0, camX: 0,
        p: { x: 40, y: (GROUND - 1) * T - 15, w: 10, h: 15, vx: 0, vy: 0, on: false, face: 1, inv: 0, anim: 0, jumpHeld: false, lastSafe: 40 },
        time: 30, maxX: 40, watches: 0, t: 0 };
      cv._g = g;
      while (g.nextCx < 40) genChunk();
    }
    const emptyCol = () => new Array(ROWS).fill('.');
    function groundCol() { const c = emptyCol(); c[GROUND] = 'G'; c[GROUND + 1] = 'G'; return c; }
    function push(c) { g.cols[g.nextCx++] = c; g.sinceWatch++; }
    function watchAt(cx, row, gold) { g.items.push({ x: cx * T + 8, y: row * T + 8, gold, taken: false }); g.sinceWatch = 0; }
    function genChunk() {
      const d = Math.min(1, g.nextCx / 700), R = Math.random();
      const spacing = 20 + d * 16;
      if (g.nextCx < 18) { push(groundCol()); return; }
      if (R < .22 + d * .1 && !g.lastGap) {                       // Lücke im Bühnenboden
        const w = 2 + (Math.random() < d ? 1 : 0) + (Math.random() < d * .5 ? 1 : 0);
        for (let i = 0; i < w; i++) push(emptyCol());
        g.lastGap = true;
        if (Math.random() < .15 + d * .1) watchAt(g.nextCx - Math.ceil(w / 2), 6, Math.random() < .5);
        return;
      }
      g.lastGap = false;
      const n = 5 + Math.floor(Math.random() * 5), start = g.nextCx;
      const kind = Math.random();
      for (let i = 0; i < n; i++) push(groundCol());
      if (kind < .3) {                                            // Flightcases
        const h = Math.random() < .25 + d * .4 ? 2 : 1, at = start + 2;
        for (let k = 0; k < h; k++) g.cols[at][GROUND - 1 - k] = 'C';
        if (h === 1 && Math.random() < .5) g.cols[at + 1][GROUND - 1] = 'C';
      } else if (kind < .6 && n >= 7) {                           // Traverse als Plattform
        const row = Math.random() < .5 ? 6 : 7;
        for (let i = 1; i < n - 1; i++) g.cols[start + i][row] = 'T';
        if (g.sinceWatch > spacing * .6) watchAt(start + (n >> 1), row - 1, Math.random() < .12);
      }
      if (Math.random() < .3 + d * .45) {                         // Rückkopplungs-Box
        g.foes.push({ x: (start + n - 2) * T, y: (GROUND - 1) * T, w: 12, h: 10, vx: -(22 + d * 25), vy: 0, on: false, dead: 0, anim: 0 });
      }
      if (g.sinceWatch > spacing) watchAt(start + 1 + Math.floor(Math.random() * (n - 2)), GROUND - 2, Math.random() < .08);
    }
    const tile = (tx, ty) => { if (tx < 0) return 'C'; if (ty < 0 || ty >= ROWS) return '.'; const c = g.cols[tx]; return c ? c[ty] : '.'; };
    const solid = (tx, ty) => tile(tx, ty) !== '.';
    function move(b, dt) {
      b.x += b.vx * dt; let hitX = false;
      for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - 1) / T); ty++) {
        if (b.vx > 0 && solid(Math.floor((b.x + b.w) / T), ty)) { b.x = Math.floor((b.x + b.w) / T) * T - b.w - .01; b.vx = 0; hitX = true; }
        else if (b.vx < 0 && solid(Math.floor(b.x / T), ty)) { b.x = (Math.floor(b.x / T) + 1) * T; b.vx = 0; hitX = true; }
      }
      b.y += b.vy * dt; b.on = false;
      for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + b.w - .01) / T); tx++) {
        if (b.vy > 0 && solid(tx, Math.floor((b.y + b.h) / T))) { b.y = Math.floor((b.y + b.h) / T) * T - b.h; b.vy = 0; b.on = true; }
        else if (b.vy < 0 && solid(tx, Math.floor(b.y / T))) { b.y = (Math.floor(b.y / T) + 1) * T; b.vy = 0; }
      }
      return hitX;
    }
    function fx(x, y, txt, col) { g.fx.push({ x, y, txt, col, t: 0 }); }
    function hurt(sec) {
      const p = g.p; if (p.inv > 0) return;
      g.time -= sec; p.inv = 1.6; p.vy = -180; p.vx = -p.face * 90; fx(p.x, p.y - 4, `-${sec} s`, '#ff5a4a');
    }

    // ---------- Spiel-Logik ----------
    function update(dt) {
      const p = g.p; g.t += dt;
      while (g.nextCx < Math.floor((g.camX + W) / T) + 24) genChunk();
      const acc = p.on ? 700 : 450, max = 120;
      if (keys.l && !keys.r) { p.vx = Math.max(-max, p.vx - acc * dt); p.face = -1; }
      else if (keys.r && !keys.l) { p.vx = Math.min(max, p.vx + acc * dt); p.face = 1; }
      else { const f = (p.on ? 900 : 200) * dt; p.vx = Math.abs(p.vx) < f ? 0 : p.vx - Math.sign(p.vx) * f; }
      if (keys.j && p.on && !p.jumpHeld) { p.vy = -335; p.jumpHeld = true; }
      if (!keys.j) p.jumpHeld = false;
      p.vy += (p.vy < 0 && keys.j ? 620 : 1250) * dt; p.vy = Math.min(p.vy, 420);
      move(p, dt);
      if (p.x < g.camX) { p.x = g.camX; p.vx = Math.max(0, p.vx); }
      g.camX = Math.max(g.camX, p.x - 130);
      if (p.on) p.lastSafe = p.x;
      g.maxX = Math.max(g.maxX, p.x);
      p.anim += Math.abs(p.vx) * dt; p.inv = Math.max(0, p.inv - dt);
      if (p.y > H + 20) {                                          // in den Bühnengraben gefallen
        g.time -= 5; fx(g.camX + 60, 60, '-5 s', '#ff5a4a');
        let cx = Math.max(Math.floor(g.camX / T) + 2, Math.floor(p.lastSafe / T));
        while (!solid(cx, GROUND) || solid(cx, GROUND - 1)) cx++;
        p.x = cx * T + 3; p.y = (GROUND - 1) * T - 15; p.vx = 0; p.vy = 0; p.inv = 1.6;
        g.camX = Math.min(g.camX, p.x - 20);
      }
      for (const it of g.items) {
        if (it.taken || Math.abs(it.x - (p.x + p.w / 2)) > 11 || Math.abs(it.y - (p.y + p.h / 2)) > 13) continue;
        it.taken = true; const s = it.gold ? 8 : 4; g.time += s; g.watches++; fx(it.x, it.y - 6, `+${s} s`, it.gold ? '#f2c230' : '#e78f0a');
      }
      for (const f of g.foes) {
        if (f.x < g.camX - 40 || f.x > g.camX + W + 20) continue;
        if (f.dead) { f.dead += dt; continue; }
        f.vy = Math.min(f.vy + 1250 * dt, 420);
        const vx = f.vx; if (move(f, dt)) f.vx = -vx;
        f.anim += dt;
        if (f.y > H + 20) { f.dead = 9; continue; }
        if (p.x < f.x + f.w && p.x + p.w > f.x && p.y < f.y + f.h && p.y + p.h > f.y) {
          if (p.vy > 40 && p.y + p.h - f.y < 9) { f.dead = .01; p.vy = keys.j ? -330 : -220; fx(f.x + 6, f.y - 4, '★', '#fff'); }
          else hurt(5);
        }
      }
      g.items = g.items.filter(i => !i.taken && i.x > g.camX - 40);
      g.foes = g.foes.filter(f => f.x > g.camX - 60 && f.dead < .5);
      g.fx = g.fx.filter(f => (f.t += dt) < 1);
      g.time -= dt;
      if (g.time <= 0) { g.time = 0; finish(); }
      cv.dataset.m = Math.floor(g.maxX / T); cv.dataset.time = g.time.toFixed(1);
    }
    function finish() {
      mode = 'over'; const m = Math.floor(g.maxX / T);
      if (m > best) { best = m; try { localStorage.setItem(KEY, String(best)); } catch (e) { /* egal */ } }
      $('eggInfo').textContent = `${L.result(m, g.watches)} ${L.ratings[m < 60 ? 0 : m < 140 ? 1 : m < 260 ? 2 : m < 450 ? 3 : 4]}`;
      showBest(); btn.textContent = L.again; btn.style.visibility = '';
    }
    function start() { newGame(); mode = 'play'; btn.style.visibility = 'hidden'; btn.blur(); $('eggInfo').textContent = L.intro; keys.j = false; }

    // ---------- Zeichnen ----------
    function sprite(rows, x, y, flip) {
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][flip ? rows[r].length - 1 - c : c]; if (ch === '.') continue;
        ctx.fillStyle = PAL[ch]; ctx.fillRect(Math.round(x) + c, Math.round(y) + r, 1, 1);
      }
    }
    function drawPlayer(p, cam) {
      if (p.inv > 0 && Math.floor(p.inv * 12) % 2) return;
      const legs = !p.on ? LEGS.jump : Math.abs(p.vx) < 10 ? LEGS.stand : (Math.floor(p.anim / 10) % 2 ? LEGS.run1 : LEGS.run2);
      sprite(TOP.concat(legs), p.x - 1 - cam, p.y - 1, p.face < 0);
    }
    function drawTile(t, x, y) {
      if (t === 'G') {
        ctx.fillStyle = '#2c3138'; ctx.fillRect(x, y, T, T);
        if (tile(Math.floor((x + g.camX) / T), Math.floor(y / T) - 1) === '.' || y === GROUND * T) { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x, y, T, 3); ctx.fillStyle = '#9b7550'; ctx.fillRect(x, y, T, 1); }
        ctx.fillStyle = '#23272d'; ctx.fillRect(x + (y / T % 2 ? 0 : 8), y + 8, 1, 8);
      } else if (t === 'C') {
        ctx.fillStyle = '#1b1b1d'; ctx.fillRect(x, y, T, T); ctx.fillStyle = '#6c7178'; ctx.fillRect(x, y, T, 1); ctx.fillRect(x, y + T - 1, T, 1); ctx.fillRect(x, y, 1, T); ctx.fillRect(x + T - 1, y, 1, T);
        ctx.fillStyle = '#cfd3d8'; for (const [a, b] of [[0, 0], [13, 0], [0, 13], [13, 13]]) ctx.fillRect(x + a, y + b, 3, 3);
        ctx.fillStyle = '#e78f0a'; ctx.fillRect(x + 4, y + 6, 8, 3);
      } else if (t === 'T') {
        ctx.fillStyle = '#c2c8cf'; ctx.fillRect(x, y, T, 2); ctx.fillRect(x, y + 9, T, 2);
        ctx.fillStyle = '#8d949c'; for (let i = 0; i < T; i += 8) { for (let k = 0; k < 8; k++) ctx.fillRect(x + i + k, y + 2 + Math.floor(k * 7 / 8), 1, 1); }
      }
    }
    function drawWatch(it, cam) {
      const x = it.x - cam, y = it.y + Math.sin(g.t * 4 + it.x) * 2, col = it.gold ? '#f2c230' : '#e78f0a';
      ctx.fillStyle = col; ctx.fillRect(x - 2, y - 9, 4, 2);
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      const a = g.t * (it.gold ? 9 : 4); ctx.strokeStyle = '#254562'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5); ctx.stroke();
    }
    function pixText(s, x, y, size, col, align) { ctx.font = `bold ${size}px Consolas, "Courier New", monospace`; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillText(s, x + .75, y + .75); ctx.fillStyle = col; ctx.fillText(s, x, y); }
    function fmt(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    function draw(now) {
      const cam = Math.floor(g.camX);
      ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false;
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0d1b2a'); sky.addColorStop(1, '#1f3a57'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // Scheinwerferkegel
      ctx.globalAlpha = .08; ctx.fillStyle = '#fff4d6';
      for (let i = 0; i < 3; i++) { const sx = 60 + i * 100 - (cam * .15) % 100, sw = Math.sin(now / 1400 + i * 2) * 50; ctx.beginPath(); ctx.moveTo(sx, 14); ctx.lineTo(sx + sw - 28, H); ctx.lineTo(sx + sw + 28, H); ctx.fill(); }
      ctx.globalAlpha = 1;
      // Hintergrund-Lautsprecher (Parallax)
      for (let i = -1; i < 5; i++) { const x = i * 90 - (cam * .3) % 90; ctx.fillStyle = '#16283b'; ctx.fillRect(x + 10, 78, 26, 82); ctx.fillStyle = '#0f1d2b'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + 23, 92 + k * 19, 6, 0, Math.PI * 2); ctx.fill(); } }
      // Traverse oben
      ctx.fillStyle = '#8d949c'; ctx.fillRect(0, 10, W, 1); ctx.fillRect(0, 16, W, 1);
      for (let x = -((cam * .5) % 8); x < W; x += 8) { ctx.fillRect(Math.floor(x), 11, 1, 5); ctx.fillRect(Math.floor(x) + 4, 13, 1, 1); }
      // Kacheln
      const c0 = Math.floor(cam / T);
      for (let cx = c0; cx <= c0 + W / T + 1; cx++) for (let ty = 0; ty < ROWS; ty++) { const t = tile(cx, ty); if (t !== '.') drawTile(t, cx * T - cam, ty * T); }
      for (const it of g.items) drawWatch(it, cam);
      for (const f of g.foes) {
        const x = f.x - cam; if (x < -20 || x > W + 20) continue;
        if (f.dead) { ctx.fillStyle = '#c0392b'; ctx.fillRect(x + 1, f.y + 7, 10, 3); continue; }
        sprite(BOX.concat(BOXFEET[Math.floor(f.anim * 6) % 2]), x, f.y - 0, f.vx > 0);
        ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = 0; k < 8; k++) ctx.lineTo(x + 2 + k, f.y - 3 + (k % 2 ? -2 : 1) * Math.sin(now / 60)); ctx.stroke();
      }
      drawPlayer(g.p, cam);
      for (const f of g.fx) { ctx.globalAlpha = 1 - f.t; pixText(f.txt, f.x - cam, f.y - f.t * 20, 9, f.col); } ctx.globalAlpha = 1;
      // HUD: LED-Wand mit der ablaufenden Zeit
      const urgent = mode === 'play' && g.time <= 5;
      ctx.fillStyle = '#05080c'; ctx.fillRect(W / 2 - 34, 20, 68, 22); ctx.strokeStyle = '#3d4652'; ctx.strokeRect(W / 2 - 33.5, 20.5, 67, 21);
      if (!urgent || Math.floor(now / 200) % 2) pixText(fmt(g.time), W / 2, 31, 16, urgent || mode === 'over' ? '#ff4b3a' : '#e78f0a');
      pixText(`⏱ ${g.watches}`, 6, 30, 9, '#fff', 'left'); pixText(`${Math.floor(g.maxX / T)} m`, W - 6, 30, 9, '#fff', 'right');
      if (mode === 'title') { pixText('ZEITJAGD', W / 2, 70, 20, '#e78f0a'); if (Math.floor(now / 500) % 2) pixText(touch ? L.tap : L.go, W / 2, 95, 9, '#fff'); }
      if (mode === 'over') { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 55, W, 52); pixText(L.over, W / 2, 72, 15, '#ff4b3a'); pixText(L.wrap, W / 2, 92, 9, '#fff'); }
    }
    function frame(now) {
      if (!document.body.contains(cv)) { cleanup(); return; }
      const dt = Math.min(.033, (now - last) / 1000); last = now;
      if (mode === 'play') update(dt);
      else if (mode === 'title') { g.t += dt; g.p.anim += 40 * dt; }
      draw(now);
      raf = requestAnimationFrame(frame);
    }

    // ---------- Eingabe ----------
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j' };
    const visible = () => cv.offsetParent !== null;
    const kd = e => {
      if (!visible()) return;
      // Solange das Spiel offen ist, gehen keine Tasten an die Timer-Kurzbefehle (Escape schließt weiter)
      if (e.code !== 'Escape') e.stopImmediatePropagation();
      if (!map[e.code]) return;
      e.preventDefault();
      if (mode !== 'play') { if (map[e.code] === 'j' && !e.repeat) start(); return; }
      keys[map[e.code]] = true;
    };
    const ku = e => { if (visible() && e.code !== 'Escape') e.stopImmediatePropagation(); if (map[e.code]) keys[map[e.code]] = false; };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
    root.querySelectorAll('.eggPad button').forEach(b => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (mode !== 'play' && k === 'j') { start(); return; } keys[k] = true; });
      const up = () => { keys[k] = false; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    cv.addEventListener('pointerdown', () => { if (mode !== 'play') start(); });
    btn.onclick = start;
    function cleanup() { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); }

    newGame(); showBest(); raf = requestAnimationFrame(frame);
    return cleanup;
  }
  const api = { mount };
  if (typeof window !== 'undefined') window.WVTEgg = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
