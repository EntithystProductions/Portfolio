/* Mouse-reactive layer: greeting, living background, cursor, letters, parallax and sparks.
   Runs before app.js. Everything here is decoration: the page works without it. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const preview = root.hasAttribute('data-preview');
  const holiday = root.classList.contains('holiday');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const hello = $('[data-hello]');
  if (hello) {
    const hour = new Date().getHours();
    const part = hour < 5 ? 'Up late?' : hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.';
    hello.textContent = `${part} Welcome in, glad you’re here.`;
  }

  /* order button that follows along once the hero has scrolled away */
  const dock = $('[data-dock]');
  const hero = $('.hero');
  const contact = $('[data-widget="contact"]');
  if (dock) {
    const update = () => {
      const past = !hero || hero.getBoundingClientRect().bottom < 120;
      const atContact = contact && contact.getBoundingClientRect().top < innerHeight * .7;
      dock.classList.toggle('is-on', past && !atContact);
      dock.inert = !(past && !atContact);
    };
    addEventListener('scroll', update, { passive: true });
    update();
  }

  if (still) return;
  const music = () => (window.Music && window.Music.on ? window.Music : null);
  root.classList.add('fx');

  /* ---------- headline split into letters ---------- */
  const title = $('[data-letters]');
  const letters = [];
  if (title) {
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    let n = 0;
    $$('.cut > span', title).forEach((line) => {
      const accent = line.parentElement.classList.contains('accent');
      const words = line.textContent.split(' ');
      const total = line.textContent.replace(/ /g, '').length;
      let k = 0;
      line.textContent = '';
      line.setAttribute('aria-hidden', 'true');
      words.forEach((word, w) => {
        const box = document.createElement('span');
        box.className = 'word';
        [...word].forEach((ch) => {
          const el = document.createElement('span');
          el.className = 'ch';
          el.textContent = ch;
          el.style.setProperty('--n', n++);
          if (accent) el.style.color = `hsl(${258 + (k / Math.max(1, total - 1)) * 62} 100% 76%)`;
          k += 1;
          box.appendChild(el);
          letters.push({ el, lift: 0 });
        });
        line.append(box, w < words.length - 1 ? ' ' : '');
      });
    });
  }

  /* ---------- pointer state ---------- */
  const p = { x: innerWidth / 2, y: innerHeight * .35, sx: innerWidth / 2, sy: innerHeight * .35, rx: 0, ry: 0, moved: false };
  addEventListener('pointermove', (e) => { p.x = e.clientX; p.y = e.clientY; p.moved = true; }, { passive: true });

  /* ---------- living background: a grid of dots that bends around the mouse ---------- */
  const canvas = $('[data-field]');
  const ctx = canvas?.getContext('2d');
  let W = 0, H = 0;
  const waves = [];
  const size = () => {
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener('resize', size);

  const drawField = (t) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, 420);
    glow.addColorStop(0, 'rgba(168, 108, 255, .30)');
    glow.addColorStop(.45, 'rgba(236, 120, 255, .08)');
    glow.addColorStop(1, 'rgba(168, 108, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    for (let i = waves.length - 1; i >= 0; i -= 1) if (t - waves[i].t > 1100) waves.splice(i, 1);
    const gap = W < 700 ? 46 : 40;
    const offset = -(scrollY * .25) % gap;
    for (let y = offset; y < H + gap; y += gap) {
      for (let x = gap / 2; x < W; x += gap) {
        const dx = x - p.sx, dy = y - p.sy, d = Math.hypot(dx, dy) || 1;
        const near = fine ? clamp(1 - d / 190, 0, 1) : 0;
        const m = music();
        const beat = m ? m.bands[Math.min(7, Math.floor(Math.abs(x - W / 2) / (W / 2) * 8))] : 0; // bass in the middle, treble at the sides
        let push = near * near * 26;
        for (const w of waves) {
          const age = (t - w.t) / 1100;
          const ring = Math.abs(Math.hypot(x - w.x, y - w.y) - age * 520);
          if (ring < 44) push += (1 - ring / 44) * (1 - age) * 20;
        }
        const breathe = Math.sin(t / 900 + (x + y) / 170) * .5 + .5;
        const r = 1 + near * 2.2 + push * .05 + breathe * .35 + beat * 1.6;
        ctx.fillStyle = `hsla(${262 + near * 55}, 100%, ${72 + near * 14}%, ${.16 + near * .7 + breathe * .08 + push * .012 + beat * .32})`;
        ctx.beginPath();
        ctx.arc(x + (dx / d) * push, y + (dy / d) * push - beat * beat * 9, r, 0, 6.283);
        ctx.fill();
      }
    }
  };

  /* ---------- cursor ring with hints ---------- */
  const cursor = $('[data-cursor]');
  const label = cursor && $('span', cursor);
  if (cursor && fine && !preview) {
    root.classList.add('has-cursor');
    addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-youtube], [data-video], [data-image], [data-timeline], [data-compare], a, button, summary, input');
      let text = '';
      if (t?.matches('[data-youtube], .thumb[data-video]')) text = 'Play';
      else if (t?.matches('[data-image]')) text = 'View';
      else if (t?.closest('[data-timeline], [data-compare]')) text = 'Drag';
      label.textContent = text;
      cursor.classList.toggle('is-link', Boolean(t) && !text);
      cursor.classList.toggle('is-label', Boolean(text));
    });
    addEventListener('pointerdown', () => cursor.classList.add('is-down'));
    addEventListener('pointerup', () => cursor.classList.remove('is-down'));
    document.documentElement.addEventListener('pointerleave', () => cursor.classList.add('is-away'));
    document.documentElement.addEventListener('pointerenter', () => cursor.classList.remove('is-away'));
  }

  /* ---------- click sparks (snowflakes in season) ---------- */
  addEventListener('pointerdown', (e) => {
    if (preview || e.target.closest('input, [data-timeline], dialog')) return;
    waves.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    for (let i = 0; i < 10; i += 1) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = holiday ? '❄' : '✦';
      s.setAttribute('aria-hidden', 'true');
      s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`;
      document.body.appendChild(s);
      const a = (i / 10) * 6.283 + Math.random() * .5, far = 40 + Math.random() * 60;
      s.animate([
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * far}px), calc(-50% + ${Math.sin(a) * far + 30}px)) scale(.2) rotate(180deg)`, opacity: 0 },
      ], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(() => s.remove());
    }
  });

  /* beats send rings out from the middle of the screen */
  let lastRing = 0;
  addEventListener('music:beat', (e) => {
    const t = performance.now();
    if (e.detail > .45 && t - lastRing > 700) { lastRing = t; waves.push({ x: innerWidth / 2, y: innerHeight * .42, t }); }
  });

  /* ---------- per-section spotlight ---------- */
  if (fine) $$('.section, .site-foot').forEach((s) => s.addEventListener('pointermove', (e) => {
    const r = s.getBoundingClientRect();
    s.style.setProperty('--sx', `${e.clientX - r.left}px`);
    s.style.setProperty('--sy', `${e.clientY - r.top}px`);
  }, { passive: true }));

  /* ---------- one frame loop for everything that follows the mouse or the scroll ---------- */
  const floaters = $$('[data-depth]');
  const rise = $('[data-rise]');
  const lines = $$('[data-line]');
  const heads = $$('.section-head h2');
  const ring = cursor && { x: p.x, y: p.y };
  let before = performance.now();
  const frame = (t) => {
    const steps = clamp((t - before) / 16.7, 0, 3); before = t;       // same speed on any screen
    const ease = (k) => 1 - (1 - k) ** steps;
    const m = music();
    p.sx += (p.x - p.sx) * ease(.1); p.sy += (p.y - p.sy) * ease(.1);
    p.rx += ((p.x / innerWidth - .5) - p.rx) * ease(.07);
    p.ry += ((p.y / innerHeight - .5) - p.ry) * ease(.07);
    if (!document.hidden) {
      drawField(t);
      if (ring && fine) {
        ring.x += (p.x - ring.x) * ease(.28); ring.y += (p.y - ring.y) * ease(.28);
        cursor.firstElementChild.style.scale = m ? (1 + m.bass * .45).toFixed(3) : '';
        cursor.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0)`;
        cursor.classList.toggle('is-ready', p.moved);
      }
      if (scrollY < innerHeight * 1.6) {
        floaters.forEach((el, i) => {
          const depth = Number(el.dataset.depth);
          const bob = Math.sin(t / 1300 + i * 1.7) * 9;
          el.style.transform = `translate3d(${p.rx * depth * 1.8}px, ${p.ry * depth * 1.3 + bob - scrollY * depth / 260}px, 0) rotate(${(i % 2 ? 5 : -6) + p.rx * depth / 8}deg) scale(${(1 + (m ? m.bands[i] * .13 : 0)).toFixed(3)})`;
        });
        /* letters lift under the mouse, and ride the music like an equaliser */
        letters.forEach((l, i) => {
          let want = m ? m.bands[i % 8] * 16 : 0;
          if (fine && p.moved) {
            const r = l.el.getBoundingClientRect();
            const d = Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top + r.height / 2 + l.lift));
            want += clamp(1 - d / 130, 0, 1) * 18;
          }
          if (Math.abs(want - l.lift) < .05) return;
          l.lift += (want - l.lift) * ease(m ? .35 : .18);
          l.el.style.translate = `0 ${(-l.lift).toFixed(2)}px`;
          l.el.style.scale = (1 + l.lift / 240).toFixed(3);
        });
        if (rise) {
          /* the edit suite lies back, then stands up as you scroll to it */
          const flat = clamp((innerHeight * .95 - rise.getBoundingClientRect().top) / (innerHeight * .6), 0, 1);
          const tiltX = (1 - flat) * 22 + (fine ? p.ry * -5 : 0);
          rise.style.transform = `perspective(1400px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(fine ? p.rx * 6 : 0).toFixed(2)}deg) scale(${(.92 + flat * .08).toFixed(3)})`;
        }
      }
      lines.forEach((el) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--drawn', clamp((innerHeight * .85 - r.top) / (innerHeight * .45), 0, 1).toFixed(3));
      });
      heads.forEach((h) => {
        const r = h.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) h.style.translate = `${((r.top / innerHeight - .5) * 26 + p.rx * 10).toFixed(1)}px 0`;
      });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
