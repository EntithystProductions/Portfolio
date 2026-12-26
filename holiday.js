/* Holiday layer: swinging light strings, snow drifts on panels, and snow that piles up on the timeline.
   Runs only while <html> has the "holiday" class (December 1 to January 15).
   All three move with the mouse, the scroll and the radio (window.Music). */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('holiday')) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const music = () => (window.Music && window.Music.on ? window.Music : null);
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    parent?.appendChild(n);
    return n;
  };

  const mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
  addEventListener('pointermove', (e) => {
    const dt = Math.max(8, e.timeStamp - mouse.t);
    if (mouse.t && dt < 100) { mouse.vx = (e.clientX - mouse.x) / dt * 1000; mouse.vy = (e.clientY - mouse.y) / dt * 1000; }
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = e.timeStamp;
  }, { passive: true });

  /* ---------- lights: swags pinned at both ends, each bulb a little pendulum ---------- */
  const COLORS = ['#FF5C8A', '#FFCB5C', '#5CF0C4', '#7FB8FF', '#C58CFF'];
  const strings = $all('[data-lights]').map((host) => ({ host, bulbs: [], width: 0, seen: true }));
  function $all(s) { return [...document.querySelectorAll(s)]; }

  const build = (string) => {
    const { host } = string;
    const width = Math.round(host.clientWidth);
    const height = Math.round(host.clientHeight) || 40;
    if (width < 40 || width === string.width) return;
    string.width = width;
    const swags = Math.max(1, Math.round(width / 210));
    const span = width / swags;
    const sag = Math.min(18, height * .4, span * .12);
    const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, width, height, 'aria-hidden': 'true', focusable: 'false' });
    let d = 'M0 4';
    for (let i = 0; i < swags; i += 1) d += ` Q${(i + .5) * span} ${4 + sag * 2} ${(i + 1) * span} 4`;
    el('path', { d, class: 'wire' }, svg);
    for (let i = 0; i <= swags; i += 1) el('circle', { cx: clamp(i * span, 3, width - 3), cy: 4, r: 3, class: 'pin' }, svg);

    string.bulbs = [];
    const perSwag = Math.max(3, Math.round(span / 36));
    let n = 0;
    for (let i = 0; i < swags; i += 1) {
      for (let k = 0; k < perSwag; k += 1) {
        const t = (k + .5) / perSwag;
        const x = (i + t) * span;
        const y = 4 + 4 * sag * t * (1 - t);       // the same curve as the wire
        const colour = COLORS[n % COLORS.length];
        const at = el('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, svg);
        const swing = el('g', {}, at);
        const glow = el('circle', { cx: 0, cy: 11, r: 17, fill: colour, class: 'glow' }, swing);
        el('rect', { x: -3, y: -1, width: 6, height: 6, rx: 1.5, class: 'socket' }, swing);
        el('path', { d: 'M-3 5C-7 9-5.500 16 0 19C5.500 16 7 9 3 5Z', fill: colour, class: 'glass' }, swing);
        el('ellipse', { cx: -1.8, cy: 9.500, rx: 1.3, ry: 2.6, fill: '#fff', opacity: .7 }, swing);
        string.bulbs.push({ x, y, n, swing, glow, angle: 0, speed: 0, lit: .6 });
        n += 1;
      }
    }
    host.replaceChildren(svg);
  };

  let beats = 0;
  addEventListener('music:beat', () => {
    beats += 1;
    strings.forEach((s) => s.bulbs.forEach((b) => { b.speed += (b.n % 2 ? 1 : -1) * 34; }));
  });

  const moveLights = (dt, t, scrollSpeed) => {
    const m = music();
    strings.forEach((s) => {
      if (!s.seen) return;
      const r = s.host.getBoundingClientRect();
      s.bulbs.forEach((b) => {
        const dx = mouse.x - (r.left + b.x), dy = mouse.y - (r.top + b.y + 10);
        if (performance.now() - mouse.t < 80 && dx * dx + dy * dy < 900) b.speed += clamp(-mouse.vx * .5, -260, 260) * dt * 14;
        b.speed += clamp(scrollSpeed * .02, -40, 40) * dt * 8 * (b.n % 3 - 1) + Math.sin(t * .9 + b.n * .7) * 6 * dt;
        b.speed += (-b.angle * 38 - b.speed * 2.2) * dt;    // spring and damping
        b.angle = clamp(b.angle + b.speed * dt, -55, 55);
        const target = m
          ? clamp(.28 + m.bands[(b.n + beats) % m.bands.length] * .9, .2, 1)   // equaliser
          : .55 + .45 * Math.max(0, Math.sin(t * 2.1 - b.n * .65));            // slow chase
        b.lit += (target - b.lit) * Math.min(1, dt * 14);
        b.swing.setAttribute('transform', `rotate(${b.angle.toFixed(1)})`);
        b.glow.style.opacity = (b.lit * .42).toFixed(2);
        b.glow.setAttribute('r', (12 + b.lit * 9).toFixed(1));
      });
    });
  };

  strings.forEach(build);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { const s = strings.find((x) => x.host === e.target); if (s) s.seen = e.isIntersecting; }));
    strings.forEach((s) => io.observe(s.host));
  }

  /* ---------- drifts: one smooth bank along the top edge of each panel ---------- */
  const capHosts = $all('.track-clip, .stack-card, .card');
  const drift = (host, index) => {
    const w = Math.round(host.clientWidth);
    if (w < 80 || host.dataset.cap === String(w)) return;
    host.dataset.cap = String(w);
    host.querySelector(':scope > .snowcap')?.remove();
    const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 16;
    const inset = radius * .35;
    const base = 18;                                   // the panel's top edge inside the drawing
    const steps = Math.max(4, Math.round(w / 56));
    const step = (w - inset * 2) / steps;
    let top = `M${inset} ${base + 3}Q${inset} ${base - 6} ${inset + step * .4} ${base - 7}`;
    let px = inset + step * .4;
    for (let i = 1; i < steps; i += 1) {
      const x = inset + i * step + rnd(-step * .2, step * .2);
      const y = base - rnd(5, 11);
      top += `C${px + (x - px) * .5} ${y - rnd(1, 5)} ${px + (x - px) * .5} ${y + rnd(-1, 2)} ${x} ${y}`;
      px = x;
    }
    top += `Q${w - inset} ${base - 9} ${w - inset} ${base + 3}`;
    let under = '';
    let x = w - inset;
    while (x > inset + 8) {
      const len = Math.min(rnd(18, 46), x - inset);
      const hang = Math.random() < .35 ? rnd(8, 15) : rnd(1, 5);
      under += `C${x - len * .25} ${base + hang} ${x - len * .75} ${base + hang} ${x - len} ${base + rnd(1, 4)}`;
      x -= len;
    }
    const d = `${top}${under}L${inset} ${base + 3}Z`;
    const svg = el('svg', { class: 'snowcap', viewBox: `0 0 ${w} 40`, width: w, height: 40, 'aria-hidden': 'true', focusable: 'false' });
    const grad = el('linearGradient', { id: `drift-${index}`, x1: 0, y1: 0, x2: 0, y2: 1 }, el('defs', {}, svg));
    [['0', '#FFFFFF'], ['.55', '#F1EBFF'], ['1', '#BFAAEC']].forEach(([offset, c]) => el('stop', { offset, 'stop-color': c }, grad));
    el('path', { d, fill: `url(#drift-${index})`, class: 'bank' }, svg);
    for (let i = 0; i < w / 70; i += 1) {
      const star = el('circle', { cx: rnd(inset + 6, w - inset - 6), cy: base + rnd(-5, 1), r: rnd(.8, 1.5), fill: '#fff', class: 'twinkle' }, svg);
      star.style.animationDelay = `${rnd(0, 4).toFixed(2)}s`;
    }
    host.appendChild(svg);
  };
  const drifts = () => capHosts.forEach(drift);
  drifts();

  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { strings.forEach(build); drifts(); }, 180); });
  addEventListener('load', () => { strings.forEach(build); drifts(); }, { once: true });

  /* ---------- falling snow ---------- */
  const host = document.getElementById('snow');
  const canvas = host && document.createElement('canvas');
  const ctx = canvas?.getContext('2d');
  if (still) { strings.forEach((s) => s.bulbs.forEach((b) => { b.glow.style.opacity = '.3'; })); return; }

  const sprite = (size, paint) => { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size / 2); return c; };
  const soft = sprite(32, (c, m) => {
    const g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(244,238,255,.85)'); g.addColorStop(1, 'rgba(220,205,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, m * 2, m * 2);
  });
  const crystal = sprite(64, (c, m) => {
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.shadowColor = '#C9AEFF'; c.shadowBlur = 5;
    c.translate(m, m);
    for (let i = 0; i < 6; i += 1) {
      c.rotate(Math.PI / 3);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -m * .82);
      c.moveTo(0, -m * .46); c.lineTo(-m * .2, -m * .64); c.moveTo(0, -m * .46); c.lineTo(m * .2, -m * .64);
      c.stroke();
    }
  });

  let W = 0, H = 0, flakes = [];
  const flake = (depth) => ({
    depth, x: rnd(0, W), y: rnd(0, H), vx: 0, vy: 0, phase: rnd(0, 6.3), sway: rnd(8, 26), spin: rnd(-.8, .8), turn: rnd(0, 6.3),
    crystal: depth > .72 && Math.random() < .6,
    size: depth > .72 ? rnd(9, 18) : 2 + depth * 6,
    fall: 14 + depth * 62 + rnd(-6, 8), alpha: .25 + depth * .6,
  });
  const seed = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = clamp(Math.round(W * H / 8500), 60, 190);
    flakes = Array.from({ length: count }, (_, i) => flake(i / count)); // drawn back to front
  };
  if (ctx) { host.appendChild(canvas); seed(); addEventListener('resize', seed); }

  /* ---------- the pile: snow settles on the timeline, and the playhead plows through it ---------- */
  const dock = document.querySelector('[data-dock]');
  const CELL = 5, DEEP = 24;
  let pile = new Float32Array(0), floor = 0, plow = null;
  const lay = () => {
    const n = Math.ceil(innerWidth / CELL) + 2;
    if (pile.length === n) { floor = innerHeight - (dock?.offsetHeight || 0); return; }
    pile = Float32Array.from({ length: n }, (_, i) => 6 + Math.sin(i * .05) * 2.4 + Math.sin(i * .17 + 1) * 1.5 + Math.sin(i * .41) * .8);
    floor = innerHeight - (dock?.offsetHeight || 0);
  };
  lay(); addEventListener('resize', lay);
  const drop = (x, amount) => { const i = clamp(Math.round(x / CELL), 1, pile.length - 2); if (pile[i] < DEEP) { pile[i] += amount * .5; pile[i - 1] += amount * .25; pile[i + 1] += amount * .25; } };
  const push = (x, dir, reach, power) => {                    // move snow out of the way, onto the side ahead
    const c = x / CELL, r = reach / CELL;
    for (let i = Math.max(1, Math.floor(c - r)); i <= Math.min(pile.length - 2, c + r); i += 1) {
      const take = pile[i] * power * (1 - Math.abs(i - c) / (r + 1));
      pile[i] -= take;
      const to = clamp(Math.round(i + (dir || (i < c ? -1 : 1)) * (r + 1 + Math.random() * 3)), 1, pile.length - 2);
      pile[to] = Math.min(DEEP + 8, pile[to] + take * .92);
    }
  };
  const settle = (dt) => {
    const bar = window.Timeline?.bar;
    if (bar) {
      const r = bar.getBoundingClientRect(), x = r.left + window.Timeline.x * r.width;
      if (plow !== null && Math.abs(x - plow) > .4) {
        const dir = Math.sign(x - plow), far = Math.abs(x - plow);
        for (let s = 0; s <= far; s += 6) push(plow + dir * s, dir, 12, .55);
        for (let k = 0; k < Math.min(5, far / 4); k += 1) flakes.push({ ...flake(.6), x: x + dir * 8, y: floor - 8, vx: dir * rnd(30, 150), vy: rnd(-170, -60), size: rnd(3, 6), once: true });
      }
      plow = x;
    }
    if (Math.abs(mouse.y - (floor - 6)) < 26 && performance.now() - mouse.t < 80) push(mouse.x, Math.sign(mouse.vx), 16, .3);
    for (let i = 1; i < pile.length - 1; i += 1) {            // steep banks slump
      if (pile[i] > 13) pile[i] -= dt * .35;
      const d = pile[i] - pile[i + 1];
      if (Math.abs(d) > 2.2) { const mv = (d - Math.sign(d) * 2.2) * Math.min(.45, dt * 9); pile[i] -= mv; pile[i + 1] += mv; }
    }
  };
  let bank = null;
  const drawPile = () => {
    if (!dock) return;
    bank = ctx.createLinearGradient(0, floor - DEEP, 0, floor + 2);
    bank.addColorStop(0, '#FFFFFF'); bank.addColorStop(.6, '#EDE5FF'); bank.addColorStop(1, '#B9A3EC');
    ctx.fillStyle = bank; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(-4, floor + 2);
    ctx.lineTo(-4, floor - pile[0]);
    for (let i = 0; i < pile.length - 1; i += 1) { const x = i * CELL; ctx.quadraticCurveTo(x, floor - pile[i], x + CELL / 2, floor - (pile[i] + pile[i + 1]) / 2); }
    ctx.lineTo(W + 8, floor + 2); ctx.closePath(); ctx.fill();
  };

  let gustAt = 4, gust = 0;
  addEventListener('music:beat', (e) => { flakes.forEach((f) => { f.vy -= f.depth * 26 * e.detail; f.vx += rnd(-22, 22) * f.depth * e.detail; }); });

  const moveSnow = (dt, t, scrolled) => {
    const m = music();
    if (t > gustAt) { gust = rnd(-55, 55); gustAt = t + rnd(5, 11); }
    gust *= 1 - dt * .45;
    const wind = Math.sin(t * .23) * 14 + Math.sin(t * .61 + 2) * 7 + gust;
    const stir = performance.now() - mouse.t < 120;
    ctx.clearRect(0, 0, W, H);
    settle(dt);
    if (flakes.some((f) => f.dead)) flakes = flakes.filter((f) => !f.dead);
    for (const f of flakes) {
      if (f.once) f.vy += 380 * dt;
      if (stir) {
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 130) {
          const k = (1 - d / 130) ** 2 * (.4 + f.depth);
          f.vx += (mouse.vx * .9 + dx / (d || 1) * 260 - dy / (d || 1) * 160) * k * dt * 4;
          f.vy += (mouse.vy * .5 + dy / (d || 1) * 260 + dx / (d || 1) * 160) * k * dt * 4;
        }
      }
      f.vx *= 1 - dt * 1.8; f.vy *= 1 - dt * 1.8;
      f.phase += dt * (.6 + f.depth);
      f.turn += f.spin * dt * (m ? 1 + m.level * 4 : 1);
      f.x += (f.vx + wind * (.3 + f.depth) + Math.sin(f.phase) * f.sway) * dt;
      f.y += (f.vy + f.fall * (m ? 1 + m.level * .5 : 1)) * dt - scrolled * f.depth * .35;
      if (dock && f.depth > .35 && f.y > floor - (pile[Math.round(f.x / CELL)] || 0) && f.vy > -20) { drop(f.x, f.size * .16); if (f.once) f.dead = true; f.y = -20; f.x = rnd(0, W); f.vx = f.vy = 0; }
      else if (f.y > H + 20) { f.y = -20; f.x = rnd(0, W); } else if (f.y < -24) { f.y = rnd(H * .3, floor - 40); f.x = rnd(0, W); }
      if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
      const size = f.size * (m ? 1 + m.bass * f.depth * .45 : 1);
      ctx.globalAlpha = f.crystal ? f.alpha * .85 : f.alpha;
      if (f.crystal) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.turn); ctx.drawImage(crystal, -size / 2, -size / 2, size, size); ctx.restore();
      } else ctx.drawImage(soft, f.x - size / 2, f.y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    drawPile();
  };

  let last = performance.now(), lastY = scrollY;
  const frame = (now) => {
    const dt = Math.min(.04, (now - last) / 1000); last = now;
    const jump = scrollY - lastY; lastY = scrollY;
    const scrolled = clamp(jump, -90, 90);                    // a jump to another section should not sweep the snow away
    if (Math.abs(jump) > 2 || scrollY < 120) document.body.classList.toggle('lights-up', jump > 0 && scrollY > 120);
    if (!document.hidden && dt > 0) {
      moveLights(dt, now / 1000, scrolled / dt);
      if (ctx) moveSnow(dt, now / 1000, scrolled);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
