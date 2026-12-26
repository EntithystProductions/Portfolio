/* Page behaviour: intro, navigation, timeline editor, motion, player, radio, sound. */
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

  /* ---------- intro, once per browser session ---------- */
  const intro = $('#intro');
  let seen = false;
  try { seen = sessionStorage.getItem('intro') === '1'; sessionStorage.setItem('intro', '1'); } catch { /* ignore */ }
  if (intro && !seen && !still && !preview && !location.hash) {
    root.classList.add('show-intro');
    const behind = $$('body > :not(.intro):not(script)');
    behind.forEach((el) => { el.inert = true; });
    const end = () => { behind.forEach((el) => { el.inert = false; }); intro.remove(); root.style.setProperty('--delay', '0s'); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); end(); } };
    intro.addEventListener('click', end);
    intro.addEventListener('animationend', (e) => { if (e.animationName === 'introOut') end(); });
    document.addEventListener('keydown', onKey);
    $('.intro-skip', intro).focus({ preventScroll: true });
  } else intro?.remove();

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

  /* ---------- navigation ---------- */
  const nav = $('#nav');
  const toggle = $('.nav-toggle');
  const setNav = (open) => { nav.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
  toggle?.addEventListener('click', () => setNav(!nav.classList.contains('is-open')));
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) setNav(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setNav(false); toggle.focus(); } });
  if (preview) document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#')) document.getElementById(href.slice(1))?.scrollIntoView();
  });

  const links = $$('a', nav).map((a) => ({ a, target: document.getElementById(a.getAttribute('href').slice(1)) })).filter((l) => l.target);
  const pill = $('.nav-pill');
  let active = null;
  const movePill = (a) => {
    if (!pill) return;
    pill.style.opacity = a ? '1' : '0';
    if (a) { pill.style.width = `${a.offsetWidth}px`; pill.style.transform = `translateX(${a.offsetLeft}px)`; }
  };
  links.forEach(({ a }) => { a.addEventListener('pointerenter', () => movePill(a)); a.addEventListener('focus', () => movePill(a)); });
  nav?.addEventListener('pointerleave', () => movePill(active));

  /* ---------- scroll progress + active section ---------- */
  const bar = $('[data-progress]');
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? clamp(scrollY / max, 0, 1) : 0})`;
    let current = null;
    links.forEach((l) => { if (l.target.getBoundingClientRect().top <= innerHeight * .4) current = l.a; });
    if (max > 0 && scrollY >= max - 2 && links.length) current = links.at(-1).a;
    if (current !== active) {
      active?.classList.remove('is-active'); active?.removeAttribute('aria-current');
      current?.classList.add('is-active'); current?.setAttribute('aria-current', 'true');
      active = current; movePill(active);
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', () => { onScroll(); movePill(active); });
  onScroll();

  /* ---------- scroll reveals + counting numbers ---------- */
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
  if (!still && !preview && 'IntersectionObserver' in window) {
    root.classList.add('motion');
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--stagger', `${Math.min(n++ * .09, .5)}s`);
        e.target.classList.add('is-in');
        $$('[data-count]', e.target).forEach(count);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('[data-reveal]').forEach((el) => {
      io.observe(el);
      // drop the reveal afterwards so hover tilt owns the element again
      el.addEventListener('animationend', (e) => { if (e.target === el) el.removeAttribute('data-reveal'); });
    });
  }

  /* ---------- pointer effects ---------- */
  if (fine && !still) {
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--rx', `${((.5 - y) * 6).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${((x - .5) * 7).toFixed(2)}deg`);
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      });
      card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
    });
    $$('.btn').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--mx', `${e.clientX - r.left}px`);
        btn.style.setProperty('--my', `${e.clientY - r.top}px`);
        btn.style.translate = `${(e.clientX - r.left - r.width / 2) * .12}px ${(e.clientY - r.top - r.height / 2) * .22}px`;
      });
      btn.addEventListener('pointerenter', () => sfx('hover', .12));
      btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
    });
    /* hover a clip card to play it, muted */
    if (!saveData) $$('.thumb[data-video]').forEach((thumb) => {
      let video;
      thumb.addEventListener('pointerenter', () => {
        if (!video) {
          video = document.createElement('video');
          video.muted = true; video.loop = true; video.playsInline = true; video.src = thumb.dataset.video;
          video.setAttribute('aria-hidden', 'true');
          video.addEventListener('playing', () => video.classList.add('is-ready'));
          $('.play', thumb).before(video);
        }
        video.play().catch(() => {});
      });
      thumb.addEventListener('pointerleave', () => { video?.pause(); video?.classList.remove('is-ready'); });
    });
  }

  /* ---------- ticker speeds up with scrolling ---------- */
  if (!still) $$('[data-ticker]').forEach((track) => {
    let x = 0, speed = 40, last = performance.now(), lastY = scrollY, onScreen = true;
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(track);
    const step = (now) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const boost = Math.min(500, Math.abs(scrollY - lastY) / Math.max(dt, .001) * .25); lastY = scrollY;
      speed += (40 + boost + (window.Music?.on ? window.Music.bass * 220 : 0) - speed) * .06;
      const run = track.firstElementChild.offsetWidth;
      if (onScreen && run) { x = (x + speed * dt) % run; track.style.transform = `translate3d(${-x}px,0,0)`; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* ---------- hero timeline editor ---------- */
  const editor = $('[data-editor]');
  if (editor) {
    const video = $('[data-monitor]', editor);
    const clips = $$('[data-clip]', editor);
    const timeline = $('[data-timeline]', editor);
    const head = $('[data-playhead]', editor);
    const playBtn = $('[data-play]', editor);
    const code = $('[data-timecode]', editor);
    const name = $('[data-clip-name]', editor);
    const wave = $('[data-wave]', editor);
    for (let i = 0; i < 96; i += 1) {
      const b = document.createElement('i');
      b.style.setProperty('--h', `${18 + Math.abs(Math.sin(i * 1.7) * Math.sin(i * .31)) * 78}%`);
      wave.appendChild(b);
    }
    const bars = [...wave.children];
    const SECONDS = 6;                       // screen time each clip gets on the timeline
    const total = clips.length * SECONDS;
    let pos = 0, playing = false, current = -1, last = 0, visible = true;

    const pad = (n) => String(n).padStart(2, '0');
    const load = (i) => {
      if (i === current) return;
      const clip = clips[i];
      current = i;
      clips.forEach((c, n) => c.classList.toggle('is-on', n === i));
      name.textContent = clip.dataset.name;
      video.poster = clip.dataset.poster;
      if (clip.dataset.src) { video.src = clip.dataset.src; video.load(); }
      else { video.removeAttribute('src'); video.load(); }
      if (!still) { video.classList.remove('is-cutting'); void video.offsetWidth; video.classList.add('is-cutting'); }
    };
    const paint = () => {
      const p = total ? pos / total : 0;
      head.style.left = `${p * 100}%`;
      head.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      head.setAttribute('aria-valuetext', `${clips[current]?.dataset.name || ''}, ${Math.floor(pos)} of ${total} seconds`);
      code.textContent = `${pad(Math.floor(pos / 60))}:${pad(Math.floor(pos % 60))}:${pad(Math.floor((pos % 1) * 24))}`;
      const at = p * bars.length;
      bars.forEach((b, i) => { b.classList.toggle('is-past', i <= at); b.classList.toggle('is-near', Math.abs(i - at) < 3); });
    };
    const local = () => (video.duration ? (pos % SECONDS) % video.duration : pos % SECONDS);
    const seek = (to) => {
      pos = clamp(to, 0, total - .001);
      load(Math.floor(pos / SECONDS));
      const go = () => { if (video.readyState && !video.seeking) video.currentTime = local(); };
      if (video.readyState) go(); else video.addEventListener('loadedmetadata', go, { once: true });
      if (playing) video.play().catch(() => {});
      paint();
    };
    const tick = (now) => {
      if (!playing) return;
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (visible && !document.hidden) {
        pos = (pos + dt) % total;
        const i = Math.floor(pos / SECONDS);
        if (i !== current) seek(pos);
        if (video.paused && video.src) video.play().catch(() => {});
        paint();
      } else video.pause();
      requestAnimationFrame(tick);
    };
    const setPlaying = (on) => {
      playing = on;
      playBtn.setAttribute('aria-pressed', String(on));
      $('.visually-hidden', playBtn).textContent = on ? 'Pause timeline' : 'Play timeline';
      if (on) { video.preload = 'auto'; last = performance.now(); seek(pos); requestAnimationFrame(tick); }
      else video.pause();
    };

    load(0); paint();
    playBtn.addEventListener('click', () => { sfx('click'); setPlaying(!playing); });
    const fromPointer = (e) => { const r = timeline.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * total); };
    let dragging = false, resume = false;
    timeline.addEventListener('pointerdown', (e) => {
      dragging = true; resume = playing; setPlaying(false); video.preload = 'auto';
      timeline.setPointerCapture(e.pointerId); fromPointer(e);
    });
    timeline.addEventListener('pointermove', (e) => { if (dragging) fromPointer(e); });
    const drop = () => { if (!dragging) return; dragging = false; if (resume) setPlaying(true); };
    timeline.addEventListener('pointerup', drop);
    timeline.addEventListener('pointercancel', drop);
    clips.forEach((c, i) => c.addEventListener('click', (e) => { if (e.detail === 0) seek(i * SECONDS); }));  // keyboard
    head.addEventListener('keydown', (e) => {
      const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -SECONDS, PageUp: SECONDS, Home: -total, End: total };
      if (!(e.key in steps)) return;
      e.preventDefault(); setPlaying(false); seek(pos + steps[e.key]);
    });
    video.addEventListener('seeked', () => { if (!playing && Math.abs(video.currentTime - local()) > .15) video.currentTime = local(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(editor);
    if (!still && !saveData && !preview && innerWidth > 820) setTimeout(() => setPlaying(true), 1800);
  }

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
