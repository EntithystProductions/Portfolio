/* fx-cards.js — "Card light language" layer for the Entithyst Productions portfolio.
   Injects the decorative rim / sheen / play-ring layers fx-cards.css styles, tracks
   the pointer across cards in a single rAF pass, and staggers the idle glint on the
   featured work row. No audio, no network, no dependencies.
   Loaded via: <script src="assets/anim/fx-cards.js" defer></script> */

(() => {
  'use strict';

  const root = document.documentElement;
  const READY_CLASS = 'fx-cards-ready';
  const FEATURED_CLASS = 'fx-cards-featured';
  const LIVE_CLASS = 'fx-cards-live';

  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const prefersReduce = () => mqReduce.matches;
  const hasFinePointer = () => mqFine.matches;

  const cards = Array.from(document.querySelectorAll('.card'));
  const thumbs = Array.from(document.querySelectorAll('.thumb'));
  if (!cards.length) return;

  const featuredRow = document.querySelector('.grid');
  const featured = featuredRow ? Array.from(featuredRow.children).filter((el) => el.classList.contains('card')) : [];

  /* ======================================================================
     1. Decorative layers
     ====================================================================== */

  const buildLayers = () => {
    for (const card of cards) {
      if (card.querySelector(':scope > .fx-cards-rim')) continue;
      const rim = document.createElement('span');
      rim.className = 'fx-cards-rim';
      rim.setAttribute('aria-hidden', 'true');
      card.appendChild(rim);
    }

    for (const thumb of thumbs) {
      if (!thumb.querySelector(':scope > .fx-cards-sheen')) {
        const sheen = document.createElement('span');
        sheen.className = 'fx-cards-sheen';
        sheen.setAttribute('aria-hidden', 'true');
        thumb.insertBefore(sheen, thumb.firstChild);
      }
      const play = thumb.querySelector('.thumb-play');
      if (play && !play.querySelector('.fx-cards-ring')) {
        const ring = document.createElement('span');
        ring.className = 'fx-cards-ring';
        ring.setAttribute('aria-hidden', 'true');
        play.appendChild(ring);
      }
    }

    featured.forEach((card, i) => {
      card.classList.add(FEATURED_CLASS);
      // negative delay gives each featured card its own phase in the 13s idle cycle
      card.style.setProperty('--fx-cards-delay', `${(-i * 4.3).toFixed(1)}s`);
    });
  };

  const removeLayers = () => {
    document.querySelectorAll('.fx-cards-rim, .fx-cards-sheen, .fx-cards-ring').forEach((el) => el.remove());
    featured.forEach((card) => {
      card.classList.remove(FEATURED_CLASS, LIVE_CLASS);
      card.style.removeProperty('--fx-cards-delay');
    });
  };

  /* ======================================================================
     2. Pointer light — one rAF pass for the whole card grid
     ====================================================================== */

  let frame = 0;
  let pendingEvent = null;

  const clearCardVars = (card) => {
    card.style.removeProperty('--fx-cards-x');
    card.style.removeProperty('--fx-cards-y');
    const thumb = card.querySelector('.thumb');
    if (thumb) {
      thumb.style.removeProperty('--fx-cards-tx');
      thumb.style.removeProperty('--fx-cards-ty');
    }
  };

  const clearAllVars = () => {
    for (const card of cards) clearCardVars(card);
  };

  const flush = () => {
    frame = 0;
    const ev = pendingEvent;
    pendingEvent = null;
    if (!ev) return;
    const card = ev.card;
    if (!card.isConnected) return;

    const rect = card.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    const x = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (ev.clientY - rect.top) / rect.height));
    card.style.setProperty('--fx-cards-x', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--fx-cards-y', `${(y * 100).toFixed(1)}%`);

    const thumb = card.querySelector('.thumb');
    if (!thumb) return;
    const tr = thumb.getBoundingClientRect();
    if (tr.width < 1 || tr.height < 1) return;
    const inside = ev.clientX >= tr.left && ev.clientX <= tr.right &&
      ev.clientY >= tr.top && ev.clientY <= tr.bottom;
    if (inside) {
      const nx = ((ev.clientX - tr.left) / tr.width) * 2 - 1;
      const ny = ((ev.clientY - tr.top) / tr.height) * 2 - 1;
      thumb.style.setProperty('--fx-cards-tx', `${(Math.max(-1, Math.min(1, nx)) * 4.5).toFixed(2)}px`);
      thumb.style.setProperty('--fx-cards-ty', `${(Math.max(-1, Math.min(1, ny)) * 3.0).toFixed(2)}px`);
    } else {
      thumb.style.removeProperty('--fx-cards-tx');
      thumb.style.removeProperty('--fx-cards-ty');
    }
  };

  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(flush);
  };

  const onPointerMove = (event) => {
    if (prefersReduce() || !hasFinePointer()) return;
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const target = event.target instanceof Element ? event.target : null;
    const card = target ? target.closest('.card') : null;
    if (!card) return;
    pendingEvent = { card, clientX: event.clientX, clientY: event.clientY };
    schedule();
  };

  const onPointerLeave = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const card = target ? target.closest('.card') : null;
    if (!card) return;
    // pointerout also fires when crossing between children inside the same card
    const to = event.relatedTarget;
    if (to instanceof Node && card.contains(to)) return;
    if (pendingEvent && pendingEvent.card === card) pendingEvent = null;
    clearCardVars(card);
  };

  const bindPointer = () => {
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerLeave, { passive: true });
  };

  const unbindPointer = () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerout', onPointerLeave);
    if (frame) {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    pendingEvent = null;
    clearAllVars();
  };

  /* ======================================================================
     3. Idle glint on the featured row — only while it is on screen
     ====================================================================== */

  let viewObserver = null;

  const startIdle = () => {
    if (!featured.length || !('IntersectionObserver' in window)) return;
    viewObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle(LIVE_CLASS, entry.isIntersecting);
      }
    }, { threshold: 0.05 });
    for (const card of featured) viewObserver.observe(card);
  };

  const stopIdle = () => {
    if (viewObserver) {
      viewObserver.disconnect();
      viewObserver = null;
    }
    for (const card of featured) card.classList.remove(LIVE_CLASS);
  };

  /* ======================================================================
     4. Enable / disable (init + live media query changes)
     ====================================================================== */

  let enabled = false;

  const enable = () => {
    if (enabled || prefersReduce() || !hasFinePointer()) return;
    enabled = true;
    buildLayers();
    if (!root.classList.contains(READY_CLASS)) root.classList.add(READY_CLASS);
    bindPointer();
    startIdle();
  };

  const disable = () => {
    if (enabled) {
      enabled = false;
      unbindPointer();
      stopIdle();
    }
    root.classList.remove(READY_CLASS);
    removeLayers();
  };

  const sync = () => {
    if (prefersReduce() || !hasFinePointer()) disable();
    else enable();
  };

  const bindMedia = (mq, handler) => {
    if (!mq) return;
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', handler);
    else if (typeof mq.addListener === 'function') mq.addListener(handler);
  };

  bindMedia(mqReduce, sync);
  bindMedia(mqFine, sync);
  sync();
})();
