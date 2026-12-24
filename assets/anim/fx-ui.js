/* ==========================================================================
   fx-ui — tactile micro-interactions + UI sound
   Entithyst Productions portfolio (static module, no dependencies)
   - magnetic hover on .btn / .nav-cta (pointer: fine, rAF spring, CSS vars)
   - pointer ripple on .btn / .nav-cta (decorative span, auto-cleaned)
   - nav link glow pulse + mobile menu stagger (MutationObserver)
   - copy success pulse + chime, radio playing ring (CSS)
   - UI sounds from Pixabay: assets/anim/sfx/ (click, chime, hover)
   Reduced motion: no magnet, no ripple, no stagger, no sound.
   ========================================================================== */

(() => {
  'use strict';

  const doc = document;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mqMobile = window.matchMedia('(max-width: 820px)');

  const onMediaChange = (mql, handler) => {
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', handler);
    else if (typeof mql.addListener === 'function') mql.addListener(handler);
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const asElement = (node) => (node instanceof Element ? node : null);

  /* ======================================================================
     1. Sound — fresh Audio per play so rapid clicks overlap
     ====================================================================== */

  const SFX = {
    click: { file: 'click.mp3', volume: 0.16 },
    chime: { file: 'chime.mp3', volume: 0.22 },
    hover: { file: 'hover.mp3', volume: 0.08 }
  };

  let sfxBase = 'assets/anim/sfx/';
  try {
    const scriptEl = doc.currentScript || doc.querySelector('script[src*="fx-ui.js"]');
    if (scriptEl && scriptEl.src) sfxBase = new URL('sfx/', scriptEl.src).href;
  } catch {
    /* keep the document-relative fallback */
  }

  const liveSfx = new Set();

  const playSfx = (name) => {
    if (mqReduce.matches) return;
    const def = SFX[name];
    if (!def) return;
    try {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = clamp(def.volume, 0, 1);
      audio.src = sfxBase + def.file;
      liveSfx.add(audio);
      const drop = () => liveSfx.delete(audio);
      audio.addEventListener('ended', drop, { once: true });
      audio.addEventListener('error', drop, { once: true });
      const attempt = audio.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(drop);
    } catch {
      /* audio unavailable or file missing — stay silent */
    }
  };

  const stopAllSfx = () => {
    for (const audio of liveSfx) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        /* already released */
      }
    }
    liveSfx.clear();
  };

  const CLICK_SOUND_SELECTOR = '.btn, .nav-cta, .radio-toggle, .radio-play, .radio-next, .nav-toggle';
  const HOVER_SOUND_SELECTOR = '.btn, .nav-cta, .nav a';
  const HOVER_THROTTLE_MS = 250;

  let gestureSeen = false;
  let lastHoverSoundAt = -Infinity;

  const markGesture = () => { gestureSeen = true; };
  doc.addEventListener('pointerdown', markGesture, { passive: true, capture: true, once: true });
  doc.addEventListener('keydown', markGesture, { passive: true, capture: true, once: true });

  doc.addEventListener('click', (event) => {
    if (mqReduce.matches) return;
    const target = asElement(event.target);
    if (!target || !target.closest(CLICK_SOUND_SELECTOR)) return;
    playSfx('click');
  }, { passive: true });

  doc.addEventListener('pointerover', (event) => {
    if (mqReduce.matches || !mqFine.matches || !gestureSeen) return;
    if (event.pointerType === 'touch') return;
    const target = asElement(event.target);
    const host = target && target.closest(HOVER_SOUND_SELECTOR);
    if (!host) return;
    const from = event.relatedTarget;
    if (from instanceof Node && host.contains(from)) return;
    const now = performance.now();
    if (now - lastHoverSoundAt < HOVER_THROTTLE_MS) return;
    lastHoverSoundAt = now;
    playSfx('hover');
  }, { passive: true });

  /* ======================================================================
     2. Magnetic hover + pointer ripple (motion only)
     ====================================================================== */

  const MAGNET_SELECTOR = '.btn, .nav-cta';
  const RIPPLE_SELECTOR = '.btn, .nav-cta';
  const RIPPLE_LIFETIME_MS = 800;
  const MAGNET_MAX_X = 4.5;
  const MAGNET_MAX_Y = 3.5;
  const SPRING_STIFFNESS = 280;
  const SPRING_DAMPING = 24;

  const magnetEls = Array.from(doc.querySelectorAll(MAGNET_SELECTOR));
  const magnets = new Map();
  let springRaf = 0;
  let springLast = 0;
  let motionOn = false;

  const setMagnetVars = (el, x, y) => {
    el.style.setProperty('--fx-ui-mx', `${x.toFixed(2)}px`);
    el.style.setProperty('--fx-ui-my', `${y.toFixed(2)}px`);
  };

  const resetMagnet = (el) => {
    el.style.removeProperty('--fx-ui-mx');
    el.style.removeProperty('--fx-ui-my');
    el.classList.remove('fx-ui-magnet');
  };

  const aimMagnet = (state, clientX, clientY) => {
    const rect = state.rect;
    if (!rect || !rect.width || !rect.height) return;
    // the live rect includes any in-flight translate; subtract it for the true centre
    const cx = rect.left + rect.width / 2 - state.x;
    const cy = rect.top + rect.height / 2 - state.y;
    const nx = clamp((clientX - cx) / (rect.width / 2), -1, 1);
    const ny = clamp((clientY - cy) / (rect.height / 2), -1, 1);
    state.tx = nx * MAGNET_MAX_X;
    state.ty = ny * MAGNET_MAX_Y;
  };

  const stepMagnets = (now) => {
    springRaf = 0;
    const dt = springLast ? Math.min(0.032, Math.max(0.001, (now - springLast) / 1000)) : 0.016;
    springLast = now;
    let alive = false;

    for (const [el, state] of magnets) {
      const ax = (state.tx - state.x) * SPRING_STIFFNESS - state.vx * SPRING_DAMPING;
      const ay = (state.ty - state.y) * SPRING_STIFFNESS - state.vy * SPRING_DAMPING;
      state.vx += ax * dt;
      state.vy += ay * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;

      const atTarget = Math.abs(state.tx - state.x) < 0.03 &&
        Math.abs(state.ty - state.y) < 0.03 &&
        Math.abs(state.vx) < 0.3 &&
        Math.abs(state.vy) < 0.3;

      if (atTarget && state.hover) {
        // parked on the cursor target: idle the loop until the next pointer event
        state.x = state.tx;
        state.y = state.ty;
        state.vx = 0;
        state.vy = 0;
        setMagnetVars(el, state.x, state.y);
        continue;
      }

      if (atTarget) {
        resetMagnet(el);
        magnets.delete(el);
        continue;
      }

      alive = true;
      setMagnetVars(el, state.x, state.y);
    }

    if (alive) {
      springRaf = window.requestAnimationFrame(stepMagnets);
    } else {
      springLast = 0;
    }
  };

  const wakeSpring = () => {
    if (springRaf || mqReduce.matches) return;
    springRaf = window.requestAnimationFrame(stepMagnets);
  };

  const onMagnetEnter = (event) => {
    if (mqReduce.matches || !mqFine.matches || event.pointerType === 'touch') return;
    const el = event.currentTarget;
    if (!(el instanceof HTMLElement)) return;
    let state = magnets.get(el);
    if (!state) {
      state = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, hover: true, rect: null };
      magnets.set(el, state);
    }
    state.hover = true;
    state.rect = el.getBoundingClientRect();
    el.classList.add('fx-ui-magnet');
    aimMagnet(state, event.clientX, event.clientY);
    wakeSpring();
  };

  const onMagnetMove = (event) => {
    if (mqReduce.matches || !mqFine.matches || event.pointerType === 'touch') return;
    const el = event.currentTarget;
    if (!(el instanceof Element)) return;
    const state = magnets.get(el);
    if (!state || !state.hover) return;
    if (!state.rect) state.rect = el.getBoundingClientRect();
    aimMagnet(state, event.clientX, event.clientY);
    wakeSpring();
  };

  const onMagnetLeave = (event) => {
    const el = event.currentTarget;
    if (!(el instanceof Element)) return;
    const state = magnets.get(el);
    if (!state) return;
    state.hover = false;
    state.rect = null;
    state.tx = 0;
    state.ty = 0;
    wakeSpring();
  };

  const removeRipple = (ripple) => {
    if (ripple && ripple.isConnected) ripple.remove();
  };

  const spawnRipple = (host, clientX, clientY) => {
    try {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const existing = host.querySelectorAll('.fx-ui-ripple');
      for (let i = 0; i < existing.length - 2; i += 1) existing[i].remove();

      const ripple = doc.createElement('span');
      ripple.className = 'fx-ui-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      const size = Math.max(rect.width, rect.height) * 2.2;
      ripple.style.setProperty('--fx-ui-rx', `${(clientX - rect.left).toFixed(1)}px`);
      ripple.style.setProperty('--fx-ui-ry', `${(clientY - rect.top).toFixed(1)}px`);
      ripple.style.setProperty('--fx-ui-rsize', `${size.toFixed(1)}px`);

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        ripple.removeEventListener('animationend', cleanup);
        removeRipple(ripple);
      };
      ripple.addEventListener('animationend', cleanup);
      host.appendChild(ripple);
      window.setTimeout(cleanup, RIPPLE_LIFETIME_MS);
    } catch {
      /* decorative only */
    }
  };

  const onRippleDown = (event) => {
    if (mqReduce.matches) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = asElement(event.target);
    const host = target && target.closest(RIPPLE_SELECTOR);
    if (!host) return;
    if (host.matches(':disabled') || host.getAttribute('aria-disabled') === 'true') return;
    spawnRipple(host, event.clientX, event.clientY);
  };

  const startMotion = () => {
    if (motionOn || mqReduce.matches) return;
    motionOn = true;
    for (const el of magnetEls) {
      el.addEventListener('pointerenter', onMagnetEnter);
      el.addEventListener('pointermove', onMagnetMove);
      el.addEventListener('pointerleave', onMagnetLeave);
    }
    doc.addEventListener('pointerdown', onRippleDown, { passive: true });
  };

  const resetMagnets = () => {
    if (springRaf) window.cancelAnimationFrame(springRaf);
    springRaf = 0;
    springLast = 0;
    for (const [el] of magnets) resetMagnet(el);
    magnets.clear();
  };

  const stopMotion = () => {
    if (motionOn) {
      motionOn = false;
      for (const el of magnetEls) {
        el.removeEventListener('pointerenter', onMagnetEnter);
        el.removeEventListener('pointermove', onMagnetMove);
        el.removeEventListener('pointerleave', onMagnetLeave);
      }
      doc.removeEventListener('pointerdown', onRippleDown);
    }
    resetMagnets();
    doc.querySelectorAll('.fx-ui-ripple').forEach(removeRipple);
  };

  /* ======================================================================
     3. Mobile nav stagger (inline indicator glow / radio ring are CSS)
     ====================================================================== */

  const nav = doc.getElementById('primary-nav') || doc.querySelector('.nav');
  const navToggle = doc.querySelector('.nav-toggle');
  let staggerTimer = 0;

  const clearStagger = () => {
    if (staggerTimer) {
      window.clearTimeout(staggerTimer);
      staggerTimer = 0;
    }
    if (!nav) return;
    nav.classList.remove('fx-ui-stagger');
    nav.querySelectorAll('a').forEach((link) => link.style.removeProperty('--fx-ui-stagger-i'));
  };

  const runStagger = () => {
    if (!nav || mqReduce.matches) return;
    const links = nav.querySelectorAll('a');
    if (!links.length) return;
    links.forEach((link, i) => link.style.setProperty('--fx-ui-stagger-i', String(i)));
    nav.classList.remove('fx-ui-stagger');
    // force a reflow so a rapid re-open restarts the keyframes cleanly
    void nav.offsetWidth;
    nav.classList.add('fx-ui-stagger');
    if (staggerTimer) window.clearTimeout(staggerTimer);
    staggerTimer = window.setTimeout(clearStagger, 380 + links.length * 45 + 120);
  };

  if (nav && navToggle) {
    const navIsOpen = () => nav.dataset.open === 'true' || navToggle.getAttribute('aria-expanded') === 'true';
    let wasOpen = navIsOpen();
    const syncNav = () => {
      const open = navIsOpen();
      if (open === wasOpen) return;
      wasOpen = open;
      if (open) {
        if (mqMobile.matches && !mqReduce.matches) runStagger();
      } else {
        clearStagger();
      }
    };
    const navObserver = new MutationObserver(syncNav);
    navObserver.observe(nav, { attributes: true, attributeFilter: ['data-open'] });
    navObserver.observe(navToggle, { attributes: true, attributeFilter: ['aria-expanded'] });
  }

  /* ======================================================================
     4. Copy success pulse + chime
     ====================================================================== */

  const copyBtn = doc.querySelector('[data-copy]');
  const copyLabel = doc.querySelector('[data-copy-label]');
  let copyPulseTimer = 0;

  const pulseCopy = () => {
    const host = copyBtn || (copyLabel && copyLabel.closest('.btn-copy'));
    if (!host || mqReduce.matches) return;
    host.classList.remove('fx-ui-pulse');
    void host.offsetWidth;
    host.classList.add('fx-ui-pulse');
    if (copyPulseTimer) window.clearTimeout(copyPulseTimer);
    copyPulseTimer = window.setTimeout(() => {
      copyPulseTimer = 0;
      host.classList.remove('fx-ui-pulse');
    }, 700);
  };

  if (copyLabel) {
    let lastCopyText = (copyLabel.textContent || '').trim();
    const copyObserver = new MutationObserver((records) => {
      const text = (copyLabel.textContent || '').trim();
      const replaced = records.some((record) => record.type === 'childList');
      const becameCopied = text === 'Copied' && (lastCopyText !== 'Copied' || replaced);
      lastCopyText = text;
      if (!becameCopied || mqReduce.matches) return;
      playSfx('chime');
      pulseCopy();
    });
    copyObserver.observe(copyLabel, { childList: true, characterData: true, subtree: true });
  }

  /* ======================================================================
     5. Reduced motion — init + live change
     ====================================================================== */

  const onReduceChange = () => {
    if (mqReduce.matches) {
      stopMotion();
      stopAllSfx();
      clearStagger();
      if (copyBtn) copyBtn.classList.remove('fx-ui-pulse');
      if (copyPulseTimer) {
        window.clearTimeout(copyPulseTimer);
        copyPulseTimer = 0;
      }
    } else {
      startMotion();
    }
  };

  onMediaChange(mqReduce, onReduceChange);
  if (!mqReduce.matches) startMotion();

  onMediaChange(mqFine, () => {
    if (mqReduce.matches) return;
    if (!mqFine.matches) resetMagnets();
  });
})();
