/* fx-hero.js — "Hero presence" layer for the Entithyst Productions portfolio.
   Injects the decorative aurora + suite glint elements (aria-hidden, inert) and
   drives a tiny pointer parallax on .hero / .suite via rAF-smoothed CSS custom
   properties. All motion lives in fx-hero.css. No audio, no network, no deps.
   Loaded via: <script src="assets/anim/fx-hero.js" defer></script> */

(() => {
  'use strict';

  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  if (!hero) return;

  const suite = hero.querySelector('.suite');

  const query = (q) => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);
  const reduceQuery = query('(prefers-reduced-motion: reduce)');
  const fineQuery = query('(hover: hover) and (pointer: fine)');
  const prefersReduce = () => !!(reduceQuery && reduceQuery.matches);
  const hasFinePointer = () => !!(fineQuery && fineQuery.matches);

  const RIBBON_KEYS = ['a', 'b', 'c', 'd'];
  const POINTER_CLASS = 'fx-hero-pointer';
  const EASE = 0.14;          // per-frame lerp toward the pointer target
  const EPSILON = 0.001;      // below this the eased values snap to rest

  const state = {
    hx: 0, hy: 0, thx: 0, thy: 0,          // hero: normalized -1..1, current / target
    sx: 0, sy: 0, sr: 0,                    // suite: normalized -1..1, current
    tsx: 0, tsy: 0, tsr: 0,                 // suite: target
    overSuite: false,
    frame: 0,
    attached: false,
    active: false,                          // pointer mode currently live
  };

  const clamp = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);

  /* ------------------------------------------------------------------------
     Decorative layers (skipped entirely while reduced motion is requested)
     ------------------------------------------------------------------------ */

  const buildDecor = () => {
    if (prefersReduce()) return;

    if (!hero.querySelector('.fx-hero-aura')) {
      const aura = document.createElement('div');
      aura.className = 'fx-hero-aura';
      aura.setAttribute('aria-hidden', 'true');

      RIBBON_KEYS.forEach((key) => {
        const ribbon = document.createElement('span');
        ribbon.className = `fx-hero-ribbon fx-hero-ribbon--${key}`;
        aura.appendChild(ribbon);
      });

      const beam = document.createElement('span');
      beam.className = 'fx-hero-beam';
      aura.appendChild(beam);

      hero.insertBefore(aura, hero.firstChild);
    }

    if (suite && !suite.querySelector('.fx-hero-suite-glint')) {
      const glint = document.createElement('span');
      glint.className = 'fx-hero-suite-glint';
      glint.setAttribute('aria-hidden', 'true');
      suite.appendChild(glint);
    }
  };

  /* ------------------------------------------------------------------------
     Pointer parallax
     ------------------------------------------------------------------------ */

  const settled = () => (
    Math.abs(state.hx - state.thx) < EPSILON &&
    Math.abs(state.hy - state.thy) < EPSILON &&
    Math.abs(state.sx - state.tsx) < EPSILON &&
    Math.abs(state.sy - state.tsy) < EPSILON &&
    Math.abs(state.sr - state.tsr) < EPSILON
  );

  const writeVars = () => {
    hero.style.setProperty('--fx-hero-px', state.hx.toFixed(3));
    hero.style.setProperty('--fx-hero-py', state.hy.toFixed(3));
    if (!suite) return;
    suite.style.setProperty('--fx-hero-suite-x', `${(state.sx * 5).toFixed(2)}px`);
    suite.style.setProperty('--fx-hero-suite-y', `${(state.sy * 4).toFixed(2)}px`);
    suite.style.setProperty('--fx-hero-suite-r', `${(state.sr * 0.35).toFixed(3)}deg`);
  };

  const clearVars = () => {
    hero.style.removeProperty('--fx-hero-px');
    hero.style.removeProperty('--fx-hero-py');
    if (!suite) return;
    suite.style.removeProperty('--fx-hero-suite-x');
    suite.style.removeProperty('--fx-hero-suite-y');
    suite.style.removeProperty('--fx-hero-suite-r');
  };

  // One loop, styles only — rect reads happen in the pointermove handler.
  const tick = () => {
    state.frame = 0;
    if (!state.active) return;

    state.hx += (state.thx - state.hx) * EASE;
    state.hy += (state.thy - state.hy) * EASE;
    state.sx += (state.tsx - state.sx) * EASE;
    state.sy += (state.tsy - state.sy) * EASE;
    state.sr += (state.tsr - state.sr) * EASE;

    if (settled()) {
      state.hx = state.thx;
      state.hy = state.thy;
      state.sx = state.tsx;
      state.sy = state.tsy;
      state.sr = state.tsr;
      writeVars();
      return;
    }

    writeVars();
    state.frame = requestAnimationFrame(tick);
  };

  const schedule = () => {
    if (!state.frame && state.active) state.frame = requestAnimationFrame(tick);
  };

  const zeroTargets = () => {
    state.thx = 0;
    state.thy = 0;
    state.tsx = 0;
    state.tsy = 0;
    state.tsr = 0;
    state.overSuite = false;
  };

  const onPointerMove = (event) => {
    if (!state.active) return;
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

    const rect = hero.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    if (localX < 0 || localY < 0 || localX > rect.width || localY > rect.height) {
      zeroTargets();
      schedule();
      return;
    }

    state.thx = clamp((localX / rect.width) * 2 - 1);
    state.thy = clamp((localY / rect.height) * 2 - 1);

    if (suite) {
      if (suite.contains(event.target)) {
        const sr = suite.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) {
          state.tsx = clamp(((event.clientX - sr.left) / sr.width) * 2 - 1);
          state.tsy = clamp(((event.clientY - sr.top) / sr.height) * 2 - 1);
          state.tsr = state.tsx;
          state.overSuite = true;
        }
      } else if (state.overSuite) {
        state.tsx = 0;
        state.tsy = 0;
        state.tsr = 0;
        state.overSuite = false;
      }
    }

    schedule();
  };

  const onPointerLeave = () => {
    if (!state.active) return;
    zeroTargets();
    schedule();
  };

  const attachPointer = () => {
    if (state.attached) return;
    hero.addEventListener('pointermove', onPointerMove, { passive: true });
    hero.addEventListener('pointerleave', onPointerLeave, { passive: true });
    hero.addEventListener('pointercancel', onPointerLeave, { passive: true });
    state.attached = true;
  };

  const detachPointer = () => {
    if (!state.attached) return;
    hero.removeEventListener('pointermove', onPointerMove);
    hero.removeEventListener('pointerleave', onPointerLeave);
    hero.removeEventListener('pointercancel', onPointerLeave);
    state.attached = false;
  };

  const stopPointer = () => {
    detachPointer();
    state.active = false;
    if (state.frame) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
    zeroTargets();
    state.hx = 0;
    state.hy = 0;
    state.sx = 0;
    state.sy = 0;
    state.sr = 0;
    root.classList.remove(POINTER_CLASS);
    clearVars();
  };

  const startPointer = () => {
    if (state.active) return;
    if (prefersReduce() || !hasFinePointer()) return;
    buildDecor();
    state.active = true;
    root.classList.add(POINTER_CLASS);
    attachPointer();
  };

  // Single source of truth for both media queries. Pointer listeners are only
  // ever attached while (fine pointer) AND (no reduced-motion) are both true.
  const sync = () => {
    if (prefersReduce()) {
      stopPointer();
      return;
    }
    buildDecor();
    if (hasFinePointer()) startPointer();
    else stopPointer();
  };

  const bindMedia = (mq, handler) => {
    if (!mq) return;
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', handler);
    else if (typeof mq.addListener === 'function') mq.addListener(handler);
  };
  bindMedia(reduceQuery, sync);
  bindMedia(fineQuery, sync);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sync, { once: true });
  } else {
    sync();
  }
})();
