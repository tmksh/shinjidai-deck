/* SHINJIDAI Web 資料のエンジン：縮めて表示・ページ送り・一覧・印刷・数字の数え上げ・確認（?check） */
(() => {
  'use strict';
  const W = 1920, H = 1080;
  const html = document.documentElement;
  const params = new URLSearchParams(location.search);
  const STATIC = params.has('static') || params.has('check');
  const CHECK = params.has('check');
  const SHOT = params.has('shot');
  const T = params.has('t') ? +params.get('t') : null; // ?t=900：ページを開いて 900ms 後の姿で止める（確認用）
  if (STATIC || CHECK) html.classList.add('static');
  if (CHECK) html.classList.add('check');
  if (STATIC || SHOT || CHECK) html.classList.add('no-ui');

  const stage = document.getElementById('stage');
  const slides = [...stage.querySelectorAll(':scope > section')];
  /* ── 右下の SHINJIDAIくん：くんの上に余白があるページだけ出す ──
     くんと同じ列（x 1560〜1792）で本文がどこまで下りているかを測り、MATE_ROOM より上で終わっていれば出す。 */
  const MATE_ROOM = 840;
  function mateColumnBottom(sec) {
    const o = sec.getBoundingClientRect();
    if (!o.width) return Infinity; // 画面の大きさが 0 のとき（隠れたまま開いたなど）は測れないので出さない。resize で測り直す
    const k = o.width / W;
    let b = 0;
    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('.grid, .band, .joint, .mate, .logo, .nav, .__badge') || el.closest('svg') && el.tagName !== 'svg') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const l = (r.left - o.left) / k, rt = (r.right - o.left) / k, t = (r.top - o.top) / k, bt = (r.bottom - o.top) / k;
      if (bt > H || t > 940) continue;
      if (rt > 1560 && l < 1792) b = Math.max(b, bt);
    }
    return b;
  }
  function markMateRoom() {
    for (const sec of slides) if (sec.querySelector(':scope > .mate')) sec.classList.toggle('mate-room', mateColumnBottom(sec) <= MATE_ROOM);
  }
  markMateRoom();
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 5000))]).then(markMateRoom);
  const ui = document.getElementById('ui');
  const bar = document.getElementById('ui-bar');
  const count = document.getElementById('ui-count');
  let cur = -1;
  let mode = 'present'; // present | grid | scroll

  /* ── 数字の数え上げ ── */
  const fmt = (n, src) => (src.includes(',') ? n.toLocaleString('ja-JP') : String(n));
  function countUp(sec) {
    for (const el of sec.querySelectorAll('.a-count')) {
      const to = parseFloat(el.dataset.to || el.textContent.replace(/,/g, ''));
      const src = el.dataset.final || el.textContent;
      el.dataset.final = src;
      if (STATIC || mode === 'grid' || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = src; continue; }
      const dur = +(el.dataset.dur || 1400);
      const delay = +(el.dataset.at || 400);
      if (T !== null) { const p = Math.min(1, Math.max(0, (T - delay) / dur)); el.textContent = p >= 1 ? src : fmt(Math.round(to * (1 - Math.pow(1 - p, 3))), src); continue; }
      const t0 = performance.now() + delay;
      el.textContent = fmt(0, src);
      const step = now => {
        if (!sec.classList.contains('is-active')) { el.textContent = src; return; }
        const p = Math.min(1, Math.max(0, (now - t0) / dur));
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = p >= 1 ? src : fmt(Math.round(to * e), src);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  /* ── ページの動きを始める・止める ── */
  // 動きは各ページで最初に開いたとき 1 回だけ。2 回目からは、出てくる動きを終わりまで飛ばし、出きった姿で見せる
  // （くり返す飾りの動きだけ続ける）。見えていないページは is-active を外して動きを止める。
  // 外した姿も出きった姿なので（既定の CSS が出きった姿）、ページを移っても文字や図は消えない。
  // 見ていないページの動きまで回し続けると、スマホでは重くなりページが落ちる。
  function activate(sec) {
    const again = !!sec.dataset.seen;
    sec.dataset.seen = '1';
    sec.classList.remove('is-active');
    void sec.offsetWidth; // 動きを頭から
    sec.classList.add('is-active');
    if (again) {
      for (const a of sec.getAnimations?.({ subtree: true }) || []) {
        if (isFinite(a.effect?.getComputedTiming?.().endTime)) { try { a.finish(); } catch (e) {} }
      }
      return;
    }
    countUp(sec);
  }
  function deactivate(sec) { sec.classList.remove('is-active') }

  /* ── 縮めて置く ── */
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (mode === 'present') {
      const fixed = CHECK || (SHOT && vw === W && vh === H);
      const s = fixed ? 1 : Math.min(vw / W, vh / H);
      const x = fixed ? 0 : (vw - W * s) / 2, y = fixed ? 0 : (vh - H * s) / 2;
      stage.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      stage.style.height = '';
      for (const sec of slides) { sec.style.left = ''; sec.style.top = ''; sec.style.transform = ''; }
      return;
    }
    const cols = mode === 'grid' ? (vw > 1500 ? 4 : vw > 900 ? 3 : 2) : 1;
    const gap = mode === 'grid' ? 40 : 20, pad = mode === 'grid' ? 48 : 12;
    const tw = (vw - pad * 2 - gap * (cols - 1)) / cols;
    const s = tw / W, th = H * s;
    stage.style.transform = 'none';
    slides.forEach((sec, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      sec.style.left = '0'; sec.style.top = '0';
      sec.style.transform = `translate(${pad + c * (tw + gap)}px, ${pad + r * (th + gap)}px) scale(${s})`;
      sec.style.transformOrigin = '0 0';
    });
    const rows = Math.ceil(slides.length / cols);
    stage.style.height = `${pad * 2 + rows * th + (rows - 1) * gap}px`;
    stage.style.width = `${vw}px`;
  }

  /* ── ページ送り ── */
  function go(i, { push = true } = {}) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur && mode === 'present') return;
    const prev = slides[cur];
    stage.classList.toggle('back', i < cur);
    if (prev) { prev.classList.remove('is-current'); deactivate(prev); }
    cur = i;
    const sec = slides[i];
    sec.classList.add('is-current');
    if (mode === 'present') activate(sec);
    bar.style.width = `${((i + 1) / slides.length) * 100}%`;
    count.textContent = `${i + 1} / ${slides.length}`;
    if (push) history.replaceState(null, '', `${location.pathname}${location.search}#${sec.id}`);
  }
  const next = () => go(cur + 1), prev = () => go(cur - 1);

  function fromHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return 0;
    if (/^\d+$/.test(h)) return Math.max(0, +h - 1);
    const i = slides.findIndex(s => s.id === h);
    return i < 0 ? 0 : i;
  }

  /* ── 一覧・縦並び ── */
  let io = null;
  function setMode(m) {
    mode = m;
    html.classList.toggle('grid-mode', m === 'grid');
    html.classList.toggle('scroll-mode', m === 'scroll');
    if (m !== 'scroll') html.classList.remove('has-shots');
    if (io) { io.disconnect(); io = null; }
    for (const s of slides) deactivate(s);
    layout();
    if (m === 'present') { const i = cur; cur = -1; for (const s of slides) s.classList.remove('is-current'); go(i < 0 ? 0 : i, { push: false }); }
    else if (m === 'grid') { slides[cur]?.scrollIntoView({ block: 'center' }); }
    else if (m === 'scroll') showShots();
  }

  /* ── 縦長のスマホ：動くページは描かず、書き出しておいた各ページの画像を縦に並べる ──
     18 ページを動かしながら描くと、スマホ（とくに iPhone）ではメモリが足りずページが落ちるため。
     画像がないとき（release の前の確認など）は、動きのないページをそのまま並べる。 */
  let shotsBox = null;
  function showShots() {
    let list = [];
    try { list = JSON.parse(stage.dataset.shots || '[]'); } catch (e) {}
    if (list.length !== slides.length) return;
    html.classList.add('has-shots');
    if (!shotsBox) {
      shotsBox = document.createElement('div');
      shotsBox.className = 'shots';
      list.forEach((src, i) => {
        const img = document.createElement('img');
        img.src = src; img.width = 2000; img.height = 1125;
        img.loading = i < 2 ? 'eager' : 'lazy'; img.decoding = 'async';
        img.id = 'shot-' + slides[i].id;
        img.addEventListener('click', () => openReader(i));
        img.alt = (slides[i].querySelector('.title, .cover-title')?.textContent || '').trim() || `${i + 1}ページ`;
        shotsBox.appendChild(img);
      });
      document.getElementById('viewport').after(shotsBox);
    }
    const h = decodeURIComponent(location.hash.slice(1));
    if (h && h !== 'cover') document.getElementById('shot-' + h)?.scrollIntoView();
  }
  const wantsScroll = () => !CHECK && window.innerWidth < 760 && window.innerHeight > window.innerWidth;

  /* ── 縦長のスマホで 1 ページを大きく見る（ページの画像をタップ） ──
     縦に持ったままなら画像を 90° 回して画面いっぱいに置く。送りは、回した向きで見て左右（画面では上下）のスワイプか、端のタップ。
     スマホを横にして画面が横長になったら閉じて、ふだんの表示でそのページを出す。 */
  let reader = null, rIdx = 0;
  function buildReader() {
    reader = document.createElement('div');
    reader.className = 'reader';
    reader.setAttribute('role', 'dialog');
    reader.setAttribute('aria-label', 'ページを大きく表示');
    reader.innerHTML = '<div class="reader-sheet"><img class="reader-img" alt=""><button type="button" class="reader-close" aria-label="閉じる"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span class="reader-count"></span></div>';
    document.body.appendChild(reader);
    reader.querySelector('.reader-close').addEventListener('click', e => { e.stopPropagation(); closeReader(); });
    // タップ：回した向きで見て左 3 割は前、ほかは次
    reader.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      const r = reader.getBoundingClientRect();
      const f = reader.classList.contains('turned') ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      readerGo(rIdx + (f < .3 ? -1 : 1));
    });
    let sx = null, sy = null, multi = false;
    reader.addEventListener('touchstart', e => { multi = e.touches.length > 1; if (!multi) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    // 1 本指で動かしても後ろの一覧が動かないように（2 本指の拡大は止めない）
    reader.addEventListener('touchmove', e => { if (e.touches.length === 1 && !multi) e.preventDefault(); }, { passive: false });
    reader.addEventListener('touchend', e => {
      if (sx === null || multi) { sx = sy = null; return; }
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = sy = null;
      const turned = reader.classList.contains('turned');
      const d = turned ? dy : dx, o = turned ? dx : dy;
      if (Math.abs(d) > 40 && Math.abs(d) > Math.abs(o) * 1.2) { e.preventDefault(); readerGo(rIdx + (d < 0 ? 1 : -1)); }
    });
  }
  function fitReader() {
    const vw = window.innerWidth, vh = window.innerHeight, turned = vh > vw;
    const sheet = reader.querySelector('.reader-sheet');
    reader.classList.toggle('turned', turned);
    sheet.style.width = (turned ? vh : vw) + 'px';
    sheet.style.height = (turned ? vw : vh) + 'px';
  }
  function readerGo(i) {
    const imgs = shotsBox ? [...shotsBox.querySelectorAll('img')] : [];
    if (!imgs.length) return;
    rIdx = Math.max(0, Math.min(imgs.length - 1, i));
    reader.querySelector('.reader-img').src = imgs[rIdx].src;
    reader.querySelector('.reader-img').alt = imgs[rIdx].alt;
    reader.querySelector('.reader-count').textContent = `${rIdx + 1} / ${imgs.length}`;
    if (imgs[rIdx + 1]) imgs[rIdx + 1].loading = 'eager'; // 次のページを先に読んでおく
    history.replaceState(null, '', `${location.pathname}${location.search}#${slides[rIdx].id}`);
  }
  function openReader(i) {
    if (!reader) buildReader();
    html.classList.add('reader-open');
    fitReader();
    readerGo(i);
  }
  function closeReader() {
    if (!html.classList.contains('reader-open')) return;
    html.classList.remove('reader-open');
    document.getElementById('shot-' + slides[rIdx].id)?.scrollIntoView({ block: 'center' });
  }

  /* ── 全画面・印刷 ── */
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function printDeck() {
    const pdf = document.getElementById('ui-print').dataset.pdf;
    if (pdf) { // 書き出し済みの PDF があれば、それを保存する
      const a = document.createElement('a');
      a.href = pdf; a.download = document.getElementById('ui-print').dataset.pdfName || 'SHINJIDAI_会社紹介.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    if (mode !== 'present') setMode('present');
    window.print();
  }
  window.addEventListener('beforeprint', () => { for (const s of slides) s.querySelectorAll('.a-count').forEach(el => { if (el.dataset.final) el.textContent = el.dataset.final; }); });

  /* ── 操作 ── */
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (html.classList.contains('reader-open')) {
      if (k === 'Escape') closeReader();
      else if (['ArrowRight', 'ArrowDown', ' '].includes(k)) { e.preventDefault(); readerGo(rIdx + 1); }
      else if (['ArrowLeft', 'ArrowUp'].includes(k)) { e.preventDefault(); readerGo(rIdx - 1); }
      return;
    }
    if (mode === 'grid') {
      if (k === 'Escape' || k === 'g' || k === 'G' || k === 'Enter') { e.preventDefault(); setMode('present'); }
      return;
    }
    if (mode !== 'present') return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); e.shiftKey && k === ' ' ? prev() : next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(slides.length - 1); }
    else if (k === 'g' || k === 'G' || k === 'Escape') { e.preventDefault(); setMode('grid'); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); fullscreen(); }
    else if (k === 'p' || k === 'P') { e.preventDefault(); printDeck(); }
  });
  document.getElementById('ui-prev').addEventListener('click', prev);
  document.getElementById('ui-next').addEventListener('click', next);
  document.getElementById('ui-grid').addEventListener('click', () => setMode(mode === 'grid' ? 'present' : 'grid'));
  document.getElementById('ui-full').addEventListener('click', fullscreen);
  document.getElementById('ui-print').addEventListener('click', printDeck);
  document.getElementById('phone-pdf')?.addEventListener('click', printDeck);

  stage.addEventListener('click', e => {
    const sec = e.target.closest('section');
    if (mode === 'grid' && sec) { cur = -1; go(slides.indexOf(sec)); setMode('present'); return; }
    if (mode !== 'present' || e.target.closest('a, button') || String(window.getSelection())) return;
    (e.clientX < window.innerWidth * .28 ? prev : next)();
  });

  let tx = null, ty = null;
  stage.addEventListener('touchstart', e => { if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (tx === null || mode !== 'present') return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) (dx < 0 ? next : prev)();
    tx = ty = null;
  });

  let hideT = 0;
  const poke = () => { ui.classList.add('show'); clearTimeout(hideT); hideT = setTimeout(() => ui.classList.remove('show'), 2200); };
  document.addEventListener('mousemove', poke, { passive: true });
  document.addEventListener('touchstart', poke, { passive: true });

  window.addEventListener('resize', () => {
    if (CHECK) return;
    markMateRoom();
    if (reader && html.classList.contains('reader-open')) {
      if (wantsScroll()) fitReader();
      else { html.classList.remove('reader-open'); cur = rIdx; } // 横長になったら、ふだんの表示でこのページを出す
    }
    if (wantsScroll() && mode === 'present') setMode('scroll');
    else if (!wantsScroll() && mode === 'scroll') setMode('present');
    else layout();
  });
  window.addEventListener('hashchange', () => { if (mode === 'present') go(fromHash(), { push: false }); });

  /* ── はじめ ── */
  stage.classList.add('instant');
  if (wantsScroll()) setMode('scroll'); // 先に決める（表紙を動かし始めてから止める、をしない）
  layout();
  go(fromHash(), { push: false });
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('instant')));
  if (T !== null) {
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 5000))]).then(() => {
      const sec = slides[cur];
      activate(sec);
      requestAnimationFrame(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = T; } });
    });
  }
  if (!STATIC && !SHOT) poke();

  /* ── 確かめる（?check）：はみ出し・重なり・小さすぎる文字・下端・見出しの行数 ── */
  if (CHECK) {
    (async () => {
      await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 5000))]);
      await new Promise(r => setTimeout(r, 120));
      const DECO = ['grid', 'band', 'joint', 'mate', 'logo', 'nav', 'cover-art', '__badge'];
      const LIMIT_BOTTOM = 920, LIMIT_RIGHT = 1792;
      const report = [];
      for (const sec of slides) {
        const o = sec.getBoundingClientRect();
        const rel = r => ({ l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top });
        const issues = [], notes = [];
        const isCover = sec.classList.contains('cover');
        const free = sec.classList.contains('free'); // 全面を使う図のページ（下端の決まりを外す）
        const isDeco = el => DECO.some(c => el.closest('.' + c));
        let maxBottom = 0;
        for (const k of sec.children) {
          if (getComputedStyle(k).position === 'absolute' || getComputedStyle(k).position === 'fixed') continue;
          maxBottom = Math.max(maxBottom, rel(k.getBoundingClientRect()).b);
        }
        // 位置を決めて置いた本文（.pin）も下端に数える
        for (const k of sec.querySelectorAll('.pin')) maxBottom = Math.max(maxBottom, rel(k.getBoundingClientRect()).b);
        if (!isCover && !free && maxBottom > LIMIT_BOTTOM) issues.push(`本文の下端 ${Math.round(maxBottom)}px（${LIMIT_BOTTOM}px まで）`);
        if (!isCover && maxBottom < 760) notes.push(`下に空きが多い（本文の下端 ${Math.round(maxBottom)}px）`);
        const logo = sec.querySelector(':scope > .logo');
        const lr = logo ? rel(logo.getBoundingClientRect()) : null;
        for (const el of sec.querySelectorAll('p, h1, h2, h3, h4, li, td, th, span.t')) {
          if (isDeco(el) || !el.textContent.trim()) continue;
          if (el.closest('.motion-only')) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          const r = rel(el.getBoundingClientRect());
          const fs = parseFloat(cs.fontSize);
          const word = el.textContent.trim().slice(0, 18);
          if (fs < 24 && !el.closest('.mock')) { issues.push(`24px 未満の文字（${fs}px）: ${word}`); el.classList.add('__bad'); }
          if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible' || (el.scrollWidth > el.clientWidth + 2 && cs.whiteSpace === 'nowrap')) { issues.push(`箱からはみ出す文字: ${word}`); el.classList.add('__bad'); }
          if (!isCover && r.r > LIMIT_RIGHT + 1 && !el.closest('.bleed')) { issues.push(`右の余白に入る: ${word}`); el.classList.add('__bad'); }
          if (lr && !isCover) {
            const rg = document.createRange(); rg.selectNodeContents(el);
            for (const q of rg.getClientRects()) {
              const t = rel(q);
              if (t.l < lr.r && t.r > lr.l && t.t + 6 < lr.b && t.b > lr.t) { issues.push(`ロゴと重なる: ${word}`); el.classList.add('__bad'); break; }
            }
          }
          {
            const rg = document.createRange(); rg.selectNodeContents(el);
            const lines = {};
            for (const q of rg.getClientRects()) { if (q.width < 1) continue; const k = Math.round(q.top); lines[k] = (lines[k] || 0) + q.width; }
            const ks = Object.keys(lines).map(Number).sort((x, y) => x - y);
            if (!el.querySelector('br') && cs.display !== 'flex' && ks.length >= 2 && lines[ks[ks.length - 1]] < fs * 2.6) notes.push(`最後の行が 1〜2 字だけ: ${word}`);
          }
          if (el.matches('h2.title')) {
            const lh = parseFloat(cs.lineHeight);
            if (el.getBoundingClientRect().height > lh * 1.5) { issues.push(`見出しが 2 行: ${word}`); el.classList.add('__bad'); }
          }
        }
        // 箱どうしのはみ出し（子が親の枠を越える）
        for (const el of sec.querySelectorAll('.card, .box, .dg, .step, .role, .stat, .bar')) {
          if (isDeco(el)) continue;
          const pr = el.getBoundingClientRect();
          for (const c of el.querySelectorAll('p, h3, li, img, svg')) {
            if (c.closest('.motion-only') || c.closest('x-icon')) continue;
            const cr = c.getBoundingClientRect();
            if (cr.width && (cr.right > pr.right + 2 || cr.bottom > pr.bottom + 2 || cr.left < pr.left - 2)) { issues.push(`枠からはみ出す: ${(c.textContent || c.tagName).trim().slice(0, 16)}`); c.classList.add('__bad'); break; }
          }
        }
        const colBottom = mateColumnBottom(sec);
        if (!isCover && sec.classList.contains('mate-room') !== (colBottom <= MATE_ROOM)) issues.push('SHINJIDAIくんの出し分けが測った余白と合っていない');
        const nav = sec.querySelector(':scope > .nav');
        if (nav) {
          const range = document.createRange(); range.selectNodeContents(nav);
          const nr = rel(range.getBoundingClientRect());
          if (nr.r > 1620) issues.push(`章のナビが右下の SHINJIDAIくんに届く（右端 ${Math.round(nr.r)}px）`);
        }
        // 文字と <br> をじかに入れた箱を flex / grid にすると、Safari では行がばらばらに並んで細かく折り返す
        for (const el of sec.querySelectorAll('*')) {
          const d = getComputedStyle(el).display;
          if (!/flex|grid/.test(d) || !el.querySelector(':scope > br')) continue;
          if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) { issues.push(`文字と改行を flex/grid の箱にじかに入れている（Safari で崩れる）: ${el.textContent.trim().slice(0, 14)}`); el.classList.add('__bad'); }
        }
        for (const ic of sec.querySelectorAll('x-icon')) if (!ic.querySelector('svg')) issues.push(`使えないアイコンの名前: ${ic.getAttribute('name')}`);
        for (const im of sec.querySelectorAll('img')) if (!im.complete || !im.naturalWidth) issues.push(`読めない画像: ${im.getAttribute('src')}`);
        if (issues.length) {
          const b = document.createElement('div'); b.className = '__badge'; b.textContent = '要確認: ' + issues.join(' ／ ');
          sec.appendChild(b);
        }
        report.push({ id: sec.id, maxBottom: Math.round(maxBottom), colBottom: Math.round(colBottom), issues: [...new Set(issues)], notes: [...new Set(notes)] });
      }
      window.__deckReport = report;
      document.body.setAttribute('data-report', JSON.stringify(report));
    })();
  }
})();
