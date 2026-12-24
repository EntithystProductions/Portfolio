// language: JavaScript (vanilla), file: assets/anim/fx-ambient.js, target: modern browsers
// *fx-ambient — holiday atmosphere: drifting dust-mote canvas behind page content; CSS carries the intro sheen, corner glows and nebula.*
(() => {
  'use strict';

  if (document.getElementById('fx-ambient-motes') || !document.body) return;

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrowScreen = window.matchMedia('(max-width: 620px)');
  const onMediaChange = (mql, handler) => {
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', handler);
    else if (typeof mql.addListener === 'function') mql.addListener(handler);
  };

  const MAX_PARTICLES = 44;
  const MIN_PARTICLES = 30;
  const AREA_PER_PARTICLE = 48000;
  const DPR_CAP = 1.5;
  const MAX_CANVAS_PIXELS = 6e6;
  const MOTE_COUNT = 5;
  const RESIZE_DELAY = 180;

  // depth tiers, far -> near. sizes are halo radii in logical px.
  const TIERS = [
    {
      share: 0.50,
      size: [3.2, 6.0],
      alpha: [0.34, 0.58],
      vy: [-0.020, -0.008],
      vx: [-0.014, 0.010],
      sway: [6, 16],
      swayFreq: [0.00020, 0.00042],
      twinkleFreq: [0.0009, 0.0020]
    },
    {
      share: 0.34,
      size: [6.5, 11.0],
      alpha: [0.22, 0.42],
      vy: [-0.028, -0.012],
      vx: [-0.020, 0.014],
      sway: [10, 26],
      swayFreq: [0.00015, 0.00032],
      twinkleFreq: [0.0006, 0.0014]
    },
    {
      share: 0.16,
      size: [14.0, 26.0],
      alpha: [0.10, 0.22],
      vy: [-0.022, -0.008],
      vx: [-0.016, 0.012],
      sway: [16, 40],
      swayFreq: [0.00010, 0.00024],
      twinkleFreq: [0.0004, 0.0009]
    }
  ];

  let host = null;
  let canvas = null;
  let ctx = null;
  let sprites = null;
  let particles = [];
  let W = 0;
  let H = 0;
  let DPR = 1;
  let raf = 0;
  let running = false;
  let last = 0;
  let clock = 0;
  let resizeTimer = 0;

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => (value < min ? min : value > max ? max : value);

  const makeRadialSprite = (stops) => {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return c;
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  };

  const makeSprites = () => ([
    // lilac
    makeRadialSprite([
      [0, 'rgba(255,255,255,0.96)'],
      [0.10, 'rgba(226,214,255,0.86)'],
      [0.26, 'rgba(198,169,255,0.42)'],
      [0.52, 'rgba(140,107,255,0.12)'],
      [0.78, 'rgba(140,107,255,0.02)'],
      [1, 'rgba(140,107,255,0)']
    ]),
    // rose
    makeRadialSprite([
      [0, 'rgba(255,255,255,0.94)'],
      [0.10, 'rgba(255,196,210,0.82)'],
      [0.26, 'rgba(255,111,139,0.40)'],
      [0.52, 'rgba(255,111,139,0.11)'],
      [1, 'rgba(255,111,139,0)']
    ]),
    // mint
    makeRadialSprite([
      [0, 'rgba(255,255,255,0.94)'],
      [0.10, 'rgba(196,255,237,0.82)'],
      [0.26, 'rgba(110,231,199,0.36)'],
      [0.52, 'rgba(110,231,199,0.10)'],
      [1, 'rgba(110,231,199,0)']
    ])
  ]);

  const buildDom = () => {
    const layer = document.createElement('div');
    layer.id = 'fx-ambient-motes';
    layer.className = 'fx-ambient-motes';
    layer.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < MOTE_COUNT; i++) {
      const mote = document.createElement('span');
      mote.className = 'fx-ambient-mote';
      layer.appendChild(mote);
    }

    const glows = document.createElement('div');
    glows.className = 'fx-ambient-glows';
    glows.setAttribute('aria-hidden', 'true');
    const tones = ['violet', 'mint', 'rose'];
    for (let i = 0; i < tones.length; i++) {
      const glow = document.createElement('span');
      glow.className = 'fx-ambient-glow fx-ambient-glow--' + tones[i];
      glows.appendChild(glow);
    }

    document.body.appendChild(layer);
    document.body.appendChild(glows);
    return layer;
  };

  const buildParticle = (tier, list) => {
    const roll = Math.random();
    const sprite = roll < 0.58 ? list[0] : roll < 0.78 ? list[1] : list[2];
    const size = rand(tier.size[0], tier.size[1]);
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      size,
      pad: size + 12,
      alpha: rand(tier.alpha[0], tier.alpha[1]),
      vx: rand(tier.vx[0], tier.vx[1]),
      vy: rand(tier.vy[0], tier.vy[1]),
      swayAmp: rand(tier.sway[0], tier.sway[1]),
      swayFreq: rand(tier.swayFreq[0], tier.swayFreq[1]),
      twinkleFreq: rand(tier.twinkleFreq[0], tier.twinkleFreq[1]),
      phase: Math.random() * Math.PI * 2,
      sprite
    };
  };

  const buildParticles = () => {
    particles.length = 0;
    if (!W || !H || !sprites) return;
    const count = clamp(Math.round((W * H) / AREA_PER_PARTICLE), MIN_PARTICLES, MAX_PARTICLES);
    let made = 0;
    for (let ti = 0; ti < TIERS.length; ti++) {
      const isLast = ti === TIERS.length - 1;
      const tierCount = isLast ? count - made : Math.round(count * TIERS[ti].share);
      for (let i = 0; i < tierCount; i++) particles.push(buildParticle(TIERS[ti], sprites));
      made += tierCount;
    }
  };

  const resizeCanvas = () => {
    if (!canvas || !ctx || !host) return;
    W = host.clientWidth || window.innerWidth || 0;
    H = host.clientHeight || window.innerHeight || 0;
    if (!W || !H) {
      W = 0;
      H = 0;
      canvas.width = 0;
      canvas.height = 0;
      particles.length = 0;
      return;
    }
    DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const area = W * H;
    if (area * DPR * DPR > MAX_CANVAS_PIXELS) DPR = Math.max(1, Math.sqrt(MAX_CANVAS_PIXELS / area));
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    buildParticles();
  };

  // single rAF loop; no allocations per frame
  const frame = (now) => {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (!W || !H || !ctx) return;

    let dt = last ? now - last : 16.7;
    last = now;
    if (dt > 64) dt = 64;
    if (dt < 0) dt = 0;
    clock += dt;

    const t = clock;
    const list = particles;
    const len = list.length;
    const w = W;
    const h = H;
    const g = ctx;

    g.clearRect(0, 0, w, h);
    for (let i = 0; i < len; i++) {
      const p = list[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y < -p.pad) {
        p.y = h + p.pad;
        p.x = Math.random() * w;
      }
      if (p.x < -p.pad) p.x = w + p.pad;
      else if (p.x > w + p.pad) p.x = -p.pad;

      const sway = Math.sin(t * p.swayFreq + p.phase) * p.swayAmp;
      const twinkle = 0.62 + 0.38 * Math.sin(t * p.twinkleFreq + p.phase * 1.7);
      const alpha = p.alpha * twinkle;
      const r = p.size;
      g.globalAlpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
      g.drawImage(p.sprite, p.x + sway - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  };

  const stopLoop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    running = false;
    last = 0;
  };

  const startLoop = () => {
    if (running || !canvas || !ctx) return;
    if (reduceMotion.matches || narrowScreen.matches || document.hidden) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const mountCanvas = () => {
    if (canvas && ctx) return true;
    if (!host) return false;
    const c = document.createElement('canvas');
    c.className = 'fx-ambient-canvas';
    c.setAttribute('aria-hidden', 'true');
    const context = c.getContext('2d', { alpha: true });
    if (!context) return false;
    canvas = c;
    ctx = context;
    host.appendChild(c);
    if (!sprites) sprites = makeSprites();
    resizeCanvas();
    return true;
  };

  const unmountCanvas = () => {
    stopLoop();
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null;
    ctx = null;
    particles.length = 0;
    W = 0;
    H = 0;
  };

  const applyMode = () => {
    const allowMotion = !reduceMotion.matches;
    const useCanvas = allowMotion && !narrowScreen.matches;

    if (!allowMotion) {
      root.classList.remove('fx-ambient-lite');
      unmountCanvas();
      return;
    }
    if (!useCanvas) {
      unmountCanvas();
      root.classList.add('fx-ambient-lite');
      return;
    }
    if (mountCanvas()) {
      root.classList.remove('fx-ambient-lite');
      startLoop();
    } else {
      root.classList.add('fx-ambient-lite');
    }
  };

  host = buildDom();

  onMediaChange(reduceMotion, applyMode);
  onMediaChange(narrowScreen, applyMode);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (canvas && !reduceMotion.matches && !narrowScreen.matches) startLoop();
  });

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (canvas && !reduceMotion.matches && !narrowScreen.matches) resizeCanvas();
    }, RESIZE_DELAY);
  }, { passive: true });

  applyMode();
})();
