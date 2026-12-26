/* Type and scroll motion: letters that stretch like clips on a timeline, stacked cards, reading highlight,
   format viewer, draggable reels. Everything here is an extra: the page reads fine without it. */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const music = () => (window.Music?.on ? window.Music : null);
  const root = document.documentElement;
  const Elastic = window.Elastic = { version: 0 };
  const mouse = { x: -9999, y: -9999 };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; } }, { passive: true });
  root.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });

  /* ---------- elastic headings ---------- */
  const BASE = 100;
  const headings = $$('[data-elastic]').map((el) => {
    const isTitle = /^H\d$/.test(el.tagName);
    if (isTitle) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const chars = [];
    const targets = $$('.line', el).length ? $$('.line', el) : [el];
    targets.forEach((line) => {
      const words = line.textContent.trim().split(/\s+/);
      line.textContent = '';
      words.forEach((word, i) => {
        const w = document.createElement('span');
        w.className = 'word'; w.setAttribute('aria-hidden', 'true');
        [...word].forEach((c) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; w.appendChild(s); chars.push({ el: s, width: still ? BASE : 50, shown: BASE, cx: 0, cy: 0, row: 0 }); });
        line.append(w); if (i < words.length - 1) line.append(' ');
      });
    });
    return { el, chars, seen: false, start: 0, fit: Number(el.dataset.fit) || 0, busy: true };
  });
  const setWidth = (c, w) => { c.shown = w; c.el.style.fontStretch = `${w.toFixed(1)}%`; };

  const inner = (el) => { const c = getComputedStyle(el); return el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); };
  const layout = () => {
    headings.forEach((h) => {
      $$('br', h.el).forEach((b) => b.remove());
      h.el.style.whiteSpace = '';
      h.chars.forEach((c) => { c.el.style.fontStretch = `${BASE}%`; });
      if (h.fit) {                                       // size the lines to fill their column
        const lines = $$('.line', h.el);
        h.el.style.fontSize = '100px'; h.el.style.whiteSpace = 'nowrap';
        const longest = Math.max(...lines.map((l) => { l.style.display = 'inline-block'; const w = l.getBoundingClientRect().width; l.style.display = ''; return w; }));
        const share = innerWidth > 900 ? h.fit : 1;
        const byHeight = lines.length > 1 ? innerHeight * (innerWidth > 900 ? .3 : .2) : 9999;
        h.el.style.fontSize = `${Math.min(inner(h.el.parentElement) * share / longest * 100 * .985, byHeight).toFixed(1)}px`;
      } else {                                           // freeze the line breaks so stretching never reflows
        const words = $$('.word', h.el);
        const tops = words.map((w) => w.offsetTop);
        words.forEach((w, i) => { if (i && tops[i] > tops[i - 1] + 4) w.before(document.createElement('br')); });
        h.el.style.whiteSpace = 'nowrap';
      }
      const r = h.el.getBoundingClientRect();
      const rows = new Map();
      h.chars.forEach((c) => { const b = c.el.getBoundingClientRect(); c.cx = b.left + b.width / 2 - r.left; c.cy = b.top + b.height / 2 - r.top; const key = Math.round(c.cy / 12); if (!rows.has(key)) rows.set(key, []); rows.get(key).push(c); });
      h.rows = [...rows.values()];
      h.chars.forEach((c) => setWidth(c, still ? BASE : c.width));
      h.busy = true;
    });
    Elastic.version += 1;
  };

  const stretch = (now, dt) => {
    const m = music();
    headings.forEach((h) => {
      if (!h.seen || !h.rows) return;
      const r = h.el.getBoundingClientRect();
      const near = mouse.x > r.left - 260 && mouse.x < r.right + 260 && mouse.y > r.top - 200 && mouse.y < r.bottom + 200;
      const entering = now - h.start < 1700;
      if (!near && !m && !entering && !h.busy) return;
      let moving = false, n = 0;
      h.rows.forEach((row) => {
        const pull = row.map((c, i) => (near ? Math.exp(-(((mouse.x - r.left - c.cx) / 130) ** 2) - ((mouse.y - r.top - c.cy) / 150) ** 2) * 62 : 0) + (m ? m.bands[i % 8] * 46 : 0));
        const mean = pull.reduce((a, b) => a + b, 0) / row.length;      // what one letter gains, the others give up
        row.forEach((c, i) => {
          const wait = entering && now - h.start < n * 28; n += 1;
          const want = wait ? 50 : clamp(BASE + pull[i] - mean, 50, 150);
          c.width += (want - c.width) * (1 - Math.exp(-dt * (entering ? 7 : 11)));
          if (Math.abs(c.width - c.shown) > .35) { setWidth(c, c.width); moving = true; }
          c.el.classList.toggle('in', !wait);
        });
      });
      h.busy = moving;
      if (moving && h.el.tagName === 'H1') Elastic.version += 1;
    });
  };

  /* ---------- paragraphs light up as you read them ---------- */
  const reads = still ? [] : $$('[data-read]').map((el) => {
    const words = [];
    $$('p', el).forEach((p) => {
      const parts = p.textContent.split(/(\s+)/);
      p.textContent = '';
      parts.forEach((t) => { if (!t.trim()) { p.append(t); return; } const s = document.createElement('span'); s.textContent = t; p.append(s); words.push(s); });
    });
    return { el, words, at: -1 };
  });

  /* ---------- what follows the scroll ---------- */
  const stacks = still ? [] : $$('[data-stack]');
  const tracks = still ? [] : $$('[data-tracks]');
  const process = $$('[data-process]');
  const scrolled = () => {
    stacks.forEach((card, i) => {
      const next = card.nextElementSibling;
      if (!next) return;
      const cover = clamp(1 - (next.getBoundingClientRect().top - card.getBoundingClientRect().top) / card.offsetHeight, 0, 1);
      card.style.setProperty('--cover', cover.toFixed(3));
    });
    tracks.forEach((el) => {
      const r = el.getBoundingClientRect();
      const p = clamp((innerHeight * .82 - r.top) / (innerHeight * .62), 0, 1);
      el.style.setProperty('--at', p.toFixed(4));
      const n = el.children.length;
      [...el.children].forEach((li, i) => li.classList.toggle('is-cut', p > i / n * .82));
    });
    process.forEach((el) => {
      const r = el.getBoundingClientRect();
      const p = still ? 1 : clamp((innerHeight * .9 - r.top) / (innerHeight * .5), 0, 1);
      [...el.children].forEach((li, i) => li.style.setProperty('--fill', clamp(p * el.children.length - i, 0, 1).toFixed(3)));
    });
    reads.forEach((o) => {
      const r = o.el.getBoundingClientRect();
      const upTo = Math.round(clamp((innerHeight * .78 - r.top) / (r.height + innerHeight * .18), 0, 1) * o.words.length);
      if (upTo === o.at) return;
      o.words.forEach((w, i) => w.classList.toggle('lit', i < upTo));
      o.at = upTo;
    });
  };

  /* ---------- format viewer: one frame that becomes each service ---------- */
  $$('[data-formats]').forEach((el) => {
    const frame = $('[data-viewer]', el), video = $('video', el), overlay = $('[data-overlay]', el), ratio = $('[data-ratio]', el), holder = $('.viewer', el);
    const rows = $$('[data-format]', el);
    let active = null, hover = null, timer, visible = false;
    const size = () => {
      if (!active) return;
      const a = Number(active.dataset.aspect), w = holder.clientWidth, h = holder.clientHeight - 34;
      const width = Math.min(w, h * a);
      frame.style.width = `${width}px`; frame.style.height = `${width / a}px`;
    };
    const span = (cls, text = '') => { const s = document.createElement('span'); s.className = cls; s.textContent = text; overlay.appendChild(s); return s; };
    const dress = (row) => {
      clearInterval(timer); overlay.replaceChildren(); overlay.className = 'overlay';
      const kind = row.dataset.format;
      void overlay.offsetWidth; overlay.classList.add(`is-${kind}`);
      if (kind === 'captions' || kind === 'type') {
        const words = (kind === 'type' ? $('h3', row) : $('h3 ~ p:last-of-type', row)).textContent.replace(/[.,]/g, '').split(/\s+/);
        let i = 0;
        const say = () => { overlay.replaceChildren(); span('say', words[i % words.length]); i += 1; };
        say(); if (!still) timer = setInterval(() => { if (visible) say(); }, kind === 'type' ? 620 : 430);
      } else if (kind === 'chapters') { for (let i = 0; i < 5; i += 1) span('chapter'); }
      else if (kind === 'info') { span('pin a'); span('pin b'); span('rule'); }
    };
    const pick = (row) => {
      if (!row || row === active) return;
      active?.classList.remove('is-on'); active = row; row.classList.add('is-on');
      video.poster = row.dataset.poster;
      if (row.dataset.src && !still && !saveData) { video.src = row.dataset.src; if (visible) video.play().catch(() => {}); }
      const a = Number(row.dataset.aspect);
      ratio.textContent = Math.abs(a - 16 / 9) < .02 ? '16:9' : a < 1 ? '9:16' : `${a.toFixed(2)}:1`;
      size(); dress(row);
    };
    const nearest = () => {
      if (hover) return hover;
      const line = innerHeight * (innerWidth > 900 ? .45 : .68);
      return rows.reduce((best, r) => { const b = r.getBoundingClientRect(); const d = Math.abs(b.top + b.height / 2 - line); return !best || d < best.d ? { r, d } : best; }, null)?.r;
    };
    rows.forEach((r) => { if (fine) { r.addEventListener('pointerenter', () => { hover = r; pick(r); }); r.addEventListener('pointerleave', () => { hover = null; }); } });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { pick(nearest()); if (video.src) video.play().catch(() => {}); } else video.pause(); }).observe(el);
    addEventListener('scroll', () => { if (visible) { if (hover && !hover.matches(':hover')) hover = null; pick(nearest()); } }, { passive: true });
    new ResizeObserver(size).observe(holder);
  });

  /* ---------- reels: drag, throw, and they lean into the speed ---------- */
  $$('[data-reel]').forEach((reel) => {
    if (!fine) return;
    let down = false, startX = 0, startLeft = 0, moved = 0, speed = 0, lastX = 0, lean = 0;
    reel.addEventListener('pointerdown', (e) => { if (e.button) return; down = true; moved = 0; startX = lastX = e.clientX; startLeft = reel.scrollLeft; speed = 0; });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - startX; moved = Math.max(moved, Math.abs(dx)); if (moved > 5) { reel.classList.add('is-drag'); reel.scrollLeft = startLeft - dx; speed = speed * .6 + (lastX - e.clientX) * .4; } lastX = e.clientX; });
    const up = () => { if (!down) return; down = false; if (moved > 5) glide(); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    reel.addEventListener('click', (e) => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } }, true);
    reel.addEventListener('dragstart', (e) => e.preventDefault());
    const glide = () => { if (down) return; reel.scrollLeft += speed; speed *= .94; if (Math.abs(speed) > .3 && !still) requestAnimationFrame(glide); else reel.classList.remove('is-drag'); };
    if (still) return;
    let was = reel.scrollLeft;
    const tick = () => { const v = reel.scrollLeft - was; was = reel.scrollLeft; lean += (clamp(v * .35, -9, 9) - lean) * .15; if (Math.abs(lean) > .02 || Math.abs(v) > 0) reel.style.setProperty('--lean', `${lean.toFixed(2)}deg`); requestAnimationFrame(tick); };
    tick();
  });

  /* ---------- reveals ---------- */
  if (!still && !root.hasAttribute('data-preview')) {
    root.classList.add('motion');
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    $$('[data-reveal]').forEach((el) => io.observe(el));
  }

  (document.fonts?.load ? Promise.all([document.fonts.load('800 40px Anybody'), document.fonts.ready]) : Promise.resolve()).catch(() => {}).then(() => {
    layout(); root.classList.add('type-ready');
    const io = new IntersectionObserver((es) => es.forEach((e) => { const h = headings.find((x) => x.el === e.target); if (e.isIntersecting && !h.start) h.start = performance.now(); h.seen = e.isIntersecting; }), { rootMargin: '0px 0px -6% 0px' });
    headings.forEach((h) => io.observe(h.el));
    let timer, w = innerWidth;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (innerWidth !== w || fine) { w = innerWidth; layout(); } }, 150); });
    scrolled();
    addEventListener('scroll', scrolled, { passive: true }); addEventListener('resize', scrolled);
    if (still) { headings.forEach((h) => h.chars.forEach((c) => c.el.classList.add('in'))); return; }
    let last = performance.now();
    const loop = (now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!document.hidden) stretch(now, dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
})();
