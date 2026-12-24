/* ==========================================================================
   fx-stage.js — Stage transitions + sound
   Pixabay whoosh SFX (assets/anim/sfx/whoosh.mp3) on lightbox open and close.
   Open: click on a [data-youtube] / [data-video] trigger (volume 0.24).
   Close: main.js adds .is-closing for the close button, backdrop and Escape;
   watching that class plays a softer whoosh (0.14) with no extra key handler.
   Silent under prefers-reduced-motion, missing files or blocked playback.
   ========================================================================== */

(() => {
  'use strict';

  const lightbox = document.getElementById('lightbox');
  if (!lightbox) return;

  const SFX_VOLUME_OPEN = 0.24;
  const SFX_VOLUME_CLOSE = 0.14;
  const SFX_MAX_LIFE_MS = 4000;

  // fresh Audio per play, held until ended so rapid sounds never cut each other off
  const voices = new Set();

  const release = (voice) => {
    voices.delete(voice);
  };

  const stopVoices = () => {
    voices.forEach((voice) => {
      try { voice.pause(); } catch { /* element already torn down */ }
    });
    voices.clear();
  };

  const motionQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let soundEnabled = !(motionQuery && motionQuery.matches);

  const syncMotion = (event) => {
    soundEnabled = !event.matches;
    if (event.matches) stopVoices();
  };
  if (motionQuery) {
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', syncMotion);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(syncMotion);
    }
  }

  // resolve sfx/ relative to this script so sub-path deploys and ?v= both work
  const resolveSfxUrl = (file) => {
    try {
      const script = document.currentScript
        || document.querySelector('script[src*="fx-stage.js"]');
      const base = script && script.src
        ? script.src
        : new URL('assets/anim/fx-stage.js', document.baseURI).href;
      return new URL(`sfx/${file}`, base).href;
    } catch {
      return `assets/anim/sfx/${file}`;
    }
  };

  const WHOOSH_URL = resolveSfxUrl('whoosh.mp3');

  const playWhoosh = (volume) => {
    if (!soundEnabled) return;
    try {
      const voice = new Audio(WHOOSH_URL);
      voice.preload = 'auto';
      voice.volume = volume;
      voices.add(voice);

      const finish = () => release(voice);
      voice.addEventListener('ended', finish, { once: true });
      voice.addEventListener('error', finish, { once: true });

      const attempt = voice.play();
      if (attempt && typeof attempt.then === 'function') {
        attempt.then(() => {}).catch(finish);
      }
      setTimeout(finish, SFX_MAX_LIFE_MS);
    } catch {
      /* audio unavailable or blocked — stay silent */
    }
  };

  // opening: thumbnails carry data-youtube / data-video; main.js opens the dialog
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('[data-youtube], [data-video]')) {
      playWhoosh(SFX_VOLUME_OPEN);
    }
  }, { passive: true });

  // closing: observe the is-closing class main.js toggles (close button,
  // backdrop click, Escape). MutationObserver runs in the same task as the
  // click, so the play() call stays inside the user gesture.
  const armCloseSound = () => {
    if (typeof MutationObserver !== 'function') {
      const closeBtn = lightbox.querySelector('.lightbox-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => playWhoosh(SFX_VOLUME_CLOSE), { passive: true });
      }
      return;
    }

    let wasClosing = lightbox.classList.contains('is-closing');
    const observer = new MutationObserver(() => {
      const closing = lightbox.classList.contains('is-closing');
      if (closing && !wasClosing) playWhoosh(SFX_VOLUME_CLOSE);
      wasClosing = closing;
    });
    observer.observe(lightbox, { attributes: true, attributeFilter: ['class'] });
  };

  armCloseSound();
})();
