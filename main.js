/* ==========================================================================
   COLD OPEN — Entithyst Productions portfolio behaviour
   Christmas lights, depth snow, reveals, lightbox, ambient radio.
   No autoplay. No gating.
   ========================================================================== */

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMediaChange = (mql, handler) => {
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', handler);
    else if (typeof mql.addListener === 'function') mql.addListener(handler);
  };

  /* ======================================================================
     1. Christmas lights — SVG bulbs on a sagging wire
     ====================================================================== */

  const BULB_COLORS = [
    { name: 'rose',   hex: '#FF6F8B' },
    { name: 'amber',  hex: '#FFC46B' },
    { name: 'mint',   hex: '#6EE7C7' },
    { name: 'violet', hex: '#A98CFF' }
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  let lightUid = 0;
  const lightsSize = new WeakMap();

  const buildLights = (host) => {
    const rawWidth = Math.round(host.clientWidth);
    if (!host.isConnected || rawWidth < 1) return;

    const width = Math.max(120, rawWidth);
    const height = Math.max(18, Math.round(host.clientHeight));

    // skip the rebuild (and the bulb animation restart) when nothing resized
    const size = `${width}x${height}`;
    if (lightsSize.get(host) === size) return;
    lightsSize.set(host, size);
    lightUid += 1;
    const uid = lightUid;

    const period = 168;                       // distance between wire anchors
    const sag = Math.min(9, height * 0.34);   // how far the wire drops
    const baseY = 4;
    const bulbStep = 42;

    const wireY = (x) => {
      const t = ((x % period) + period) % period / period;
      return baseY + sag * Math.pow(Math.sin(Math.PI * t), 1.35);
    };

    // build the wire path
    let d = '';
    for (let x = 0; x <= width; x += 4) {
      d += (x === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + wireY(x).toFixed(2);
    }

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    // gradients: one soft radial per colour
    const defs = document.createElementNS(SVG_NS, 'defs');
    BULB_COLORS.forEach((c) => {
      const g = document.createElementNS(SVG_NS, 'radialGradient');
      g.setAttribute('id', `lg-${c.name}-${uid}`);
      g.innerHTML =
        `<stop offset="0%" stop-color="${c.hex}" stop-opacity=".95"/>` +
        `<stop offset="42%" stop-color="${c.hex}" stop-opacity=".42"/>` +
        `<stop offset="100%" stop-color="${c.hex}" stop-opacity="0"/>`;
      defs.appendChild(g);
    });
    svg.appendChild(defs);

    const wire = document.createElementNS(SVG_NS, 'path');
    wire.setAttribute('d', d);
    wire.setAttribute('class', 'wire');
    svg.appendChild(wire);

    // bulbs sit at the bottom of each sag
    let index = 0;
    for (let x = bulbStep / 2; x < width - 6; x += bulbStep) {
      const y = wireY(x);
      const slope = (wireY(x + 3) - wireY(x - 3)) / 6;
      const angle = Math.atan(slope) * (180 / Math.PI);
      const colour = BULB_COLORS[index % BULB_COLORS.length];
      const delay = ((index * 0.47) % 3.6).toFixed(2);

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'bulb');
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`);

      const glow = document.createElementNS(SVG_NS, 'circle');
      glow.setAttribute('class', 'glow');
      glow.setAttribute('cx', '0');
      glow.setAttribute('cy', '8');
      glow.setAttribute('r', '12');
      glow.setAttribute('fill', `url(#lg-${colour.name}-${uid})`);
      glow.style.setProperty('--d', `${delay}s`);

      const socket = document.createElementNS(SVG_NS, 'rect');
      socket.setAttribute('class', 'socket');
      socket.setAttribute('x', '-2.1');
      socket.setAttribute('y', '-1.2');
      socket.setAttribute('width', '4.2');
      socket.setAttribute('height', '4.4');
      socket.setAttribute('rx', '1.4');

      const glass = document.createElementNS(SVG_NS, 'rect');
      glass.setAttribute('class', 'glass');
      glass.setAttribute('x', '-2.9');
      glass.setAttribute('y', '2.8');
      glass.setAttribute('width', '5.8');
      glass.setAttribute('height', '8.6');
      glass.setAttribute('rx', '2.9');
      glass.setAttribute('fill', colour.hex);
      glass.style.setProperty('--d', `${delay}s`);

      const shine = document.createElementNS(SVG_NS, 'ellipse');
      shine.setAttribute('cx', '-1');
      shine.setAttribute('cy', '5.4');
      shine.setAttribute('rx', '1.1');
      shine.setAttribute('ry', '1.6');
      shine.setAttribute('fill', 'rgba(255,255,255,.55)');

      g.append(glow, socket, glass, shine);
      svg.appendChild(g);
      index += 1;
    }

    host.replaceChildren(svg);
  };

  const lightHosts = [...document.querySelectorAll('[data-lights]')];
  if (lightHosts.length) {
    const renderAll = () => lightHosts.forEach(buildLights);
    renderAll();

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderAll, 200);
    });

    // the header lights change width when the scrollbar appears
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(renderAll).catch(() => {});
    }
  }

  /* ======================================================================
     2a. Settled snow — a bank that breaks the panel's straight top edge
     ====================================================================== */

  const capHosts = [...document.querySelectorAll('.card, .suite, .contact-card')];
  const caps = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const smooth = (t) => t * t * (3 - 2 * t);

  let capsSignature = '';

  const buildCaps = () => {
    const hosts = capHosts.filter((host) => host.isConnected);
    // nothing to regenerate when every panel kept its width
    const signature = hosts.map((host) => Math.round(host.clientWidth)).join(',');
    if (signature === capsSignature) return;
    capsSignature = signature;
    caps.length = 0;

    hosts.forEach((host, index) => {
      [...host.children].forEach((child) => {
        if (child.classList.contains('snowcap')) child.remove();
      });

      const w = Math.round(host.clientWidth);
      if (w < 60) return;

      const EDGE = 26;          // where the panel's top edge sits inside the svg
      const H = 60;
      const unit = Math.min(1.35, Math.max(0.62, w / 520));

      // where the snow gathers — two or three drifts, bare edge between them
      const drifts = [];
      const driftCount = Math.round(rnd(2, 3.4));
      for (let i = 0; i < driftCount; i += 1) {
        drifts.push({
          c: rnd(0.06, 0.94) * w,
          s: rnd(0.10, 0.22) * w,
          a: rnd(0.55, 1)
        });
      }
      const presence = (x) => {
        let p = 0;
        for (const d of drifts) {
          const t = (x - d.c) / d.s;
          p += d.a * Math.exp(-t * t);
        }
        return smooth(Math.min(1, Math.max(0, (p - 0.22) / 0.32)));
      };

      // panels with a thumbnail carry a full bank; dark panels get a thin
      // frost crust instead
      const fullBank = Boolean(host.querySelector('.thumb'));

      // the bank is a union of soft blobs, not a drawn outline — that is what
      // keeps it from reading as torn paper. It starts inside the corner radius
      // so it never pokes out past the rounded edge.
      const blobs = [];
      let bx = rnd(9, 15);
      while (bx < w - 9) {
        const p = presence(bx);
        const edgeFade = smooth(Math.min(1, Math.min(bx - 6, w - 6 - bx) / 16));

        if (fullBank) {
          const r = Math.min(5.6,
            (2.2 + Math.random() * 3.2) * unit * (0.55 + p * 1.0)
            * (0.35 + edgeFade * 0.65));
          if (r > 1.2) {
            blobs.push({ x: bx, y: EDGE - r * rnd(0.14, 0.6), r });
            bx += Math.max(1.8, r * rnd(0.5, 0.95));
          } else {
            bx += Math.max(1.8, r * 0.8);
          }
        } else {
          // the crust never shrinks below overlap size, so a drift reads as
          // one continuous ridge instead of a row of beads
          const r = (1.5 + 1.4 * p) * Math.sqrt(unit) * rnd(0.88, 1.12)
            * (0.66 + edgeFade * 0.34);
          if (p > 0.03) {
            blobs.push({
              x: bx,
              y: EDGE - r * rnd(0.18, 0.55) * (0.6 + 0.4 * p),
              r
            });
            bx += Math.max(0.8, r * rnd(0.42, 0.78));
          } else {
            bx += 1.4;
          }
        }
      }

      let riseMax = 3;
      let spillMax = 3;
      for (const b of blobs) {
        riseMax = Math.max(riseMax, EDGE - (b.y - b.r));
        spillMax = Math.max(spillMax, (b.y + b.r) - EDGE);
      }

      // bottom of the bank at x — used for frost grains and landings
      const contour = (x) => {
        let y = EDGE;
        for (const b of blobs) {
          const dx = x - b.x;
          if (Math.abs(dx) >= b.r) continue;
          y = Math.max(y, b.y + Math.sqrt(b.r * b.r - dx * dx));
        }
        return y;
      };

      // top of the bank at x — where the powder sits
      const crest = (x) => {
        let y = EDGE;
        for (const b of blobs) {
          const dx = x - b.x;
          if (Math.abs(dx) >= b.r) continue;
          y = Math.min(y, b.y - Math.sqrt(b.r * b.r - dx * dx));
        }
        return y;
      };

      const fmt = (v) => v.toFixed(1);

      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'snowcap');
      svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(H));
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');

      const defs = document.createElementNS(SVG_NS, 'defs');

      const gradId = `scap-${index}`;
      const grad = document.createElementNS(SVG_NS, 'linearGradient');
      grad.setAttribute('id', gradId);
      grad.setAttribute('gradientUnits', 'userSpaceOnUse');
      grad.setAttribute('x1', '0');
      grad.setAttribute('y1', fmt(EDGE - riseMax));
      grad.setAttribute('x2', '0');
      grad.setAttribute('y2', fmt(EDGE + spillMax));
      [
        ['0', '#FAF8FF', '.97'],
        ['0.16', '#F2EDFF', '.97'],
        ['0.42', '#E1D7F7', '.95'],
        ['0.62', '#CCBDEC', '.93'],
        ['0.80', '#B3A2DA', '.90'],
        ['1', '#9B87C2', '.86']
      ].forEach(([offset, colour, opacity]) => {
        const stop = document.createElementNS(SVG_NS, 'stop');
        stop.setAttribute('offset', offset);
        stop.setAttribute('stop-color', colour);
        stop.setAttribute('stop-opacity', opacity);
        grad.appendChild(stop);
      });
      defs.appendChild(grad);

      const sheenId = `sheen-${index}`;
      const sheenGrad = document.createElementNS(SVG_NS, 'linearGradient');
      sheenGrad.setAttribute('id', sheenId);
      sheenGrad.setAttribute('x1', '0');
      sheenGrad.setAttribute('y1', '0');
      sheenGrad.setAttribute('x2', '1');
      sheenGrad.setAttribute('y2', '0');
      [
        ['0', '0'], ['0.40', '0'], ['0.465', '.30'], ['0.50', '.38'],
        ['0.535', '.30'], ['0.60', '0'], ['1', '0']
      ].forEach(([offset, opacity]) => {
        const stop = document.createElementNS(SVG_NS, 'stop');
        stop.setAttribute('offset', offset);
        stop.setAttribute('stop-color', '#FFFFFF');
        stop.setAttribute('stop-opacity', opacity);
        sheenGrad.appendChild(stop);
      });
      defs.appendChild(sheenGrad);

      const clip = document.createElementNS(SVG_NS, 'clipPath');
      clip.setAttribute('id', `clip-${index}`);
      blobs.forEach((b) => {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', fmt(b.x));
        c.setAttribute('cy', fmt(b.y));
        c.setAttribute('r', fmt(b.r));
        clip.appendChild(c);
      });
      defs.appendChild(clip);

      const body = document.createElementNS(SVG_NS, 'g');
      body.setAttribute('class', 'cap-body');
      body.setAttribute('fill', `url(#${gradId})`);
      blobs.forEach((b) => {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', fmt(b.x));
        c.setAttribute('cy', fmt(b.y));
        c.setAttribute('r', fmt(b.r));
        body.appendChild(c);
      });

      // powder — a soft veil above the crest so the edge is not a drawn line
      const fluff = document.createElementNS(SVG_NS, 'g');
      fluff.setAttribute('class', 'cap-fluff');
      const fluffCount = Math.max(14, Math.round(w / 20));
      for (let i = 0; i < fluffCount; i += 1) {
        const fx = rnd(0, w);
        if (presence(fx) < 0.25) continue;
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', fx.toFixed(1));
        dot.setAttribute('cy', (crest(fx) - rnd(0, 2.2)).toFixed(1));
        dot.setAttribute('r', rnd(0.7, 2.4).toFixed(2));
        dot.setAttribute('opacity', rnd(0.10, 0.34).toFixed(2));
        fluff.appendChild(dot);
      }

      const sheen = document.createElementNS(SVG_NS, 'rect');
      sheen.setAttribute('class', 'cap-sheen');
      sheen.setAttribute('x', '0');
      sheen.setAttribute('y', '0');
      sheen.setAttribute('width', String(w));
      sheen.setAttribute('height', String(H));
      sheen.setAttribute('fill', `url(#${sheenId})`);
      sheen.setAttribute('clip-path', `url(#clip-${index})`);
      sheen.style.setProperty('--sheen-delay', `${rnd(0, 20).toFixed(1)}s`);

      // frost: loose grains along the spill line
      const dust = document.createElementNS(SVG_NS, 'g');
      dust.setAttribute('class', 'cap-dust');
      const flecks = Math.round(w / 12);
      for (let i = 0; i < flecks; i += 1) {
        const x = rnd(0, w);
        if (presence(x) < 0.3) continue;
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', x.toFixed(1));
        dot.setAttribute('cy', (contour(x) + rnd(-1.2, 1.8)).toFixed(1));
        dot.setAttribute('r', rnd(0.4, 1.4).toFixed(2));
        dot.setAttribute('fill', '#FFFFFF');

        if (i % 2 === 0) {
          dot.setAttribute('class', 'twinkle');
          dot.style.setProperty('--tw-dur', `${rnd(2.4, 6.4).toFixed(2)}s`);
          dot.style.setProperty('--tw-delay', `${rnd(0, 6).toFixed(2)}s`);
          dot.setAttribute('opacity', rnd(0.30, 0.78).toFixed(2));
        } else {
          dot.setAttribute('opacity', rnd(0.12, 0.40).toFixed(2));
        }

        dust.appendChild(dot);
      }

      const land = document.createElementNS(SVG_NS, 'g');
      land.setAttribute('class', 'cap-land');

      // a few points where the bank hangs before it lets go
      const drips = document.createElementNS(SVG_NS, 'g');
      drips.setAttribute('class', 'cap-drips');
      const dripCount = Math.round(rnd(0, 2));
      for (let i = 0; i < dripCount; i += 1) {
        const dx = rnd(w * 0.12, w * 0.88);
        if (presence(dx) < 0.4) continue;
        const dy = contour(dx) - 0.6;
        const dw = rnd(0.9, 2.2);
        const dl = rnd(3, 9);
        const drip = document.createElementNS(SVG_NS, 'path');
        drip.setAttribute('d',
          `M${(dx - dw).toFixed(1)} ${dy.toFixed(1)} ` +
          `L${(dx - dw * 0.22).toFixed(1)} ${(dy + dl * 0.62).toFixed(1)} ` +
          `L${dx.toFixed(1)} ${(dy + dl).toFixed(1)} ` +
          `L${(dx + dw * 0.22).toFixed(1)} ${(dy + dl * 0.62).toFixed(1)} ` +
          `L${(dx + dw).toFixed(1)} ${dy.toFixed(1)} Z`);
        drip.setAttribute('fill', `url(#${gradId})`);
        drip.setAttribute('opacity', rnd(0.62, 0.9).toFixed(2));
        drips.appendChild(drip);
      }

      svg.append(defs, body, fluff, drips, sheen, dust, land);
      host.appendChild(svg);

      caps.push({ host, w, contour, land, top: 0, left: 0, right: 0 });
    });

    measureCaps();
  };

  let capRectsDirty = true;

  const measureCaps = () => {
    caps.forEach((cap) => {
      if (!cap.host.isConnected) {
        cap.top = -Infinity;
        cap.left = 0;
        cap.right = 0;
        return;
      }
      const r = cap.host.getBoundingClientRect();
      cap.top = r.top;
      cap.left = r.left;
      cap.right = r.right;
    });
    capRectsDirty = false;
  };

  let lastLand = 0;

  const landAt = (cap, x) => {
    if (!cap.land || cap.land.childElementCount > 5) return;

    const now = performance.now();
    if (now - lastLand < 240) return;
    if (Math.random() < 0.5) return;
    lastLand = now;

    const local = Math.max(2, Math.min(cap.w - 2, x - cap.left));
    const y = cap.contour(local);

    const puff = document.createElementNS(SVG_NS, 'g');
    puff.setAttribute('class', 'land-puff');

    const halo = document.createElementNS(SVG_NS, 'circle');
    halo.setAttribute('class', 'land-halo');
    halo.setAttribute('cx', local.toFixed(1));
    halo.setAttribute('cy', y.toFixed(1));
    halo.setAttribute('r', rnd(3.5, 5.5).toFixed(1));

    const core = document.createElementNS(SVG_NS, 'circle');
    core.setAttribute('class', 'land-core');
    core.setAttribute('cx', local.toFixed(1));
    core.setAttribute('cy', y.toFixed(1));
    core.setAttribute('r', rnd(1.2, 2).toFixed(1));

    puff.append(halo, core);

    const bits = Math.round(rnd(2, 4));
    for (let i = 0; i < bits; i += 1) {
      const bit = document.createElementNS(SVG_NS, 'circle');
      bit.setAttribute('class', 'land-bit');
      bit.setAttribute('cx', local.toFixed(1));
      bit.setAttribute('cy', y.toFixed(1));
      bit.setAttribute('r', rnd(0.6, 1.3).toFixed(2));
      const angle = rnd(-Math.PI, Math.PI);
      const dist = rnd(2.5, 7.5);
      bit.style.setProperty('--bx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      bit.style.setProperty('--by', `${(Math.sin(angle) * dist * 0.7 + 1.6).toFixed(1)}px`);
      bit.style.animationDelay = `${(i * 22).toFixed(0)}ms`;
      puff.appendChild(bit);
    }

    cap.land.appendChild(puff);
    setTimeout(() => puff.remove(), 1400);

    // now and then the new grain slips a little before it holds
    if (Math.random() < 0.3) {
      const slide = document.createElementNS(SVG_NS, 'circle');
      slide.setAttribute('class', 'land-slide');
      slide.setAttribute('cx', local.toFixed(1));
      slide.setAttribute('cy', y.toFixed(1));
      slide.setAttribute('r', rnd(0.7, 1.4).toFixed(2));
      slide.style.setProperty('--sl', `${rnd(3, 10).toFixed(1)}px`);
      slide.style.setProperty('--dx', `${rnd(-1.6, 1.6).toFixed(1)}px`);
      cap.land.appendChild(slide);
      setTimeout(() => slide.remove(), 2800);
    }
  };

  buildCaps();

  let capsTimer;
  window.addEventListener('resize', () => {
    clearTimeout(capsTimer);
    capsTimer = setTimeout(buildCaps, 200);
  });

  if (document.readyState === 'complete') buildCaps();
  else window.addEventListener('load', () => buildCaps(), { once: true });

  /* ======================================================================
     2b. Falling snow — four planes, gusting wind, glints, landing impacts
     ====================================================================== */

  const snowHost = document.getElementById('snow');

  const initSnow = (snowHost) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    snowHost.appendChild(canvas);

    const sprite = (size, paint) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      paint(c.getContext('2d'), size);
      return c;
    };

    const radial = (size, stops) => sprite(size, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      stops.forEach(([offset, colour]) => g.addColorStop(offset, colour));
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });

    const SOFT = radial(64, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.22, 'rgba(248,244,255,0.60)'],
      [0.52, 'rgba(231,221,255,0.19)'],
      [0.8, 'rgba(214,200,255,0.04)'],
      [1, 'rgba(214,200,255,0)']
    ]);

    const CRISP = radial(64, [
      [0, 'rgba(255,255,255,1)'],
      [0.32, 'rgba(253,251,255,0.96)'],
      [0.54, 'rgba(241,234,255,0.60)'],
      [0.78, 'rgba(224,211,255,0.16)'],
      [1, 'rgba(224,211,255,0)']
    ]);

    const BOKEH = radial(96, [
      [0, 'rgba(255,253,255,0.05)'],
      [0.44, 'rgba(255,252,255,0.10)'],
      [0.66, 'rgba(252,248,255,0.32)'],
      [0.81, 'rgba(255,252,255,0.66)'],
      [0.9, 'rgba(238,228,255,0.30)'],
      [1, 'rgba(238,228,255,0)']
    ]);

    const GLINT = sprite(96, (c, s) => {
      const cx = s / 2;
      const cy = s / 2;

      const g = c.createRadialGradient(cx, cy, 0, cx, cy, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.80)');
      g.addColorStop(0.16, 'rgba(242,234,255,0.30)');
      g.addColorStop(0.46, 'rgba(228,216,255,0.06)');
      g.addColorStop(1, 'rgba(228,216,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);

      c.globalCompositeOperation = 'lighter';
      const spike = (len, wid, alpha) => {
        c.fillStyle = `rgba(255,255,255,${alpha})`;
        c.beginPath();
        c.moveTo(cx - len, cy);
        c.quadraticCurveTo(cx, cy - wid, cx + len, cy);
        c.quadraticCurveTo(cx, cy + wid, cx - len, cy);
        c.fill();
      };
      spike(cx * 0.90, 1.6, 0.92);
      c.save(); c.translate(cx, cy); c.rotate(Math.PI / 2); c.translate(-cx, -cy);
      spike(cx * 0.74, 1.6, 0.92);
      c.restore();
      [Math.PI / 4, -Math.PI / 4].forEach((a) => {
        c.save(); c.translate(cx, cy); c.rotate(a); c.translate(-cx, -cy);
        spike(cx * 0.40, 1.1, 0.45);
        c.restore();
      });
      c.globalCompositeOperation = 'source-over';
    });

    const LAYERS = [
      { share: 0.32, r: [0.35, 0.80], vy: [5, 14],   a: [0.12, 0.26], sw: [3, 7],   sf: [0.35, 0.90], wind: 0.35, draw: 6.0, tex: SOFT },
      { share: 0.30, r: [0.65, 1.25], vy: [16, 40],  a: [0.30, 0.52], sw: [6, 13],  sf: [0.40, 1.10], wind: 0.65, draw: 5.4, tex: SOFT },
      { share: 0.25, r: [1.00, 1.80], vy: [40, 82],  a: [0.46, 0.72], sw: [10, 18], sf: [0.50, 1.30], wind: 1.00, draw: 3.4, tex: CRISP },
      { share: 0.13, r: [2.40, 4.60], vy: [86, 170], a: [0.40, 0.70], sw: [15, 27], sf: [0.30, 0.85], wind: 1.35, draw: 2.6, tex: BOKEH }
    ];

    let W = 0;
    let H = 0;
    let DPR = 1;
    let flakes = [];
    let raf = 0;
    let last = 0;
    let clock = 0;
    let gustUntil = 0;
    let gustStart = 0;
    let gustPeak = 0;
    let nextGust = 1.5;
    const pointer = { x: -9999, y: -9999, on: false };
    const hits = [];

    const MAX_CANVAS_PIXELS = 8e6;   // cap the backing store on 4K / HiDPI panels

    const seed = () => {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(0, snowHost.clientWidth);
      H = Math.max(0, snowHost.clientHeight);
      if (!W || !H) {
        flakes = [];
        canvas.width = 0;
        canvas.height = 0;
        return;
      }
      const area = W * H;
      if (area * DPR * DPR > MAX_CANVAS_PIXELS) {
        DPR = Math.max(1, Math.sqrt(MAX_CANVAS_PIXELS / area));
      }
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      const density = Math.max(70, Math.min(320, Math.round(area / 11000)));
      flakes = [];

      LAYERS.forEach((L, li) => {
        const count = Math.round(density * L.share);
        for (let i = 0; i < count; i += 1) {
          flakes.push({
            l: li,
            x: Math.random() * W,
            y: Math.random() * H,
            r: rnd(L.r[0], L.r[1]),
            vy: rnd(L.vy[0], L.vy[1]),
            a: rnd(L.a[0], L.a[1]),
            ph: Math.random() * Math.PI * 2,
            sw: rnd(L.sw[0], L.sw[1]),
            sf: rnd(L.sf[0], L.sf[1]),
            wind: L.wind,
            draw: L.draw,
            tex: L.tex,
            gz: 0,
            gdur: 1,
            gnext: clock + rnd(2.5, 13)
          });
        }
      });
    };

    const frame = (now) => {
      const ms = last ? Math.min(64, now - last) : 16.7;
      last = now;
      const dt = ms / 1000;
      clock += dt;

      if (clock > nextGust) {
        gustStart = clock;
        gustPeak = rnd(0.6, 1.9);
        const dur = rnd(1.6, 3.6);
        nextGust = clock + dur + rnd(4.5, 11);
        gustUntil = clock + dur;
      }
      let gust = 0;
      if (clock < gustUntil) {
        const u = (clock - gustStart) / Math.max(0.0001, gustUntil - gustStart);
        gust = gustPeak * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 1.7);
      }

      const wind = (
        0.55 * Math.sin(clock * 0.19) +
        0.30 * Math.sin(clock * 0.47 + 1.7) +
        0.16 * Math.sin(clock * 1.09 + 4.2)
      ) + gust;

      ctx.clearRect(0, 0, W, H);

      hits.length = 0;

      for (const f of flakes) {
        const prevY = f.y;

        f.ph += dt * f.sf;
        const vx = Math.sin(f.ph) * f.sw + wind * 30 * f.wind;

        if (pointer.on) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 22500) {
            const d = Math.sqrt(d2) || 1;
            const push = Math.pow(1 - d / 150, 2) * (f.l === 3 ? 340 : 130);
            f.x += (dx / d) * push * dt;
            f.y += (dy / d) * push * dt * 0.4;
          }
        }

        f.x += vx * dt;
        f.y += f.vy * (1 + gust * 0.3) * dt;

        if (f.y - f.r > H + 14) {
          f.y = -10 - f.r * 2;
          f.x = Math.random() * W;
        }
        if (f.x < -16) f.x = W + 16;
        if (f.x > W + 16) f.x = -16;

        if (f.l > 0) {
          for (const cap of caps) {
            if (cap.top <= prevY || cap.top > f.y) continue;
            if (f.x > cap.left + 3 && f.x < cap.right - 3) {
              hits.push([cap, f.x]);
              break;
            }
          }
        }

        const size = f.r * f.draw;

        if (f.l === 3) {
          const trail = Math.min(22, f.vy * 0.07);
          for (let k = 3; k >= 1; k -= 1) {
            const u = k / 3;
            const s2 = size * (1 - 0.22 * u);
            ctx.globalAlpha = f.a * 0.16 * (1 - u * 0.5);
            ctx.drawImage(f.tex, f.x - s2 / 2 - vx * 0.012 * k, f.y - trail * u - s2 / 2, s2, s2);
          }
          ctx.globalAlpha = f.a;
        } else if (f.l === 0) {
          ctx.globalAlpha = f.a * (0.72 + 0.28 * Math.sin(clock * 0.6 + f.ph));
        } else {
          ctx.globalAlpha = f.a;
        }

        ctx.drawImage(f.tex, f.x - size / 2, f.y - size / 2, size, size);

        if (f.l === 1 || f.l === 2) {
          if (clock > f.gnext) {
            f.gz = 0.0001;
            f.gdur = rnd(0.18, 0.44);
            f.gnext = clock + rnd(3, 12);
          }
          if (f.gz > 0) {
            f.gz += dt / f.gdur;
            if (f.gz >= 1) {
              f.gz = 0;
            } else {
              const env = Math.sin(Math.PI * f.gz);
              const gs = Math.max(6, f.r * 13);
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = env * 0.55;
              ctx.drawImage(GLINT, f.x - gs / 2, f.y - gs / 2, gs, gs);
              ctx.globalCompositeOperation = 'source-over';
            }
          }
        }
      }

      ctx.globalAlpha = 1;

      for (const [cap, x] of hits) landAt(cap, x);

      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (reduceMotion.matches || document.hidden) return;
      cancelAnimationFrame(raf);
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.clearRect(0, 0, W, H);
    };

    seed();
    measureCaps();
    start();

    let snowTimer;
    window.addEventListener('resize', () => {
      clearTimeout(snowTimer);
      snowTimer = setTimeout(() => { seed(); measureCaps(); }, 180);
    });

    window.addEventListener('scroll', () => {
      if (capRectsDirty) return;
      capRectsDirty = true;
      requestAnimationFrame(measureCaps);
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.on = true;
    }, { passive: true });

    const releasePointer = () => { pointer.on = false; };
    document.documentElement.addEventListener('pointerleave', releasePointer);
    document.addEventListener('pointerleave', releasePointer);
    window.addEventListener('blur', releasePointer);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });

    onMediaChange(reduceMotion, (e) => {
      if (e.matches) stop();
      else start();
    });
  };

  if (snowHost) initSnow(snowHost);

  /* ======================================================================
     3. Mobile nav
     ====================================================================== */

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('primary-nav');

  const setNav = (open) => {
    if (!toggle || !nav) return;
    toggle.setAttribute('aria-expanded', String(open));
    nav.dataset.open = String(open);
  };

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      setNav(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('a')) setNav(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        toggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 820 && toggle.getAttribute('aria-expanded') === 'true') setNav(false);
    });
  }

  /* ======================================================================
     4. Lightbox
     ====================================================================== */

  const lightbox = document.getElementById('lightbox');
  const stage = lightbox?.querySelector('[data-stage]');
  const lightboxTitle = document.getElementById('lightbox-title');
  const closeBtn = lightbox?.querySelector('.lightbox-close');
  const pageRegions = [...document.querySelectorAll('main, .site-head, .site-foot, .radio')];
  let lastFocus = null;

  const setPageInert = (state) => {
    pageRegions.forEach((el) => { el.inert = state; });
  };

  let closeTimer = 0;

  const clearStage = () => {
    if (!stage) return;
    // pause and release media before it leaves the DOM so audio never outlives the dialog
    stage.querySelectorAll('video').forEach((video) => {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // the element is already torn down; nothing to release
      }
    });
    stage.replaceChildren();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden || lightbox.classList.contains('is-closing')) return;

    const finish = () => {
      closeTimer = 0;
      lightbox.hidden = true;
      lightbox.classList.remove('is-closing');
      clearStage();
      setPageInert(false);
      document.body.style.overflow = '';
      const focusTarget = lastFocus;
      lastFocus = null;
      if (focusTarget && focusTarget.isConnected) focusTarget.focus({ preventScroll: true });
    };

    if (reduceMotion.matches) { finish(); return; }

    lightbox.classList.add('is-closing');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(finish, 210);
  };

  const openLightbox = (label, node) => {
    if (!lightbox || !stage) return;
    clearTimeout(closeTimer);
    closeTimer = 0;
    lightbox.classList.remove('is-closing');
    if (lightbox.hidden) lastFocus = document.activeElement;
    if (lightboxTitle) lightboxTitle.textContent = label;
    clearStage();
    stage.replaceChildren(node);
    lightbox.hidden = false;
    setPageInert(true);
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  };

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const trigger = target?.closest('[data-youtube], [data-video]');
    if (!trigger) return;

    const yt = trigger.dataset.youtube;
    const mp4 = trigger.dataset.video;
    // prefer the card heading over the trigger's aria-label ("Play ...") so the
    // dialog title and iframe title read as the piece's name
    const heading = trigger.closest('.card')?.querySelector('h3');
    const label = (heading?.textContent || trigger.getAttribute('aria-label') || 'Now playing').trim();

    if (yt) {
      const frame = document.createElement('iframe');
      frame.src = `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1`;
      frame.title = label;
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      openLightbox(label, frame);
      return;
    }

    if (mp4) {
      const video = document.createElement('video');
      video.src = mp4;
      video.poster = mp4.replace(/\.mp4$/i, '.jpg');
      video.title = label;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.preload = 'metadata';
      openLightbox(label, video);
    }
  });

  closeBtn?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') { closeLightbox(); return; }
    if (e.key !== 'Tab') return;

    const focusables = [...lightbox.querySelectorAll('a[href], button:not([disabled]), video[controls], iframe, input, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.getClientRects().length > 0);
    if (!focusables.length) { e.preventDefault(); return; }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !lightbox.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !lightbox.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  });

  /* ======================================================================
     5. Suite timecode
     ====================================================================== */

  const tc = document.querySelector('[data-timecode]');
  if (tc) {
    const FPS = 30;
    const pad = (n) => String(n).padStart(2, '0');
    let tcRaf = 0;
    let tcStart = 0;
    let tcShown = -1;
    let tcVisible = true;

    const tick = (now) => {
      tcRaf = 0;
      if (!tc.isConnected || reduceMotion.matches || !tcVisible) return;
      if (!tcStart) tcStart = now + 700;
      if (now >= tcStart) {
        const frames = (Math.floor(((now - tcStart) * FPS) / 1000) + 1) % (FPS * 60 * 60);
        if (frames !== tcShown) {
          tcShown = frames;
          tc.textContent = `00:${pad(Math.floor(frames / 1800) % 60)}:${pad(Math.floor(frames / 30) % 60)}:${pad(frames % 30)}`;
        }
      }
      tcRaf = requestAnimationFrame(tick);
    };

    const startTc = () => {
      if (tcRaf || reduceMotion.matches || !tcVisible) return;
      tcRaf = requestAnimationFrame(tick);
    };

    const suite = tc.closest('.suite');
    if ('IntersectionObserver' in window && suite) {
      new IntersectionObserver((entries) => {
        tcVisible = entries[0].isIntersecting;
        if (tcVisible) startTc();
        else { cancelAnimationFrame(tcRaf); tcRaf = 0; }
      }, { threshold: 0 }).observe(suite);
    }

    startTc();
    onMediaChange(reduceMotion, (e) => {
      if (e.matches) {
        cancelAnimationFrame(tcRaf);
        tcRaf = 0;
      } else {
        startTc();
      }
    });
  }

  /* ======================================================================
     5b. Suite waveform — bars measured to the track
     ====================================================================== */

  const wave = document.querySelector('[data-wave]');
  if (wave) {
    let waveWidth = -1;

    const drawWave = () => {
      const w = Math.round(wave.clientWidth);
      if (w < 20 || w === waveWidth) return;
      waveWidth = w;

      const count = Math.max(24, Math.min(120, Math.round(w / 4)));
      const frag = document.createDocumentFragment();

      for (let i = 0; i < count; i += 1) {
        const bar = document.createElement('i');
        const env = Math.sin((i / Math.max(1, count - 1)) * Math.PI);
        const h = (0.16 + Math.random() * 0.58) * (0.42 + env * 0.9);
        bar.style.setProperty('--h', `${Math.round(h * 100)}%`);
        bar.style.setProperty('--wd', `${(1.1 + Math.random() * 1.9).toFixed(2)}s`);
        bar.style.setProperty('--wdel', `${(-Math.random() * 3).toFixed(2)}s`);
        frag.appendChild(bar);
      }

      wave.replaceChildren(frag);
    };

    drawWave();

    let waveTimer;
    window.addEventListener('resize', () => {
      clearTimeout(waveTimer);
      waveTimer = setTimeout(drawWave, 180);
    });
  }

  /* ======================================================================
     6. Year stamp
     ====================================================================== */

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ======================================================================
     7. Studio intro
     ====================================================================== */

  const intro = document.getElementById('intro');
  if (intro) {
    let timer = 0;
    let removeTimer = 0;
    const introSkip = intro.querySelector('.intro-skip');
    // keep the page behind the overlay out of the tab order while it runs
    pageRegions.forEach((el) => { el.inert = true; });
    introSkip?.focus({ preventScroll: true });

    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') dismiss();
    };

    const onPageShow = (e) => {
      if (e.persisted) dismiss();
    };

    const dismiss = () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      if (intro.classList.contains('is-gone')) return;
      intro.classList.add('is-gone');
      intro.setAttribute('aria-hidden', 'true');
      pageRegions.forEach((el) => { el.inert = false; });
      clearTimeout(removeTimer);
      removeTimer = setTimeout(() => {
        intro.remove();
        window.removeEventListener('pageshow', onPageShow);
      }, 80);
    };

    timer = setTimeout(dismiss, 3100);
    intro.addEventListener('click', dismiss);
    document.addEventListener('keydown', onKey);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', () => clearTimeout(timer), { once: true });
  }

  /* ======================================================================
     8. Ambient radio
     ====================================================================== */

  const radio = document.getElementById('radio');
  const radioToggle = document.getElementById('radio-toggle');
  const radioPanel = document.getElementById('radio-panel');
  const radioClose = document.getElementById('radio-close');
  const radioPlay = document.getElementById('radio-play');
  const radioNext = document.getElementById('radio-next');
  const radioVolume = document.getElementById('radio-volume');
  const radioAudio = document.getElementById('radio-audio');
  const radioIcon = document.querySelector('[data-radio-icon]');
  const radioTitle = document.querySelector('[data-radio-title]');
  const radioArtist = document.querySelector('[data-radio-artist]');
  const radioProgress = document.querySelector('[data-radio-progress]');

  const TRACKS = [
    { title: 'Watch the Cars Pass',   artist: 'Norris Walker Trio',   src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621199/Norris_Walker_Trio_-_Watch_the_cars_pass_SPOTISAVER.mp3' },
    { title: 'Linger',                artist: 'Södermalm Strand',     src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621216/Sodermalm_Strand_-_Linger_SPOTISAVER.mp3' },
    { title: 'Settle Back',           artist: 'Autumn Steps',         src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621355/Autumn_Steps_-_Settle_back_SPOTISAVER.mp3' },
    { title: 'Quietly Yours',         artist: 'Billie Shaw',          src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621366/Billie_Shaw_-_Quietly_Yours_SPOTISAVER.mp3' },
    { title: 'A Small Thing, Again',  artist: 'Midnight Trio',        src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621376/Midnight_Trio_-_A_Small_Thing_Again_SPOTISAVER.mp3' },
    { title: "Let's Take 5",          artist: 'Newington Green',      src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621382/Newington_Green_-_Let_s_Take_5_SPOTISAVER.mp3' },
    { title: 'In Town for the Day',   artist: 'The Holly Molly Trio', src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621394/The_Holly_Molly_Trio_-_In_Town_for_the_Day_SPOTISAVER.mp3' },
    { title: 'Nocturne in Blue',      artist: 'The Low Light Trio',   src: 'https://res.cloudinary.com/ii9vjvfr/video/upload/v1796621400/The_Low_Light_Trio_-_Nocturne_in_Blue_SPOTISAVER.mp3' }
  ];

  if (radio && radioAudio && radioToggle && radioPanel) {
    let index = 1;

    // belt and suspenders: `loop` on the audio element would stop `ended` from
    // ever firing and fight the playlist advance below — JS drives track changes
    radioAudio.loop = false;

    const paint = () => {
      const t = TRACKS[index];
      if (!t) return;
      if (radioTitle) radioTitle.textContent = t.title;
      if (radioArtist) radioArtist.textContent = t.artist;
      if (radioAudio.dataset.src !== t.src) {
        radioAudio.src = t.src;
        radioAudio.dataset.src = t.src;
        radioAudio.load();
      }
    };

    const paintIcon = () => {
      const playing = !radioAudio.paused && !radioAudio.ended;
      if (radioIcon) radioIcon.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
      radioPlay?.setAttribute('aria-label', playing ? 'Pause soundtrack' : 'Play soundtrack');
      radioToggle.classList.toggle('is-playing', playing);
    };

    const playTrack = () => {
      const attempt = radioAudio.play();
      if (attempt && typeof attempt.then === 'function') {
        attempt.then(paintIcon).catch(paintIcon);
      } else {
        paintIcon();
      }
    };

    const applyVolume = (raw) => {
      if (raw === '' || raw === null || raw === undefined) return;
      const value = Number(raw);
      if (!Number.isFinite(value)) return;
      radioAudio.volume = Math.min(1, Math.max(0, value / 100));
    };

    const openPanel = (open) => {
      radioPanel.hidden = !open;
      radioToggle.setAttribute('aria-expanded', String(open));
      if (!open && radioPanel.contains(document.activeElement)) radioToggle.focus();
    };

    paint();
    applyVolume(radioVolume ? radioVolume.value : 55);

    radioToggle.addEventListener('click', () => {
      const nextOpen = radioPanel.hidden;
      openPanel(nextOpen);
      if (nextOpen && radioAudio.paused) {
        paint();
        playTrack();
      }
    });

    radioClose?.addEventListener('click', () => openPanel(false));

    radioPlay?.addEventListener('click', () => {
      if (radioAudio.paused) {
        paint();
        playTrack();
      } else {
        radioAudio.pause();
      }
    });

    radioNext?.addEventListener('click', () => {
      // capture before paint(): loading a new source resets the element to paused
      const wasPlaying = !radioAudio.paused && !radioAudio.ended;
      index = (index + 1) % TRACKS.length;
      paint();
      if (wasPlaying) playTrack();
      else paintIcon();
    });

    radioVolume?.addEventListener('input', (e) => applyVolume(e.target.value));

    radioAudio.addEventListener('play', paintIcon);
    radioAudio.addEventListener('pause', paintIcon);
    radioAudio.addEventListener('ended', () => {
      index = (index + 1) % TRACKS.length;
      paint();
      playTrack();
    });
    radioAudio.addEventListener('error', paintIcon);

    const paintProgress = () => {
      if (!radioProgress) return;
      const d = radioAudio.duration;
      const p = Number.isFinite(d) && d > 0 ? (radioAudio.currentTime / d) * 100 : 0;
      radioProgress.style.width = `${Math.min(100, p).toFixed(2)}%`;
    };

    radioAudio.addEventListener('timeupdate', paintProgress);
    radioAudio.addEventListener('loadedmetadata', paintProgress);
    radioAudio.addEventListener('emptied', paintProgress);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !radioPanel.hidden) openPanel(false);
    });
  }

  /* ======================================================================
     9. Scroll progress + active nav
     ====================================================================== */

  const progressFill = document.querySelector('[data-progress]');
  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]:not(.nav-cta)')];
  const navTargets = navLinks
    .map((link) => {
      const href = link.getAttribute('href') || '';
      // getElementById instead of querySelector so odd href values cannot throw
      return { link, section: href.length > 1 ? document.getElementById(href.slice(1)) : null };
    })
    .filter((t) => t.section);

  let scrollQueued = false;

  const onScrollFrame = () => {
    scrollQueued = false;

    const doc = document.documentElement;
    const vh = window.innerHeight;
    const max = doc.scrollHeight - vh;
    const p = max > 8 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (progressFill) progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

    // the section whose top has passed a third of the viewport owns the nav
    const line = vh * 0.34;
    let current = '';
    for (const t of navTargets) {
      if (t.section.getBoundingClientRect().top <= line) {
        current = t.section.id;
      }
    }
    for (const t of navTargets) t.link.classList.toggle('is-active', t.section.id === current);
  };

  const queueScroll = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(onScrollFrame);
  };

  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll);
  queueScroll();

  /* ======================================================================
     10. Card light — the spotlight follows the pointer, the card leans
     ====================================================================== */

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  if (finePointer.matches && !reduceMotion.matches) {
    const resetTilts = [];

    document.querySelectorAll('.card').forEach((card) => {
      let frame = 0;
      let hovering = false;
      let px = 0;
      let py = 0;
      let rx = 0;
      let ry = 0;

      const apply = () => {
        frame = 0;
        if (hovering && !reduceMotion.matches) {
          // one rect read per frame, then writes — keeps layout thrash off
          // the pointermove storm and stops the tilt from feeding its own rect
          const r = card.getBoundingClientRect();
          if (r.width && r.height) {
            const x = px - r.left;
            const y = py - r.top;
            card.style.setProperty('--mx', `${x.toFixed(0)}px`);
            card.style.setProperty('--my', `${y.toFixed(0)}px`);
            rx = ((y / r.height) - 0.5) * -4.5;
            ry = ((x / r.width) - 0.5) * 4.5;
          }
        } else {
          rx = 0;
          ry = 0;
        }
        card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      };

      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(apply);
      };

      card.addEventListener('pointermove', (e) => {
        if (reduceMotion.matches) return;
        hovering = true;
        px = e.clientX;
        py = e.clientY;
        schedule();
      }, { passive: true });

      card.addEventListener('pointerleave', () => {
        hovering = false;
        schedule();
      });

      resetTilts.push(() => {
        hovering = false;
        schedule();
      });
    });

    onMediaChange(reduceMotion, (e) => {
      if (e.matches) resetTilts.forEach((reset) => reset());
    });
  }

  /* ======================================================================
     11. Copy the address without leaving the page
     ====================================================================== */

  const copyBtn = document.querySelector('[data-copy]');
  if (copyBtn) {
    const copyLabel = copyBtn.querySelector('[data-copy-label]');
    let copyReset = 0;

    const showCopied = () => {
      copyBtn.classList.add('is-done');
      if (copyLabel) copyLabel.textContent = 'Copied';
      clearTimeout(copyReset);
      copyReset = setTimeout(() => {
        copyBtn.classList.remove('is-done');
        if (copyLabel) copyLabel.textContent = 'Copy';
      }, 1800);
    };

    copyBtn.addEventListener('click', async () => {
      const text = copyBtn.dataset.copy || '';
      if (!text) return;

      try {
        await navigator.clipboard.writeText(text);
        showCopied();
        return;
      } catch {
        // clipboard API is gated outside a secure context — fall back
      }

      const previousFocus = document.activeElement;
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.top = '-100px';
      field.style.left = '-9999px';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      try { field.setSelectionRange(0, text.length); } catch { /* not selectable */ }

      try {
        if (document.execCommand('copy')) showCopied();
      } catch {
        // nothing else to try; leave the label alone
      }
      field.remove();
      // hand focus back to the button so the keyboard flow is not dropped
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    });
  }

  /* ======================================================================
     12. Scroll reveal, staggered per group
     ====================================================================== */

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const groups = [
      [...document.querySelectorAll('.hero-facts')],
      [...document.querySelectorAll('.section-head')],
      [...document.querySelectorAll('.grid')].flatMap((g) => [...g.children]),
      [...document.querySelectorAll('.about-copy, .contact-card')],
      [...document.querySelectorAll('.process')]
    ];

    const targets = [];
    const seen = new Set();
    groups.forEach((list) => {
      list.forEach((el, i) => {
        if (seen.has(el)) return;
        seen.add(el);
        el.classList.add('reveal');
        el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
        targets.push(el);
      });
    });

    // the process rules draw left to right, one behind the next
    document.querySelectorAll('.process li').forEach((li, i) => {
      li.style.setProperty('--d', `${i * 130}ms`);
    });

    if (targets.length) {
      let pending = targets.length;
      let io = null;

      const revealTarget = (el) => {
        if (!el.classList.contains('is-in')) {
          el.classList.add('is-in');
          pending -= 1;
          // once the entrance finishes, drop the reveal classes and stagger
          // delay so hover lifts and card transitions stay snappy
          let settled = false;
          const settle = (ev) => {
            if (settled) return;
            if (ev && ev.target !== el) return;
            settled = true;
            el.removeEventListener('transitionend', settle);
            el.style.transitionDelay = '';
            el.classList.remove('reveal', 'is-in');
          };
          el.addEventListener('transitionend', settle);
          setTimeout(() => settle(null), 1200);
        }
        io.unobserve(el);
        if (pending <= 0) io.disconnect();
      };

      io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          revealTarget(entry.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

      targets.forEach((el) => io.observe(el));

      // anything already on screen at load should not wait for a scroll;
      // read every rect first, then write, so the pass lays out once
      requestAnimationFrame(() => {
        const cutoff = window.innerHeight * 0.9;
        const onScreen = targets.filter((el) => el.getBoundingClientRect().top < cutoff);
        onScreen.forEach(revealTarget);
      });
    }
  }

  /* ======================================================================
     13. Re-measure the lights once everything (fonts, images) has loaded
     ====================================================================== */

  if (lightHosts.length) {
    if (document.readyState === 'complete') lightHosts.forEach(buildLights);
    else window.addEventListener('load', () => lightHosts.forEach(buildLights), { once: true });
  }
})();
