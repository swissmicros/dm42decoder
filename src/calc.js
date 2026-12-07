// DM42EncoderDecoder — the calculator: Plus42 (plus42.wasm) with a DM42-size display. Shared by the
// encoder/decoder page and the stand-alone calculator (calc.html); elements one page lacks are skipped.
// Copyright (C) 2026 Rudi Bjørn Rasmussen. Plus42 core (C) 2004-2026 Thomas Okken.
// SPDX-License-Identifier: GPL-2.0-only
(() => {
  const $ = id => document.getElementById(id);
  const on = (id, ev, fn) => { const e = $(id); if (e) e.addEventListener(ev, fn); };
  const checked = id => !!($(id) && $(id).checked);
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  // Skins: the look of the case, keys and display. The LCD colours are drawn on the canvas, so they are set here.
  const SKINS = { classic: { bg: '#e4ebcb', ink: '#071e22' },   // the colours of Plus42's own skin
                  photo: { bg: '#d6d9cf', ink: '#14171a' },     // a photo-realistic case, grey-white reflective LCD
                  // Night LED: red LED dots on black; the case and key layout of Photo Realistic, recoloured
                  led: { bg: '#060101', ink: '#ff3b26', led: true, cls: 'skin-photo skin-led' } };
  let LCD_BG = SKINS.classic.bg, LCD_INK = SKINS.classic.ink, ledSkin = false, ledCanvas = null;
  const W = 400, H = 240;                         // the DM42 screen
  // Display sizes: rows x columns of the core's 6x8-pixel character cells, drawn at an integer scale.
  const SIZES = {
    dm42: { rows: 10, cols: 22, label: 'DM42: 400 × 240, large font (default)' },
    dm42m: { rows: 15, cols: 33, label: 'DM42: 400 × 240, medium font' },
    dm42s: { rows: 30, cols: 66, label: 'DM42: 400 × 240, small font' },
    hp42s: { rows: 2, cols: 22, label: 'HP-42S: 2 lines' },
    custom: { label: 'Custom rows × columns' },
  };
  // Keyboard, HP-42S layout. Top row: command keys as in Plus42's own skin (with shifted command and
  // the ALPHA character); other rows: HP-42S key codes. [label, shifted label, key]
  const TOP = [
    ['Σ+', 'Σ−', { cmd: 'Σ+', alpha: 'Σ' }, { cmd: 'Σ-', alpha: '' }], ['1/x', 'yˣ', { cmd: '1/X', alpha: '' }, { cmd: 'Y^X', alpha: '↑' }],
    ['√x', 'x²', { cmd: 'SQRT', alpha: '√' }, { cmd: 'X^2', alpha: '' }], ['LOG', '10ˣ', { cmd: 'LOG', alpha: '' }, { cmd: '10^X', alpha: '' }],
    ['LN', 'eˣ', { cmd: 'LN', alpha: '' }, { cmd: 'E^X', alpha: '' }], ['XEQ', 'GTO', { cmd: 'XEQ' }, { cmd: 'GTO' }],
  ];
  const ROWS = [
    [['STO', 'COMPLEX', 7], ['RCL', '%', 8], ['R↓', 'π', 9], ['SIN', 'ASIN', 10], ['COS', 'ACOS', 11], ['TAN', 'ATAN', 12]],
    [['ENTER', 'ALPHA', 13, 2], ['x≷y', 'LASTx', 14], ['+/−', 'MODES', 15], ['E', 'DISP', 16], ['←', 'CLEAR', 17]],
    [['▲', 'BST', 18], ['7', 'SOLVER', 19], ['8', '∫f(x)', 20], ['9', 'MATRIX', 21], ['÷', 'STAT', 22]],
    [['▼', 'SST', 23], ['4', 'BASE', 24], ['5', 'CONVERT', 25], ['6', 'FLAGS', 26], ['×', 'PROB', 27]],
    [['', '', 28], ['1', 'ASSIGN', 29], ['2', 'CUSTOM', 30], ['3', 'PGM.FCN', 31], ['−', 'PRINT', 32]],
    [['EXIT', 'OFF', 33], ['0', 'TOP.FCN', 34], ['.', 'SHOW', 35], ['R/S', 'PRGM', 36], ['+', 'CATALOG', 37]],
  ];
  // PC keyboard, as in Plus42's default keymap: [key, calculator keys]
  const PCKEYS = { F1: [1], F2: [2], F3: [3], F4: [4], F5: [5], F6: [6], a: [1], v: [2], q: [3], o: [4], l: [5], x: [6],
    m: [7], r: [8], d: [9], s: [10], c: [11], t: [12], Enter: [13], w: [14], n: [15], e: [16], Backspace: [17], ArrowUp: [18],
    7: [19], 8: [20], 9: [21], '/': [22], ArrowDown: [23], 4: [24], 5: [25], 6: [26], '*': [27], 1: [29], 2: [30], 3: [31],
    '-': [32], Escape: [33], 0: [34], '.': [35], ',': [35], '\\': [36], '+': [37], g: [28, 6], p: [28, 9] };

  let calc = null, starting = null, ann = {}, frame = null, sizeKey = store.get('dm42calcSize') || 'dm42';
  let zoom = 1; // the stand-alone page scales the calculator to its window; the canvas is drawn that much sharper
  const dpr = () => (devicePixelRatio || 1) * zoom;
  const lcd = $('lcd'), ctx = lcd.getContext('2d');
  let toastTimer = 0;
  const say = h => {
    const el = $('calcStatus'); if (!el) return;
    el.innerHTML = h;
    if (el.classList.contains('toast')) { el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 5000); }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- keyboard ----
  // ALPHA letters printed beside the keys (shown by skins that want them): top row by position, the rest by key code
  const LETTERS_TOP = 'ABCDEF', LETTERS = { 7: 'G', 8: 'H', 9: 'I', 10: 'J', 11: 'K', 12: 'L', 14: 'M', 15: 'N', 16: 'O',
    19: 'P', 20: 'Q', 21: 'R', 22: 'S', 24: 'T', 25: 'U', 26: 'V', 27: 'W', 29: 'X', 30: 'Y', 31: 'Z', 32: '–', 34: ':', 35: '.', 36: '?' };
  const keyHtml = (label, sh, data, cls = '', letter = '', below = '') => `<div class="ck ${cls}"><span class="cs">${esc(sh)}</span><button type="button" ${data}>${esc(label)}</button>` +
    (letter ? `<span class="cl" aria-hidden="true">${esc(letter)}</span>` : '') + (below ? `<span class="cb" aria-hidden="true">${esc(below)}</span>` : '') + '</div>';
  $('calcKeys').innerHTML =
    `<div class="krow six">${TOP.map((k, i) => keyHtml(k[0], k[1], `data-top="${i}"`, '', LETTERS_TOP[i])).join('')}</div>` +
    ROWS.map((row, r) => `<div class="krow ${r <= 1 ? 'six' : 'five'}">` + row.map(([l, s, code, span]) =>
      keyHtml(code === 28 ? '' : l, s, `data-key="${code}"${code === 28 ? ' aria-label="Shift"' : ''}`, (span ? 'wide ' : '') + (code === 28 ? 'shift' : '') + (r >= 2 && /^[0-9.]$|^[÷×−+]$/.test(l) ? ' num' : ''),
        LETTERS[code] || '', code === 33 ? 'ON' : '')).join('') + '</div>').join('');
  // ---- skin ----
  function setSkin(name) {
    if (!SKINS[name]) name = 'photo';
    for (const k of Object.keys(SKINS)) $('calcBody').classList.remove('skin-' + k);
    $('calcBody').classList.add(...(SKINS[name].cls || 'skin-' + name).split(' '));
    ({ bg: LCD_BG, ink: LCD_INK } = SKINS[name]); ledSkin = !!SKINS[name].led;
    if ($('calcSkin')) $('calcSkin').value = name;
    store.set('dm42calcSkin', name);
    document.querySelectorAll('[data-skin]').forEach(e => e.setAttribute('aria-checked', e.dataset.skin === name));
    if (typeof paint === 'function') paint();
    dispatchEvent(new CustomEvent('dm42skin', { detail: name }));
  }
  on('calcSkin', 'change', () => setSkin($('calcSkin').value));
  const keyOf = el => {
    if (el.dataset.soft) return +el.dataset.soft;
    if (el.dataset.key) return +el.dataset.key;
    const t = TOP[+el.dataset.top]; return ann.shf ? t[3] : t[2];
  };
  let held = null;
  const press = async key => { await start(); if (!calc) return; calc.keydown(key); };
  const release = () => { if (calc) calc.keyup(); if (held) held.classList.remove('down'); held = null; };
  $('calcBody').addEventListener('pointerdown', ev => {
    const b = ev.target.closest('button[data-key],button[data-top],button[data-soft]');
    if (!b) return;
    ev.preventDefault(); $('calcBody').focus({ preventScroll: true });
    held = b; b.classList.add('down'); press(keyOf(b));
  });
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  // clicking a menu label on the display works like its softkey
  lcd.addEventListener('pointerdown', ev => {
    if (!calc || !calc.menu()) return;
    const r = lcd.getBoundingClientRect(), g = geom();
    const x = (ev.clientX - r.left) * g.cw / r.width - g.x, y = (ev.clientY - r.top) * g.box / r.height - g.y;
    if (y < (g.h - 8) * g.s || y > g.h * g.s) return;
    const k = Math.min(6, Math.max(1, Math.floor(x / (g.w * g.s / 6)) + 1));
    ev.preventDefault(); press(k);
  });
  $('calcBody').addEventListener('keydown', ev => {
    if (!checked('pcKeys') || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
    let seq = PCKEYS[ev.key];
    if (calc && calc.alphaMenu() && ev.key.length === 1 && ev.key >= ' ' && ev.key <= '~') seq = [1024 + ev.key.charCodeAt(0)];
    if (!seq) return;
    ev.preventDefault();
    (async () => { for (let i = 0; i < seq.length; i++) { await press(seq[i]); if (i < seq.length - 1) calc && calc.keyup(); } })();
  });
  $('calcBody').addEventListener('keyup', ev => { if (checked('pcKeys') && calc) calc.keyup(); });

  // ---- display ----
  function geom() {
    const s0 = calc ? calc.size() : { w: 131, h: 80 }, w = s0.w, h = s0.h;
    const box = H < h ? H : plus42() && sizeKey === 'hp42s' ? h * 3 : H;
    let s = Math.max(Math.min(Math.floor(W / w), Math.floor(box / h)), 0) || Math.min(W / w, box / h);
    if (s < 1 && w <= W + 8 && h <= box) s = 1;             // 401 x 240: one pixel per pixel, the canvas 1 px wider
    const cw = Math.max(W, Math.ceil(w * s));
    return { w, h, s, cw, x: Math.floor((cw - w * s) / 2), y: Math.floor((box - h * s) / 2), box };
  }
  function paint() {
    const g = geom(), d = dpr();
    if (lcd.height !== Math.round(g.box * d) || lcd.width !== Math.round(g.cw * d)) { lcd.width = Math.round(g.cw * d); lcd.height = Math.round(g.box * d); lcd.style.height = g.box + 'px'; lcd.style.width = g.cw + 'px'; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = LCD_BG; ctx.fillRect(0, 0, g.cw, g.box);
    if (!frame) return;
    const { bits, w, h } = frame;
    if (ledSkin) paintLed(g, d, bits, w, h);
    else {
      ctx.fillStyle = LCD_INK;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bits[y * w + x]) ctx.fillRect(g.x + x * g.s, g.y + y * g.s, g.s, g.s);
    }
    if ($('lcdCap')) $('lcdCap').textContent = graphics() ? `${w} × ${h} pixels · DM42 graphics, GrMod ${grmodValue}` : `${w} × ${h} pixels at ${+g.s.toFixed(2)}× · ${plus42() && sizeKey === 'hp42s' ? 'HP-42S display' : '400 × 240 DM42 screen'}`;
  }
  // Night LED: every lit pixel is a round LED dot, drawn once sharp and once blurred underneath as its glow.
  // At small pixel sizes (DM42 graphics) the dots become squares and the glow is kept low, so detail stays sharp.
  function paintLed(g, dpr, bits, w, h, cx = ctx, cv = lcd) {
    ledCanvas = ledCanvas || document.createElement('canvas');
    if (ledCanvas.width !== cv.width || ledCanvas.height !== cv.height) { ledCanvas.width = cv.width; ledCanvas.height = cv.height; }
    const o = ledCanvas.getContext('2d'), s = g.s, round = s >= 2, r = s * 0.42;
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ledCanvas.width, ledCanvas.height); o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.fillStyle = LCD_INK; o.beginPath();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bits[y * w + x]) {
      const px = g.x + x * s, py = g.y + y * s;
      if (round) { o.moveTo(px + s / 2 + r, py + s / 2); o.arc(px + s / 2, py + s / 2, r, 0, 2 * Math.PI); } else o.rect(px, py, s, s);
    }
    o.fill();
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalAlpha = round ? 0.85 : 0.5; cx.filter = `blur(${Math.round((round ? s * 1.2 : 1) * dpr)}px)`;
    cx.drawImage(ledCanvas, 0, 0);
    cx.filter = 'none'; cx.globalAlpha = 1; cx.drawImage(ledCanvas, 0, 0);
    cx.restore();
  }
  // ---- a picture of the display (status line + display) in the skin's colours, for the clipboard ----
  function displayImage(k = 2) {
    const g = geom(), A = 20, cv = document.createElement('canvas');
    cv.width = Math.round(g.cw * k); cv.height = Math.round((A + g.box) * k);
    const c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = LCD_BG; c.fillRect(0, 0, g.cw, A + g.box);
    // the status line: the annunciators that are on, as on the page
    const on = [['▲▼', ann.updn], ['⇧', ann.shf], ['PRT', ann.prt], ['RUN', ann.run], [ann.g ? 'GRAD' : 'RAD', ann.g || ann.rad]];
    c.font = '700 12px "JetBrains Mono", ui-monospace, monospace'; c.textBaseline = 'middle'; c.fillStyle = LCD_INK;
    let x = 6; for (const [t, v] of on) { if (v) c.fillText(t, x, A / 2 + 1); x += c.measureText(t).width + 12; }
    c.globalAlpha = 0.35; c.fillRect(0, A - 1, g.cw, 1); c.globalAlpha = 1;
    if (frame) {
      const { bits, w, h } = frame, sub = document.createElement('canvas');
      sub.width = Math.round(g.cw * k); sub.height = Math.round(g.box * k);
      const sc = sub.getContext('2d'); sc.setTransform(k, 0, 0, k, 0, 0); sc.fillStyle = LCD_BG; sc.fillRect(0, 0, g.cw, g.box);
      if (ledSkin) paintLed(g, k, bits, w, h, sc, sub);
      else { sc.fillStyle = LCD_INK; for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) if (bits[y * w + x2]) sc.fillRect(g.x + x2 * g.s, g.y + y * g.s, g.s, g.s); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(sub, 0, Math.round(A * k));
    }
    return new Promise(res => cv.toBlob(res, 'image/png'));
  }
  let pending = false;
  const onDisplay = (bits, w, h) => { frame = { bits, w, h }; if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; paint(); }); } };
  function showAnn(a) {
    ann = a;
    for (const [k, v] of [['updn', a.updn], ['shf', a.shf], ['prt', a.prt], ['run', a.run]]) $('an_' + k).classList.toggle('on', !!v);
    $('an_rad').textContent = a.g ? 'GRAD' : 'RAD'; $('an_rad').classList.toggle('on', !!(a.g || a.rad));
    $('calcBody').classList.toggle('shifted', !!a.shf);
  }
  let audio = null;
  function beep(tone) {
    try {
      audio = audio || new AudioContext();
      const f = [165, 220, 247, 277, 294, 330, 370, 415, 440, 554, 1865][tone] || 440, o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; o.type = 'square'; g.gain.value = 0.05; o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + (tone === 10 ? 0.125 : 0.25));
    } catch {}
  }

  // ---- display size ----
  // DM42 mode (Plus42 mode off): the screen works like a DM42's. The DM42 firmware switches to 400 x 240
  // pixels while the variable GrMod is 3 (200 x 120 for 2) and back to the normal display for 0 (1 counts as 0,
  // as in the DM42 manual);
  // the shell creates GrMod and reports every change. Plus42 mode: plain Plus42, any display size.
  const plus42 = () => checked('p42');
  const GRMOD = { 2: { rows: 15, cols: 33 }, 3: { rows: 30, cols: 67 } };
  let grmodValue = 0;
  const graphics = () => !plus42() && GRMOD[grmodValue];
  function wantedSize() {
    if (graphics()) return GRMOD[grmodValue];
    if (!plus42() || !SIZES[sizeKey]) return SIZES.dm42;
    if (sizeKey !== 'custom') return SIZES[sizeKey];
    const r = Math.min(Math.max(+($('dsRows') || {}).value || 10, 2), 60), c = Math.min(Math.max(+($('dsCols') || {}).value || 22, 22), 133);
    return { rows: r, cols: c };
  }
  function syncSizeUi() {
    if (!$('dsSize')) return;
    const on = plus42();
    if ($('dsCustom')) $('dsCustom').hidden = !on || sizeKey !== 'custom';
    if ($('dsSizeRow')) $('dsSizeRow').hidden = !on;
    if ($('calcNormal')) $('calcNormal').hidden = on;
    $('dsSize').disabled = !on; $('dsRows').disabled = $('dsCols').disabled = !on || sizeKey !== 'custom';
    $('dsSize').value = on ? sizeKey : 'dm42';
    $('dsNote').textContent = on ? 'Plus42 mode: plain Plus42. Any size can be chosen, and programs can change it with SETDS.'
      : graphics() ? `DM42 mode: GrMod is ${grmodValue}, so the screen is ${grmodValue === 2 ? '200 × 120' : '400 × 240'} pixels until a program stores 0 in GrMod.`
      : 'DM42 mode: the screen works like a DM42\'s, switching to 400 × 240-pixel graphics while a program sets GrMod to 3 (200 × 120 for 2). Turn on Plus42 mode' + ($('p42') && $('p42').dataset.where ? ' ' + $('p42').dataset.where : '') + ' for plain Plus42 and other sizes.';
  }
  function applySize() {
    syncSizeUi();
    if (!calc) return;
    const s = wantedSize(), cur = calc.size();
    if (cur.rows !== s.rows || cur.cols !== s.cols) calc.resize(s.rows, s.cols);
    paint();
  }
  setSkin(store.get('dm42calcSkin') || 'photo');
  if ($('dsSize')) {
    $('dsSize').innerHTML = Object.entries(SIZES).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    $('dsRows').value = store.get('dm42calcRows') || 10; $('dsCols').value = store.get('dm42calcCols') || 22;
  }
  on('dsSize', 'change', () => { sizeKey = $('dsSize').value; store.set('dm42calcSize', sizeKey); applySize(); });
  for (const id of ['dsRows', 'dsCols']) on(id, 'change', () => { store.set('dm42calcRows', $('dsRows').value); store.set('dm42calcCols', $('dsCols').value); applySize(); });
  // DM42 mode on/off in the shell (it creates GrMod if needed), then the size
  function applyMode() {
    if (calc) grmodValue = Math.max(calc.dm42Mode(!plus42()), 0);
    applySize();
  }
  const onGrMod = v => { grmodValue = Math.max(v, 0); applySize(); };
  on('p42', 'change', applyMode);
  function onSizeRequest(rows, cols) { // SETDS from a program or the keyboard: only in Plus42 mode
    if (!plus42()) { applySize(); return; }
    sizeKey = 'custom'; if ($('dsRows')) { $('dsRows').value = rows; $('dsCols').value = cols; } store.set('dm42calcRows', rows); store.set('dm42calcCols', cols); store.set('dm42calcSize', sizeKey); applySize();
  }

  // ---- start (downloads plus42.wasm the first time) ----
  const b64 = { enc: u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); },
    dec: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) };
  let wasmModule = null; // compiled once; a calculator taken back from another window starts from it at once
  async function fetchWasm() {
    if (wasmModule) return wasmModule;
    const res = await fetch('plus42.wasm');
    if (!res.ok) throw new Error('plus42.wasm: HTTP ' + res.status);
    const total = +res.headers.get('Content-Length') || 0, reader = res.body.getReader(), parts = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      parts.push(value); got += value.length;
      // Content-Length is the compressed size when the server compresses; then only the amount so far is shown
      say(`Loading the calculator… ${(got / 1048576).toFixed(1)}${total && got <= total ? ' of ' + (total / 1048576).toFixed(1) : ''} MB`);
    }
    const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    return (wasmModule = await WebAssembly.compile(all));
  }
  // ---- one calculator at a time ----
  // The encoder/decoder page and the stand-alone calculator (and any other tab) share the saved memory in this
  // browser. Only one of them runs the calculator; the others show "in use in another window". A window that
  // takes over asks the running one to save and stop first (BroadcastChannel), then starts from the saved state.
  const chan = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dm42calc') : null;
  const me = Math.random().toString(36).slice(2), WHERE = document.body.dataset.calcWhere || 'page';
  let paused = false, openedWindow = null;
  const post = m => chan && chan.postMessage({ ...m, from: me, where: WHERE });
  // ask the others; resolves with the replies that arrive within the time limit. A window that answers "hold"
  // (the DM42n saving its state before it hands over) is waited for until its ack, at most 5 s.
  const ask = (type, extra = {}, ms = 350) => new Promise(res => {
    if (!chan) return res([]);
    const id = Math.random().toString(36).slice(2), got = [], holding = new Set();
    let timer = 0;
    const done = () => { clearTimeout(timer); chan.removeEventListener('message', h); res(got); };
    const h = ev => {
      const m = ev.data; if (!m || m.to !== me || m.re !== id) return;
      if (m.type === 'hold') { holding.add(m.from); clearTimeout(timer); timer = setTimeout(done, 5000); return; }
      got.push(m);
      if (holding.delete(m.from) && !holding.size) done();
    };
    chan.addEventListener('message', h); post({ type, id, ...extra });
    timer = setTimeout(done, ms);
  });
  // a window whose DM42n is starting counts once it has claimed the calculator (it is downloading or booting)
  const active = () => (!!calc || !!dm || (!!dmStarting && dmClaimed)) && !paused;
  // the DM42n saves its state (flush) and stops; a running program or an open menu keeps the last autosave
  async function stopDM42n() {
    const d = dm; if (!d) return;
    dm = null; dmStarting = null; dmClaimed = false; window.DM42n = null;
    try { await d.flush(); } catch {}
    d.destroy();
  }
  function setPausedUi(on) {
    for (const id of ['calcBody', 'dm42nWrap']) if ($(id)) $(id).classList.toggle('paused', on);
  }
  function pause(where) {
    paused = true;
    if (calc) { calc.stop(); calc = null; }
    if (dm) stopDM42n();
    starting = null;
    setPausedUi(true); $('calcBody').classList.remove('ready');
    const o = $('calcPaused');
    if (o) o.querySelector('p').textContent = where === 'app' ? 'The calculator is open in its own window.' : where === 'page' ? 'The calculator is in use on the encoder/decoder page.' : 'The calculator is in use in another window.';
  }
  if (chan) chan.addEventListener('message', ev => {
    const m = ev.data; if (!m || m.from === me || (m.to && m.to !== me)) return;
    if (m.type === 'ping') { if (active()) post({ type: 'ack', to: m.from, re: m.id, active: true }); }
    else if (m.type === 'claim') {
      // both windows starting a DM42n: a take-over (Web42, "Use it here") wins over a plain start, else the larger id;
      // the one that gives way stops before it reads the saved state
      if (dmStarting && !dmClaimed && !paused) {
        if (!((m.take && !dmTake) || (!!m.take === dmTake && m.from > me))) return;
        dmTakenOver++; post({ type: 'hold', to: m.from, re: m.id }); paused = true;
        Promise.resolve(dmStarting).then(() => { pause(m.where); post({ type: 'ack', to: m.from, re: m.id, active: true }); });
        return;
      }
      if (active()) {
        if (calc && !calc.running()) calc.save();
        if (dm || dmStarting) { // the new window must not read the DM42n's state before it is saved
          post({ type: 'hold', to: m.from, re: m.id }); paused = true;
          // a DM42n still starting stops as soon as it has (it has nothing new to save)
          Promise.resolve(dmStarting).then(() => stopDM42n()).then(() => { pause(m.where); post({ type: 'ack', to: m.from, re: m.id, active: true }); });
          return;
        }
        pause(m.where); post({ type: 'ack', to: m.from, re: m.id, active: true });
      }
      else if (paused && $('calcPaused')) pause(m.where);
    } else if (m.type === 'import') {
      // a window still starting its DM42n takes it too: the import waits until the DM42n is ready
      if (active() || (dmStarting && !paused)) { loadProgram(Uint8Array.from(m.bytes), m.names, true, !!m.plus42); post({ type: 'ack', to: m.from, re: m.id, active: true }); }
    } else if (m.type === 'closed') {
      // the window that had the calculator was closed: the page that opened it takes it back
      if (paused && openedWindow && m.where === 'app') { openedWindow = null; resume(); }
      else if (paused && $('calcPaused')) $('calcPaused').querySelector('p').textContent = 'The calculator window was closed.';
    }
  });
  addEventListener('pagehide', () => {
    if (!active()) return;
    if (calc && !calc.running()) calc.save();
    if (dm) dm.flush().catch(() => {}); // the embed also saves by itself about half a second after each change
    post({ type: 'closed' });
  });
  function resume() { paused = false; setPausedUi(false); return start(true); }

  // take: true = take the calculator from another window; false = only start if no other window runs it
  function start(take = false) {
    // without dm42-embed/ Plus42 starts instead; after a failed DM42n start the error stays shown until Start or Load
    if (dm42nWanted()) return dm42n(take).then(d => { if (!d && dmFailed && !dmError) return start(take); });
    if (calc) return Promise.resolve();
    if (paused && !take) return Promise.resolve();
    if (!starting) starting = (async () => {
      if ($('calcStart')) $('calcStart').disabled = true;
      try {
        const wasm = await fetchWasm();
        if (chan) {
          if (!take && (await ask('ping')).some(r => r.active)) { pause(); starting = null; return; }
          await ask('claim'); paused = false; setPausedUi(false);
        }
        const s = wantedSize();
        calc = await createPlus42({
          wasm, rows: s.rows, cols: s.cols, flags: 3, forceSize: true,
          onDisplay, onAnnunciators: showAnn, onBeep: beep, onSizeRequest, onGrMod,
          onMessage: m => say(esc(m)), onPrint: t => console.log('[print]', t),
          loadState: () => { const v = store.get('dm42calcState'); return v ? b64.dec(v) : null; },
          saveState: b => { if (!paused) store.set('dm42calcState', b64.enc(b)); },
        });
        window.dm42calc = calc; // for testing from the console
        $('calcBody').classList.add('ready'); if ($('calcStart')) $('calcStart').hidden = true;
        applyMode();
        // a graphics program stopped with EXIT leaves GrMod set; the calculator starts with the normal display
        if (!plus42() && grmodValue > 0) normalDisplay(true);
        if (WHERE !== 'app') say('Calculator ready. Press <b>Load program into calculator</b>, then XEQ and pick the program from the menu.');
        else if (!store.get('dm42appTip')) { store.set('dm42appTip', 1); say('Calculator ready. Tap MENU above the display for skins, programs and more.'); }
      } catch (e) {
        starting = null; if ($('calcStart')) $('calcStart').disabled = false;
        say(`<span class="err">The calculator could not start: ${esc(e.message || e)}</span>`);
      }
    })();
    return starting;
  }
  on('calcStart', 'click', () => start());
  // DM42 mode: GrMod 0, the normal display (a running program keeps its graphics)
  function normalDisplay(quiet) {
    if (!calc || plus42()) return;
    if (calc.setGrMod(0) < 0) { if (!quiet) say('A program is running: stop it first (R/S or EXIT), then try again.'); return; }
    if (!quiet) say('Normal display: GrMod is 0.');
  }
  on('calcNormal', 'click', async () => { await start(); normalDisplay(false); });
  // "in use in another window" cover, with a button to take the calculator back
  $('calcBody').insertAdjacentHTML('beforeend', '<div class="calcPaused" id="calcPaused"><p></p><button type="button" class="pri" id="calcTake">Use it here</button></div>');
  on('calcTake', 'click', () => { openedWindow = null; resume(); });

  // ---- the DM42n: in DM42 mode the encoder/decoder page runs the real DM42n firmware (DM42PGM with Free42),
  // the DM42n simulator's embed in dm42-embed/ next to the page. Without that folder the page uses Plus42 as before.
  // Copyright (C) 2026 SwissMicros GmbH. SPDX-License-Identifier: GPL-2.0-only
  let dm = null, dmStarting = null, dmClaimed = false, dmTake = false, dmTakenOver = 0, dmError = false, dmFailed = !$('dm42n');
  // the module only (17 KB): dm42.wasm is downloaded when the DM42n is first shown or used
  const dmModule = dmFailed ? null : import(new URL('dm42-embed/dm42-embed.js', location.href).href)
    .catch(() => { dmFailed = true; showCalc(); return null; });
  const dm42nWanted = () => !dmFailed && !plus42();
  const calcName = () => dm42nWanted() ? 'DM42n' : 'Plus42';
  function dm42n(take = false) {
    if (dm) return Promise.resolve(dm);
    if (paused && !take) return Promise.resolve(null);
    if (!dmStarting) dmStarting = (async () => {
      const mod = await dmModule; if (!mod) { dmStarting = null; return null; }
      // only one window runs a calculator: the one that had it saves its state and stops before this one reads it
      if (chan) {
        dmTake = take; const t0 = dmTakenOver, givenWay = () => dmTakenOver !== t0;
        if (!take && (await ask('ping')).some(r => r.active)) { pause(); dmStarting = null; return null; }
        if (givenWay()) { dmStarting = null; return null; }
        await ask('claim', { take });
        if (givenWay()) { dmStarting = null; return null; }
        paused = false; setPausedUi(false);
      }
      dmClaimed = true;
      let h = null;
      try {
        h = await mod.mountDM42($('dm42n'), { onProgress: (got, total) =>
          say(`Loading the DM42n… ${(got / 1048576).toFixed(1)}${total && got <= total ? ' of ' + (total / 1048576).toFixed(1) : ''} MB`) });
        try { await h.ready; }
        catch (e) {
          if (String(e.message || e) !== 'the calculator stopped') throw e;
          // most likely a saved state it cannot start from: reset() deletes that state and starts afresh
          dmStarting = null; dmClaimed = false; dm = window.DM42n = h;
          say('<span class="err">The DM42n stopped while starting, perhaps because of its saved state. Press <b>Reset calculator</b> (twice) to clear its memory and start it again.</span>');
          return dm;
        }
        // another window took over while this one started: stop (nothing new to save)
        if (paused) { h.destroy(); dmStarting = null; dmClaimed = false; return null; }
        dm = window.DM42n = h; // for testing from the console
        if (WHERE !== 'app') say('DM42n ready. Press <b>Load program into calculator</b>, then XEQ and pick the program from the menu.');
        else if (!store.get('dm42nAppTip')) { store.set('dm42nAppTip', 1); say('DM42n ready. MENU in the corner has programs, the mode and more.'); }
        return dm;
      } catch (e) {
        if (h) h.destroy();
        dmStarting = null; dmClaimed = false; dmFailed = dmError = true; showCalc();
        say(`<span class="err">DM42n: ${esc(e.message || e)}. Plus42 is used instead.</span>`);
        return null;
      }
    })();
    return dmStarting;
  }
  // one calculator at a time: the DM42n in DM42 mode, Plus42 in Plus42 mode (and when the DM42n is missing)
  const intro = $('calcIntro') && $('calcIntro').innerHTML, credit = $('calcCredit') && $('calcCredit').innerHTML;
  function showCalc() {
    const d = dm42nWanted();
    if ($('dm42nWrap')) $('dm42nWrap').hidden = !d;
    $('calcBody').hidden = d;
    if ($('calcPaused')) (d ? $('dm42nWrap') : $('calcBody')).appendChild($('calcPaused'));
    // what only Plus42 has: display image, size and GrMod, skins, its PC key map, paste
    for (const id of ['calcShot', 'calcDisplay', 'calcPaste', 'calcNormal', 'dmMenu']) if ($(id)) $(id).hidden = id === 'dmMenu' ? !d : d;
    for (const id of ['pcKeys', 'dsNote']) if ($(id)) ($(id).closest('label') || $(id)).hidden = d;
    document.querySelectorAll('[data-plus42-only]').forEach(e => { e.hidden = d; });
    dispatchEvent(new CustomEvent('dm42calcshown', { detail: d ? 'dm42n' : 'plus42' }));
    if ($('calcToggle')) $('calcToggle').querySelector('span').textContent = `${$('calcSec').hidden ? 'Show' : 'Hide'} ${calcName()} Calculator`;
    if ($('calcIntro')) $('calcIntro').innerHTML = d ? 'The encoded program goes straight into the DM42n: the real DM42n firmware (DM42PGM with Free42), running in this page. No file to save and import: press <b>Load program into calculator</b>, then XEQ. Plus42 mode uses Plus42 instead.' : intro;
    if ($('calcCredit')) $('calcCredit').innerHTML = d ? 'Calculator: the <a href="https://tech.swissmicros.com/dm42/">DM42n simulator</a> (DM42PGM firmware with Free42) © SwissMicros GmbH, GNU GPL v2 (<a href="dm42-embed/README.txt">source and licence</a>). Free42 © 2004–2026 Thomas Okken.' : credit;
  }
  const calcOpen = () => WHERE === 'app' || ($('calcSec') && !$('calcSec').hidden);
  on('p42', 'change', () => { showCalc(); if (calcOpen()) start(); });
  // Plus42 mode turned on by the page itself (a decoded file with Plus42 content), or by a Plus42 program arriving
  function toPlus42() {
    if (plus42() || !$('p42')) return;
    $('p42').checked = true; applyMode(); showCalc();
  }
  async function loadDM42n(bytes, names) {
    const d = await dm42n(); if (!d) return null; // the DM42n could not start: Plus42 takes the program
    const r = await d.importRaw(bytes);
    if (r.ok) say(`Loaded ${esc(r.labels.map(l => `"${l}"`).join(', ') || names.join(', ') || 'the program')} (${bytes.length} bytes) into the DM42n. Press XEQ and pick it from the menu.`);
    else say(`<span class="err">${r.error === 'calculator busy' ? 'The calculator is busy: press EXIT on it, then try again.'
      : 'The DM42n did not take the program: ' + esc(r.error) + (r.error === 'the calculator stopped' ? '. Press <b>Reset calculator</b> (twice) to start it again.' : '.')}</span>`);
    return r.ok;
  }

  // program bytes into the calculator; when another window runs it, they are sent there
  // p42: the bytes are Plus42 content (the DM42n cannot run them: this window switches to Plus42 mode)
  async function loadProgram(bytes, names, remote = false, p42 = plus42()) {
    if (paused) {
      const r = await ask('import', { bytes: Array.from(bytes), names, plus42: p42 }, 600);
      if (r.some(x => x.active)) { say(`Sent ${esc(names.join(', '))} to the calculator in its own window.`); if (openedWindow && !openedWindow.closed) openedWindow.focus(); return true; }
      await resume(); // nobody answered: take the calculator back here
    }
    if (p42 && !plus42()) { toPlus42(); if (WHERE !== 'app') say('Plus42 program: Plus42 mode turned on.'); }
    if (dm42nWanted()) { const ok = await loadDM42n(bytes, names); if (ok !== null) return ok; }
    await start(); if (!calc) return false;
    calc.importRaw(bytes);
    say(`Loaded ${esc(names.join(', ') || 'the program')} (${bytes.length} bytes)${remote ? ' from the encoder/decoder' : ''}. Press XEQ and pick it from the menu.`);
    return true;
  }
  const progNames = progs => progs.map(p => (p.lines.find(l => /^LBL "/.test(l.text)) || { text: 'END' }).text.replace(/^LBL /, ''));

  // ---- buttons ----
  on('calcLoad', 'click', async () => {
    const e = DM42.encode($('src').value, { plus42: plus42() });
    if (!e.progs.length) { say('<span class="err">There is no program to load: type or open one first.</span>'); return; }
    if (e.errors.length) { say(`<span class="err">${e.errors.length} line${e.errors.length > 1 ? 's' : ''} could not be encoded; fix ${e.errors.length > 1 ? 'them' : 'it'} first (see the status above after Encode).</span>`); return; }
    if (await loadProgram(e.bytes, progNames(e.progs)) && !paused) $('calcBody').focus({ preventScroll: true });
  });
  on('calcReset', 'click', async () => {
    await start(); const d = dm42nWanted() && dm; if (!calc && !d) return;
    if (!$('calcReset').dataset.armed) { $('calcReset').dataset.armed = 1; $('calcReset').textContent = 'Click again to clear memory'; setTimeout(() => { delete $('calcReset').dataset.armed; $('calcReset').textContent = 'Reset calculator'; }, 3000); return; }
    delete $('calcReset').dataset.armed; $('calcReset').textContent = 'Reset calculator';
    if (d) { try { await d.reset(); say('Calculator reset: memory cleared.'); } catch (e) { say(`<span class="err">${esc(e.message || e)}</span>`); } return; }
    const s = wantedSize(); calc.reset(s.rows, s.cols); applyMode();
    say('Calculator reset: memory cleared.');
  });
  on('calcCopy', 'click', async () => {
    let x;
    if (dm42nWanted()) { if (!dm) return; try { x = (await dm.stack())[0].text; } catch (e) { say(`<span class="err">${esc(e.message || e)}</span>`); return; } }
    else { if (!calc) return; x = calc.copy(); }
    if (x === null) { say('A program is running or waiting for a key; copy X when it has finished.'); return; }
    try { await navigator.clipboard.writeText(x); say('Copied X (or the ALPHA register) to the clipboard.'); } catch { say(esc(x)); }
  });
  // Copy display image: a PNG on the clipboard; where the browser cannot do that, a PNG file is saved instead
  on('calcShot', 'click', async () => {
    if (!calc || !frame) { say('Start the calculator first.'); return; }
    const blob = displayImage(); // a promise: Safari wants the clipboard item made at once, inside the tap
    try {
      if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem !== 'function') throw new Error('no image clipboard');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      say('Copied an image of the display to the clipboard. Paste it into a post, a message or a document.');
    } catch {
      const b = await blob, a = document.createElement('a'), t = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      a.href = URL.createObjectURL(b); a.download = `display-${t}.png`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      say(`This browser cannot put an image on the clipboard, so it was saved as <b>${a.download}</b>.`);
    }
  });
  on('calcPaste', 'click', async () => {
    await start(); if (!calc) return;
    try { const t = await navigator.clipboard.readText(); calc.paste(t); say('Pasted into X.'); }
    catch { say('The browser did not allow reading the clipboard.'); }
  });
  // Web42 opened from the encoder/decoder page starts in the page's mode (calc.html?mode=plus42 or ?mode=dm42)
  if (WHERE === 'app' && $('p42')) { const q = new URLSearchParams(location.search).get('mode'); if (q) $('p42').checked = q === 'plus42'; }
  syncSizeUi(); paint(); showCalc();
  // ---- open the stand-alone calculator in its own window; it takes the calculator over when it starts ----
  on('calcDetach', 'click', ev => {
    ev.preventDefault();
    const h = Math.min(screen.availHeight - 40, 980), w = Math.round(Math.min(h * 0.56, screen.availWidth));
    const win = open(`calc.html?mode=${plus42() ? 'plus42' : 'dm42'}`, 'dm42calc', `popup,width=${w},height=${h}`);
    if (win) { openedWindow = win; win.focus(); } else location.href = `calc.html?mode=${plus42() ? 'plus42' : 'dm42'}`;
  });
  // for the stand-alone page (calc.html)
  window.DM42Calc = { start, resume, loadProgram, progNames, setSkin, say, esc, plus42, applyMode, dm42nShown: dm42nWanted,
    modeChanged: () => { applyMode(); showCalc(); if (calcOpen()) start(); },
    setZoom: z => { if (Math.abs(z - zoom) > 0.01) { zoom = z; paint(); } }, active, skins: Object.keys(SKINS) };
  // ---- show / hide: collapsed by default; plus42.wasm is only downloaded once the calculator is shown ----
  on('calcToggle', 'click', () => {
    const show = $('calcSec').hidden;
    $('calcSec').hidden = !show;
    $('calcToggle').setAttribute('aria-expanded', show);
    $('calcToggle').querySelector('span').textContent = `${show ? 'Hide' : 'Show'} ${calcName()} Calculator`;
    if (show) { start(); $('calcSec').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); }
  });
})();
