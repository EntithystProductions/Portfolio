/* Listens to the radio so the rest of the page can move with it.
   window.Music = { on, level, bass, bands[8] } plus a "music:beat" event.
   If the browser or the audio host will not allow analysis, a steady pulse stands in. */
(() => {
  'use strict';
  const radio = document.querySelector('[data-radio]');
  const audio = radio?.querySelector('audio');
  const Music = window.Music = { on: false, level: 0, bass: 0, bands: new Array(8).fill(0), real: false };
  if (!audio || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  audio.crossOrigin = 'anonymous';                 // needed to read the samples
  audio.addEventListener('error', () => {          // host refused: play it the plain way
    if (!audio.hasAttribute('crossorigin') || context?.source) return;
    const src = audio.getAttribute('src');
    audio.removeAttribute('crossorigin');
    audio.src = src;
    if (wanted) audio.play().catch(() => {});
  });

  let context, analyser, data, wanted = false;
  radio.querySelector('[data-radio-play]')?.addEventListener('click', () => {
    wanted = audio.paused;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!context && Ctx) context = { ac: new Ctx(), source: null };
    context?.ac.resume().catch(() => {});
  });

  const connect = () => {
    if (!context || context.source || !audio.hasAttribute('crossorigin') || context.ac.state !== 'running') return;
    try {
      context.source = context.ac.createMediaElementSource(audio);
      analyser = context.ac.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = .72;
      data = new Uint8Array(analyser.frequencyBinCount);
      context.source.connect(analyser);
      analyser.connect(context.ac.destination);
    } catch { analyser = null; }
  };

  const bars = [...radio.querySelectorAll('.eq i')];
  const dock = document.querySelector('.radio-toggle');
  const EDGES = [0, 2, 4, 7, 11, 17, 26, 40, 64];
  let average = 0, lastBeat = 0, silent = 0, running = false;

  const frame = (now) => {
    if (audio.paused) {
      running = false; Music.on = false;
      document.documentElement.classList.remove('is-live');
      bars.forEach((b) => { b.style.height = ''; });
      if (dock) dock.style.boxShadow = '';
      return;
    }
    connect();
    let heard = 0;
    if (analyser) {
      analyser.getByteFrequencyData(data);
      for (let i = 0; i < 8; i += 1) {
        let sum = 0;
        for (let k = EDGES[i]; k < EDGES[i + 1]; k += 1) sum += data[k];
        Music.bands[i] = Math.min(1, (sum / (EDGES[i + 1] - EDGES[i]) / 255) ** 1.6 * 1.25);
        heard += sum;
      }
    }
    silent = heard ? 0 : silent + 1;
    Music.real = Boolean(analyser) && silent < 90;
    if (!Music.real) {
      const phase = (now % 520) / 520;
      for (let i = 0; i < 8; i += 1) Music.bands[i] = Math.max(0, (i < 3 ? 1 - phase * 1.6 : .5 + .35 * Math.sin(now / 170 + i)));
    }
    Music.bass = (Music.bands[0] + Music.bands[1]) / 2;
    Music.level = Music.bands.reduce((a, b) => a + b, 0) / 8;
    if (Music.bass > Math.max(.3, average * 1.18) && now - lastBeat > 280) {
      lastBeat = now;
      dispatchEvent(new CustomEvent('music:beat', { detail: Math.min(1, Music.bass) }));
    }
    average += (Music.bass - average) * .06;
    bars.forEach((b, i) => { b.style.height = `${3 + Music.bands[i] * 15}px`; });
    if (dock) dock.style.boxShadow = `0 0 ${10 + Music.bass * 34}px ${Music.bass * 5}px rgba(197, 140, 255, .65)`;
    requestAnimationFrame(frame);
  };

  audio.addEventListener('playing', () => {
    Music.on = true;
    document.documentElement.classList.add('is-live');
    if (!running) { running = true; requestAnimationFrame(frame); }
  });
})();
