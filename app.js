/* Page behaviour: page timeline, player, radio, sound. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const preview = root.hasAttribute('data-preview');       // inside the admin editor
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ---------- sound effects: only after a visitor acts ---------- */
  let soundOn = !still && store.get('sfx') !== 'off';
  const sounds = {};
  const sfx = (name, volume = .35) => {
    if (!soundOn || preview || !navigator.userActivation?.hasBeenActive) return;
    const a = sounds[name] || (sounds[name] = new Audio(`assets/anim/sfx/${name}.mp3`));
    a.volume = volume; a.currentTime = 0;
    a.play().catch(() => {});
  };
  const soundBtn = $('[data-sound]');
  if (soundBtn) {
    const paint = () => { soundBtn.textContent = `Sound effects ${soundOn ? 'on' : 'off'}`; soundBtn.setAttribute('aria-pressed', String(soundOn)); };
    soundBtn.addEventListener('click', () => { soundOn = !soundOn; store.set('sfx', soundOn ? 'on' : 'off'); paint(); sfx('chime'); });
    paint();
  }

  /* YouTube has no full-size thumbnail for some videos: fall back to the standard one */
  $$('img[src*="img.youtube.com"]').forEach((img) => {
    const fallback = () => { if (img.src.includes('maxresdefault')) img.src = img.src.replace('maxresdefault', 'hqdefault'); else img.style.visibility = 'hidden'; };
    img.addEventListener('error', fallback);
    img.addEventListener('load', () => { if (img.naturalWidth === 120) fallback(); });
    if (img.complete && img.src && (img.naturalWidth === 0 || img.naturalWidth === 120)) fallback();
  });

  /* ---------- holiday countdown ---------- */
  const chip = $('[data-countdown]');
  if (chip && root.classList.contains('holiday')) {
    const now = new Date();
    const year = Number(root.dataset.seasonYear);
    const days = Math.round((new Date(year, 11, 25) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    let text = `Winter ${year} holiday edition`;
    if (now.getMonth() === 11 && days > 1) text = `${days} days until Christmas`;
    else if (now.getMonth() === 11 && days === 1) text = 'Christmas is tomorrow';
    else if (days === 0) text = 'Merry Christmas';
    else if (now.getMonth() === 11 && now.getDate() === 31) text = 'Happy New Year’s Eve';
    else if (now.getMonth() === 0 && now.getDate() <= 15) text = 'Happy New Year';
    chip.textContent = text;
  }

  const hello = $('[data-hello]');
  if (hello) {
    const hour = new Date().getHours();
    hello.textContent = `${hour < 5 ? 'Up late?' : hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.'} Welcome in, glad you’re here.`;
  }

  /* ---------- the page is a timeline: every section is a clip, scrolling moves the playhead ---------- */
  const bar = $('[data-scrub]'), playhead = $('[data-playhead]'), code = $('[data-timecode]'), nowName = $('[data-now]');
  const links = $$('a', bar).filter((a) => getComputedStyle(a).display !== 'none').map((a) => ({ a, target: document.getElementById(a.getAttribute('href').slice(1)) })).filter((l) => l.target);
  const max = () => Math.max(1, root.scrollHeight - innerHeight);
  const Timeline = window.Timeline = { x: 0, speed: 0, bar };
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  let active = null;
  const sizeClips = () => {
    const tops = links.map((l) => l.target.getBoundingClientRect().top + scrollY);
    links.forEach((l, i) => { l.a.style.flexGrow = String(Math.max(1, (i + 1 < links.length ? tops[i + 1] : root.scrollHeight) - (i ? tops[i] : 0))); });
  };
  const place = () => {
    const p = clamp(scrollY / max(), 0, 1);
    Timeline.x = p;
    playhead.style.left = `${p * 100}%`;
    const s = p * 60;                                    // the whole page is a one minute edit
    code.textContent = `${pad(s / 60)}:${pad(s % 60)}:${pad((s % 1) * 24)}`;
    let found = links[0];
    links.forEach((l) => { if (l.target.getBoundingClientRect().top <= innerHeight * .4) found = l; });
    if (p > .995) found = links.at(-1);
    if (found && found.a !== active) {
      active?.removeAttribute('aria-current');
      active = found.a; active.setAttribute('aria-current', 'true');
      nowName.textContent = active.textContent;
    }
  };
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; place(); }); } }, { passive: true });
  new ResizeObserver(() => { sizeClips(); place(); }).observe(document.body);
  sizeClips(); place();

  /* grab it anywhere and scrub the site */
  let grab = null;
  const scrub = (x) => { const r = bar.getBoundingClientRect(); scrollTo({ top: clamp((x - r.left) / r.width, 0, 1) * max(), behavior: 'instant' }); };
  bar.addEventListener('pointerdown', (e) => { if (!e.button) grab = { x: e.clientX, id: e.pointerId, moved: false }; });
  bar.addEventListener('pointermove', (e) => {
    if (!grab) return;
    if (!grab.moved && Math.abs(e.clientX - grab.x) > 4) { grab.moved = true; bar.setPointerCapture(grab.id); bar.classList.add('is-scrubbing'); }
    if (grab.moved) scrub(e.clientX);
  });
  const letGo = () => { if (grab?.moved) { bar.classList.remove('is-scrubbing'); bar.dataset.dragged = '1'; setTimeout(() => { delete bar.dataset.dragged; }, 0); } grab = null; };
  bar.addEventListener('pointerup', letGo); bar.addEventListener('pointercancel', letGo);
  bar.addEventListener('dragstart', (e) => e.preventDefault());
  bar.addEventListener('click', (e) => { if (bar.dataset.dragged) { e.preventDefault(); return; } if (e.target.closest('a')) sfx('click', .25); });
  if (preview) document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#')) document.getElementById(href.slice(1))?.scrollIntoView();
  });

  /* audio track: a drawn waveform that becomes the real spectrum while the radio plays */
  const wave = $('[data-wave]'), pen = wave?.getContext('2d');
  if (pen) {
    let w = 0, h = 0, seed = [], flow = 0, drawn = '';
    const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); w = wave.clientWidth; h = wave.clientHeight; wave.width = w * d; wave.height = h * d; pen.setTransform(d, 0, 0, d, 0, 0); seed = Array.from({ length: Math.ceil(w / 4) }, (_, i) => .25 + Math.abs(Math.sin(i * 1.7) * Math.sin(i * .23) + Math.sin(i * .071) * .4) * .7); drawn = ''; };
    new ResizeObserver(fit).observe(wave); fit();
    const paint = (now) => {
      const m = window.Music?.on ? window.Music : null;
      const key = m ? '' : `${Timeline.x.toFixed(4)}${w}`;
      if (m || key !== drawn) {
        drawn = key; flow = now / 1000;
        pen.clearRect(0, 0, w, h);
        seed.forEach((s, i) => {
          const p = i / seed.length;
          const size = m ? clamp(.12 + m.bands[Math.floor(Math.abs(((p * 3 + flow * .06) % 2) - 1) * 7.99)] * (.5 + s), .1, 1) : s;
          pen.fillStyle = p <= Timeline.x ? '#7EF0CB' : 'rgba(126, 240, 203, .32)';
          const tall = Math.max(1.5, size * h * .92);
          pen.fillRect(i * 4, (h - tall) / 2, 2.4, tall);
        });
      }
      if (!still) requestAnimationFrame(paint);
    };
    paint(0);
    if (still) addEventListener('scroll', () => paint(0), { passive: true });
  }

  /* ---------- numbers count up ---------- */
  const count = (el) => {
    const m = el.textContent.match(/^(\D*)(\d+)(.*)$/);
    if (!m || still) return;
    const [, pre, num, post] = m;
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / 1400, 0, 1);
      el.textContent = pre + Math.round(Number(num) * (1 - (1 - p) ** 4)) + post;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (!still && !preview) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { count(e.target); io.unobserve(e.target); } }));
    $$('[data-count]').forEach((el) => io.observe(el));
  }

  /* ---------- hover a clip to play it, with a word that says what a click does ---------- */
  if (fine) {
    const hint = $('[data-hint]');
    if (!still && hint) addEventListener('pointermove', (e) => {
      const t = e.target.closest?.('[data-youtube], .thumb[data-video], [data-image], .on-gem');
      const word = !t ? '' : t.matches('[data-image]') ? 'View' : t.matches('.on-gem') ? 'Cut' : 'Play';
      if (word) hint.textContent = word;
      hint.classList.toggle('is-on', Boolean(word));
      hint.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    }, { passive: true });
    if (!still && !saveData) $$('.thumb[data-video]').forEach((thumb) => {
      let video;
      thumb.addEventListener('pointerenter', () => {
        if (!video) {
          video = document.createElement('video');
          video.muted = true; video.loop = true; video.playsInline = true; video.src = thumb.dataset.preview || thumb.dataset.video;
          video.setAttribute('aria-hidden', 'true');
          video.addEventListener('playing', () => video.classList.add('is-ready'));
          $('.play', thumb).before(video);
        }
        video.play().catch(() => {});
      });
      thumb.addEventListener('pointerleave', () => { video?.pause(); video?.classList.remove('is-ready'); });
    });
    $$('.btn').forEach((b) => b.addEventListener('pointerenter', () => sfx('hover', .1)));
  }

  /* ---------- moving strip: runs with the scroll ---------- */
  if (!still) $$('[data-ticker]').forEach((track) => {
    let x = 0, speed = 40, last = performance.now(), lastY = scrollY, onScreen = true;
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(track.parentElement);
    const step = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const push = clamp((scrollY - lastY) / Math.max(dt, .001) * .3, -700, 700); lastY = scrollY;
      speed += ((window.Music?.on ? 40 + window.Music.bass * 220 : 40) + push - speed) * .07;
      const run = track.firstElementChild.offsetWidth;
      if (onScreen && run) { x = (((x + speed * dt) % run) + run) % run; track.style.transform = `translate3d(${-x}px,0,0)`; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* ---------- before / after ---------- */
  $$('[data-compare]').forEach((box) => {
    $('input', box).addEventListener('input', (e) => box.style.setProperty('--cut', `${e.target.value}%`));
  });

  /* ---------- copy email ---------- */
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const label = $('[data-copy-label]', btn);
    try { await navigator.clipboard.writeText(btn.dataset.copy); label.textContent = 'Email copied'; sfx('chime'); }
    catch { label.textContent = `Copy this: ${btn.dataset.copy}`; }
    setTimeout(() => { label.textContent = 'Copy email'; }, 2400);
  }));

  /* ---------- player: grows out of the thumbnail you clicked ---------- */
  const box = $('.lightbox');
  if (box?.showModal) {
    const stage = $('[data-stage]', box);
    let origin = null, closing = false;
    const flight = () => {
      const a = origin.getBoundingClientRect(), b = box.getBoundingClientRect();
      return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`;
    };
    const open = (el) => {
      origin = el;
      let media;
      if (el.dataset.youtube) {
        media = document.createElement('iframe');
        media.src = `https://www.youtube-nocookie.com/embed/${el.dataset.youtube}?autoplay=1&rel=0`;
        media.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        media.allowFullscreen = true;
      } else if (el.dataset.video) {
        media = document.createElement('video');
        media.src = el.dataset.video; media.controls = true; media.autoplay = true; media.playsInline = true;
      } else {
        media = document.createElement('img');
        media.src = el.dataset.image; media.alt = $('img', el)?.alt || '';
      }
      const title = el.getAttribute('aria-label').replace(/^(Play|Enlarge) /, '');
      media.title = title;
      $('#lightbox-title', box).textContent = title;
      stage.replaceChildren(media);
      $('[data-radio] audio')?.pause();
      box.showModal();
      sfx('whoosh', .25);
      if (!still) box.animate([{ transform: flight(), opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 550, easing: 'cubic-bezier(.16,1,.3,1)' });
    };
    const close = () => {
      if (closing || !box.open) return;
      closing = true;
      const done = () => { stage.replaceChildren(); box.close(); origin?.focus({ preventScroll: true }); closing = false; };
      if (still) return done();
      box.animate([{ transform: 'none', opacity: 1 }, { transform: flight(), opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.77,0,.18,1)' }).finished.then(done, done);
    };
    document.addEventListener('click', (e) => { const el = e.target.closest('[data-youtube], [data-video].thumb, [data-image]'); if (el) open(el); });
    $('[data-close]', box).addEventListener('click', close);
    box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
  }

  /* ---------- radio ---------- */
  const radio = $('[data-radio]');
  let tracks = [];
  try { tracks = JSON.parse($('#tracks').textContent); } catch { /* no radio */ }
  if (radio && tracks.length) {
    radio.hidden = false;
    const audio = $('audio', radio), panel = $('#radio-panel'), tog = $('.radio-toggle', radio), play = $('[data-radio-play]', radio);
    const vol = $('[data-radio-volume]', radio);
    let i = 0;
    const load = () => {
      $('[data-radio-title]', radio).textContent = tracks[i].title;
      $('[data-radio-artist]', radio).textContent = tracks[i].artist;
      audio.src = tracks[i].src;
    };
    const paint = () => { play.textContent = audio.paused ? 'Play' : 'Pause'; radio.classList.toggle('is-playing', !audio.paused); };
    const next = (keep) => { i = (i + 1) % tracks.length; load(); if (keep) audio.play().catch(paint); paint(); };
    load(); audio.volume = vol.value / 100;
    tog.addEventListener('click', () => { panel.hidden = !panel.hidden; tog.setAttribute('aria-expanded', String(!panel.hidden)); });
    play.addEventListener('click', () => (audio.paused ? audio.play().catch(paint) : audio.pause()));
    $('[data-radio-next]', radio).addEventListener('click', () => next(!audio.paused));
    vol.addEventListener('input', () => { audio.volume = vol.value / 100; });
    ['play', 'pause', 'error'].forEach((ev) => audio.addEventListener(ev, paint));
    audio.addEventListener('ended', () => next(true));
    audio.addEventListener('timeupdate', () => { $('[data-radio-progress]', radio).style.width = `${audio.duration ? (audio.currentTime / audio.duration) * 100 : 0}%`; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; tog.setAttribute('aria-expanded', 'false'); tog.focus(); } });
  }
})();
