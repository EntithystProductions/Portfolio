/* fx-scroll.js — "Scroll choreography" for the Entithyst Productions portfolio.
   Pairs with assets/anim/fx-scroll.css. Silent, vanilla, no network, no deps.
   - section watermark .sec-index parallax drift (near-viewport only, via IO)
   - heading light sweep, eyebrow rule draw-in, process step glow (once, on entry)
   - ticker playback-rate response to scroll velocity (eases back to 1x)
   - hero scroll-out: subtle depth on .suite and fade on .scroll-cue
   Only fx-scroll-* hooks are added; default states stay visible without JS,
   when prefers-reduced-motion: reduce is set, or if an observer never fires. */

(() => {
  'use strict';

  if (window.__fxScrollLoaded) return;
  window.__fxScrollLoaded = true;

  const doc = document;
  const root = doc.documentElement;

  // IntersectionObserver is required for every entry effect; without it the
  // page simply keeps its default, fully visible styling.
  if (!root || !('IntersectionObserver' in window) || typeof window.matchMedia !== 'function') return;

  const ARMED = 'fx-scroll-armed';              // on <html>, gates all CSS
  const SWEEP = 'fx-scroll-sweep';              // on a heading while it sweeps
  const RULE_IN = 'fx-scroll-in';               // on an .eyebrow once entered
  const STEPS_IN = 'fx-scroll-process-in';      // on a .process once entered

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMediaChange = (mql, handler) => {
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', handler);
    else if (typeof mql.addListener === 'function') mql.addListener(handler);
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const scrollTop = () => window.scrollY || window.pageYOffset || root.scrollTop || 0;

  /* ---------- element inventory (guarded, may be empty) ---------- */

  const hero = doc.querySelector('.hero');
  const indexes = Array.from(doc.querySelectorAll('.sec-index'), (el) => ({
    el,
    host: el.parentElement,
    active: false
  })).filter((item) => item.host);
  const headings = Array.from(doc.querySelectorAll('.section-head h2, .about-copy h2, .contact-card h2'));
  const eyebrows = Array.from(doc.querySelectorAll('.eyebrow'));
  const processes = Array.from(doc.querySelectorAll('.process'));
  const tickerBox = doc.querySelector('.ticker');
  const tickerTrack = tickerBox ? tickerBox.querySelector('.ticker-track') : null;
  const tickerApi = Boolean(tickerTrack && typeof tickerTrack.getAnimations === 'function');

  if (!hero && !indexes.length && !headings.length && !eyebrows.length && !processes.length && !tickerApi) return;

  /* ---------- shared state ---------- */

  let running = false;
  let observers = [];
  let rafId = 0;
  let frameQueued = false;

  /* ======================================================================
     1. Hero scroll-out — .suite depth + .scroll-cue fade (CSS vars only)
     ====================================================================== */

  let heroHeight = 1;
  let heroShown = -1;

  const measureHero = () => {
    heroHeight = Math.max(1, hero ? hero.offsetHeight : 1);
  };

  const applyHero = () => {
    if (!hero) return;
    const p = clamp(scrollTop() / (heroHeight * 0.86), 0, 1);
    const q = Math.round(p * 1000) / 1000;
    if (q === heroShown) return;
    heroShown = q;
    hero.style.setProperty('--fx-scroll-hero', q.toFixed(3));
  };

  /* ======================================================================
     2. Watermark parallax drift — only while near the viewport
     ====================================================================== */

  const clearDrift = (item) => {
    item.el.style.removeProperty('--fx-scroll-index-y');
    item.el.style.removeProperty('--fx-scroll-index-r');
  };

  const applyDrift = () => {
    if (!indexes.length) return;
    const vh = window.innerHeight || root.clientHeight || 1;
    const rows = [];
    // read every rect first, write afterwards (no read/write thrash)
    for (const item of indexes) {
      if (!item.active) continue;
      const r = item.host.getBoundingClientRect();
      rows.push({
        item,
        k: clamp((r.top + r.height * 0.5 - vh * 0.5) / Math.max(1, (vh + r.height) * 0.5), -1, 1)
      });
    }
    for (const row of rows) {
      // k = +1 when the host's centre is at the viewport bottom, -1 at the top:
      // the numeral drifts 28px across the full pass, trailing behind the head
      row.item.el.style.setProperty('--fx-scroll-index-y', (row.k * -14).toFixed(2) + 'px');
      row.item.el.style.setProperty('--fx-scroll-index-r', (row.k * 1.8).toFixed(3) + 'deg');
    }
  };

  /* ======================================================================
     3. Ticker — playback rate follows scroll velocity, eases back to 1x
     The ticker keeps its existing CSS animation (46s loop, hover pause);
     only the Web Animations playbackRate is nudged, so position never jumps
     and the ticker is never paused or slowed below its normal speed.
     ====================================================================== */

  const TICKER_MAX_BOOST = 1.4;   // 1 + 1.4 => up to 2.4x at hard scroll
  let tickerAnim = null;
  let tickerNear = false;
  let tickerRaf = 0;
  let tickerBoost = 0;            // applied boost (0 = 1x)
  let tickerImpulse = 0;          // decaying target boost
  let tickerLast = 0;

  const findTickerAnim = () => {
    if (!tickerApi) return null;
    if (tickerAnim && tickerAnim.playState !== 'idle') return tickerAnim;
    const list = tickerTrack.getAnimations();
    tickerAnim = list.find((a) => a.animationName === 'ticker') || list[0] || null;
    return tickerAnim;
  };

  const setTickerRate = (rate) => {
    const anim = findTickerAnim();
    if (!anim) return false;
    try {
      if (anim.playbackRate !== rate) anim.playbackRate = rate;
    } catch {
      return false;             // engine refuses rate changes; leave the ticker alone
    }
    return true;
  };

  const tickerStep = (now) => {
    tickerRaf = 0;
    if (!running || !tickerNear) return;
    if (!setTickerRate(1 + tickerBoost * TICKER_MAX_BOOST)) {
      tickerBoost = 0;
      tickerImpulse = 0;
      tickerLast = 0;
      return;
    }
    const dt = tickerLast ? Math.min(64, Math.max(1, now - tickerLast)) : 16.7;
    tickerLast = now;
    // ease toward the impulse while the impulse itself decays
    tickerImpulse *= Math.exp(-dt / 260);
    tickerBoost += (tickerImpulse - tickerBoost) * (1 - Math.exp(-dt / 90));
    if (tickerImpulse < 0.004 && tickerBoost < 0.004) {
      tickerBoost = 0;
      tickerImpulse = 0;
      tickerLast = 0;
      setTickerRate(1);
      return;
    }
    tickerRaf = requestAnimationFrame(tickerStep);
  };

  const kickTicker = (boost) => {
    if (!tickerApi || !tickerNear) return;
    if (boost > tickerImpulse) tickerImpulse = boost;
    if (!tickerRaf) {
      tickerLast = 0;
      tickerRaf = requestAnimationFrame(tickerStep);
    }
  };

  const resetTicker = () => {
    if (tickerRaf) { cancelAnimationFrame(tickerRaf); tickerRaf = 0; }
    tickerBoost = 0;
    tickerImpulse = 0;
    tickerLast = 0;
    setTickerRate(1);
  };

  /* ======================================================================
     4. Heading sweep — one transient class per heading, cleaned on end
     ====================================================================== */

  const activeSweeps = new Map();   // h2 -> { timer, onEnd }

  const finishSweep = (el) => {
    const entry = activeSweeps.get(el);
    if (!entry) return;
    activeSweeps.delete(el);
    clearTimeout(entry.timer);
    el.removeEventListener('animationend', entry.onEnd);
    el.classList.remove(SWEEP);
  };

  const startSweep = (el) => {
    if (!running || activeSweeps.has(el) || el.classList.contains(SWEEP)) return;
    el.classList.add(SWEEP);
    const onEnd = (ev) => {
      if (ev.target !== el) return;
      if (ev.animationName && ev.animationName !== 'fx-scroll-sweep') return;
      finishSweep(el);
    };
    el.addEventListener('animationend', onEnd);
    // fallback in case animationend never arrives (hidden tab, forced colors)
    const timer = setTimeout(() => finishSweep(el), 2200);
    activeSweeps.set(el, { timer, onEnd });
  };

  /* ======================================================================
     5. Scroll frame — hero progress, watermark drift, ticker velocity
     ====================================================================== */

  let lastY = 0;
  let lastT = 0;

  const onFrame = (now) => {
    rafId = 0;
    frameQueued = false;
    if (!running) return;
    const stamp = typeof now === 'number' ? now : performance.now();
    const y = scrollTop();

    // ticker impulse from scroll velocity (px/ms); idle gaps and teleports skipped
    if (lastT) {
      const dt = stamp - lastT;
      if (dt > 0 && dt < 250) {
        const speed = Math.abs(y - lastY) / dt;
        const boost = clamp((speed - 0.3) / 2.0, 0, 1);
        if (boost > 0.02) kickTicker(boost);
      }
    }
    lastY = y;
    lastT = stamp;

    applyHero();
    applyDrift();
  };

  const scheduleFrame = () => {
    if (!running || frameQueued) return;
    frameQueued = true;
    rafId = requestAnimationFrame(onFrame);
  };

  const onResize = () => {
    if (!running) return;
    measureHero();
    scheduleFrame();
  };

  /* ======================================================================
     6. Start / stop — driven by init and live reduced-motion changes
     ====================================================================== */

  const start = () => {
    if (running || motionQuery.matches) return;
    running = true;
    root.classList.add(ARMED);

    if (hero) {
      heroShown = -1;
      measureHero();
    }

    indexes.forEach((item) => { item.active = false; });

    if (indexes.length) {
      const byEl = new Map(indexes.map((item) => [item.el, item]));
      const io = new IntersectionObserver((entries) => {
        if (!running) return;
        let anyIn = false;
        entries.forEach((entry) => {
          const item = byEl.get(entry.target);
          if (!item) return;
          item.active = entry.isIntersecting;
          if (entry.isIntersecting) anyIn = true;
          else clearDrift(item);
        });
        if (anyIn) scheduleFrame();
      }, { rootMargin: '22% 0px 22% 0px', threshold: 0 });
      indexes.forEach((item) => io.observe(item.el));
      observers.push(io);
    }

    if (headings.length) {
      const io = new IntersectionObserver((entries) => {
        if (!running) return;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          startSweep(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.3 });
      headings.forEach((el) => io.observe(el));
      observers.push(io);
    }

    if (eyebrows.length) {
      const io = new IntersectionObserver((entries) => {
        if (!running) return;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          entry.target.classList.add(RULE_IN);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.5 });
      eyebrows.forEach((el) => io.observe(el));
      observers.push(io);
    }

    if (processes.length) {
      const io = new IntersectionObserver((entries) => {
        if (!running) return;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          entry.target.classList.add(STEPS_IN);
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.3 });
      processes.forEach((el) => io.observe(el));
      observers.push(io);
    }

    if (tickerApi) {
      const io = new IntersectionObserver((entries) => {
        if (!running) return;
        const entry = entries[entries.length - 1];
        tickerNear = Boolean(entry && entry.isIntersecting);
        if (!tickerNear) resetTicker();
      }, { rootMargin: '12% 0px 12% 0px', threshold: 0 });
      io.observe(tickerBox);
      observers.push(io);
    }

    window.addEventListener('scroll', scheduleFrame, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    lastT = 0;
    scheduleFrame();   // seed position even when loaded mid-page (hash target)
  };

  const stop = () => {
    if (!running) return;
    running = false;

    observers.forEach((io) => io.disconnect());
    observers = [];
    window.removeEventListener('scroll', scheduleFrame);
    window.removeEventListener('resize', onResize);
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    frameQueued = false;

    if (hero) hero.style.removeProperty('--fx-scroll-hero');
    heroShown = -1;

    indexes.forEach((item) => {
      item.active = false;
      clearDrift(item);
    });

    Array.from(activeSweeps.keys()).forEach((el) => finishSweep(el));
    headings.forEach((el) => el.classList.remove(SWEEP));

    eyebrows.forEach((el) => el.classList.remove(RULE_IN));
    processes.forEach((el) => el.classList.remove(STEPS_IN));

    tickerNear = false;
    resetTicker();

    lastT = 0;
    root.classList.remove(ARMED);
  };

  const sync = () => {
    if (motionQuery.matches) stop();
    else start();
  };

  onMediaChange(motionQuery, sync);
  window.addEventListener('load', () => {
    if (!running) return;
    measureHero();
    scheduleFrame();
  }, { once: true });

  sync();
})();
