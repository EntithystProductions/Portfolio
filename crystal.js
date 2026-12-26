/* The amethyst in the hero. A convex crystal is ray traced in a fragment shader: light enters,
   bounces around the facets, and leaves to hit the clip playing behind it and the headline. */
(() => {
  'use strict';
  const canvas = document.querySelector('[data-gem]');
  const spot = document.querySelector('[data-gem-spot]');
  if (!canvas || !spot) return;
  const hero = canvas.closest('.hero');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  let clips = [];
  try { clips = JSON.parse(canvas.dataset.clips); } catch { /* none */ }
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  const giveUp = () => { hero.classList.add('no-gem'); canvas.remove(); };
  if (!gl) { giveUp(); return; }

  /* ---------- geometry: six sides, two six-sided points, slightly irregular like a real one ---------- */
  const planes = [];
  const wobble = [.02, -.05, .035, -.015, .05, -.03];
  for (let i = 0; i < 6; i += 1) { const a = i * Math.PI / 3 + wobble[i]; planes.push(Math.cos(a), 0, Math.sin(a), .54 + wobble[i]); }
  [[1.3, .64], [-1.24, .5]].forEach(([tip, lean], end) => {
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 3 + wobble[(i + end * 2) % 6];
      const l = Math.hypot(1, lean);
      const ny = Math.sign(tip) * lean / l;
      planes.push(Math.cos(a) / l, ny, Math.sin(a) / l, ny * (tip + Math.sign(tip) * wobble[(i + 3) % 6] * 2.4));
    }
  });
  const N = planes.length / 4;

  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
precision highp float;
uniform vec2 uRes, uCen;
uniform float uR, uTime, uBass, uCut, uSeason, uGrow;
uniform mat3 uM;
uniform vec4 uP[${N}];
uniform sampler2D uText, uVid;

vec3 scene(vec2 h){
  vec2 u = h / vec2(3.1, 1.744) + .5;
  u = 1. - abs(mod(u, 2.) - 1.);
  vec3 c = texture2D(uVid, u).rgb;
  c = pow(c, vec3(.82)) * 1.12 + vec3(.05, .02, .1);
  vec2 t = (uCen + h * uR) / uRes;
  if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { vec4 w = texture2D(uText, t); c = mix(c, w.rgb / max(w.a, .001), w.a); }
  return c;
}
vec3 env(vec3 o, vec3 d){
  vec3 c = mix(vec3(.13, .05, .34), vec3(.58, .38, 1.), smoothstep(-.7, 1., d.y));
  c += vec3(1., .95, 1.) * 1.5 * smoothstep(.16, 0., abs(d.x - .52) - .09) * smoothstep(-.5, .2, d.y);
  c += vec3(.95, .45, 1.) * .9 * smoothstep(.14, 0., abs(d.x + .72) - .07);
  c += vec3(1.) * smoothstep(.75, .97, d.y);
  if (uSeason > 0.) {
    float a = atan(d.x, d.z) * 4.; float k = floor(a); vec2 q = vec2(fract(a) - .5, (d.y - .18 - .1 * sin(k * 2.4)) * 3.2);
    float lit = .55 + .45 * sin(uTime * 2.2 + k * 1.9) + uBass;
    vec3 hue = k - 3. * floor(k / 3.) < .5 ? vec3(1., .36, .54) : k - 3. * floor(k / 3.) < 1.5 ? vec3(1., .8, .36) : vec3(.36, .94, .77);
    c += hue * smoothstep(.34, .05, length(q)) * lit * 1.8 * uSeason;
  }
  if (d.z < -.12) { vec2 h = o.xy + d.xy / -d.z * (o.z + 1.5); c = mix(c, scene(h), smoothstep(-.12, -.42, d.z)); }
  return c;
}
void main(){
  vec2 q = (gl_FragCoord.xy - uCen) / (uR * uGrow);
  float slice = step(.1, q.y - q.x * .35) - step(q.y - q.x * .35, -.42);
  q.x += slice * uCut * .5;
  float r = length(q * vec2(1., .72));
  float halo = exp(-r * r * 2.4) * (.3 + uBass * .35);
  vec4 base = vec4(vec3(.55, .28, 1.) * halo, halo * .35);
  if (length(q) > 1.62) { gl_FragColor = base * smoothstep(2.6, 1.62, length(q)); return; }

  vec3 lo = uM * vec3(q, 4.);
  vec3 ld = uM * normalize(vec3(q * .08, -1.));
  float tn = -1e5, tn2 = -1e5, tf = 1e5; vec3 n = vec3(0.);
  for (int i = 0; i < ${N}; i++) {
    float dn = dot(uP[i].xyz, ld), t = (uP[i].w - dot(uP[i].xyz, lo)) / dn;
    if (dn < 0.) { if (t > tn) { tn2 = tn; tn = t; n = uP[i].xyz; } else if (t > tn2) tn2 = t; }
    else if (t < tf) tf = t;
  }
  float thick = tf - tn;
  if (thick <= 0.) { gl_FragColor = base; return; }

  vec3 pos = lo + ld * tn;
  float fres = .04 + .96 * pow(1. - max(0., dot(-ld, n)), 5.);
  vec3 wp = pos * uM;
  vec3 col = env(wp, normalize(reflect(ld, n) * uM)) * min(1., fres * 1.6 + .05);
  col += vec3(.9, .78, 1.) * smoothstep(.028, 0., tn - tn2) * .75;

  vec3 d = refract(ld, n, 1. / 1.42);
  float dist = 0., glint = 0.; bool done = false;
  vec3 deep = mix(vec3(.34, .62, .07), vec3(.75, 1.25, .16), smoothstep(-.6, 1.2, pos.y));
  for (int b = 0; b < 5; b++) {
    float t1 = 1e5, t2 = 1e5; vec3 m = vec3(0.);
    for (int i = 0; i < ${N}; i++) {
      float dn = dot(uP[i].xyz, d);
      if (dn > 1e-4) { float t = (uP[i].w - dot(uP[i].xyz, pos)) / dn; if (t < t1) { t2 = t1; t1 = t; m = uP[i].xyz; } else if (t < t2) t2 = t; }
    }
    t1 = max(t1, 0.); dist += t1; pos += d * t1;
    glint += smoothstep(.02, 0., t2 - t1) * exp(-float(b) * .8);
    vec3 tint = exp(-deep * dist * .46);
    vec3 g = refract(d, -m, 1.42);
    if (dot(g, g) > 0.) {
      vec3 rr = refract(d, -m, 1.385), bb = refract(d, -m, 1.465);
      if (dot(bb, bb) == 0.) bb = g;
      vec3 w = pos * uM;
      col += tint * vec3(env(w, rr * uM).r, env(w, g * uM).g, env(w, bb * uM).b) * (1. - fres);
      done = true; break;
    }
    d = reflect(d, -m);
  }
  if (!done) col += exp(-deep * dist * .46) * env(pos * uM, d * uM) * .8;
  col += vec3(.8, .6, 1.) * glint * .22;
  col += vec3(.45, .15, .9) * uBass * .35;
  col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - 1.) * .6);
  float a = smoothstep(0., .035, thick);
  gl_FragColor = mix(base, vec4(col, 1.), a);
}`;
  const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn('Crystal is off:', e.message); giveUp(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['uRes', 'uCen', 'uR', 'uTime', 'uBass', 'uCut', 'uSeason', 'uGrow', 'uM', 'uP', 'uText', 'uVid'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
  gl.uniform4fv(U.uP, planes); gl.uniform1i(U.uText, 0); gl.uniform1i(U.uVid, 1);
  gl.uniform1f(U.uSeason, document.documentElement.classList.contains('holiday') ? 1 : 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const texture = (unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(unit ? [90, 45, 180, 255] : [0, 0, 0, 0]));
  };
  texture(0); texture(1);
  const upload = (unit, source) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === 0);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); return true; } catch { return false; }
  };

  /* ---------- the headline, copied into a texture so the crystal can bend it ---------- */
  const paper = document.createElement('canvas'), pen = paper.getContext('2d');
  let box = { width: 1, height: 1, left: 0, top: 0 };
  const drawText = () => {
    const k = Math.min(1, 1200 / box.width);
    const w = Math.round(box.width * k), h = Math.round(box.height * k);
    if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; }
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, w, h);
    const here = hero.getBoundingClientRect();
    const title = hero.querySelector('h1');
    if (!title) return;
    const size = parseFloat(getComputedStyle(title).fontSize) * k;
    pen.font = `800 ${size}px Anybody, sans-serif`; pen.textBaseline = 'alphabetic';
    title.querySelectorAll('.ch').forEach((c) => {
      const r = c.getBoundingClientRect(), natural = pen.measureText(c.textContent).width || 1;
      pen.fillStyle = c.closest('.second') ? '#F28BFF' : '#FBF8FF';
      pen.setTransform(r.width * k / natural, 0, 0, 1, (r.left - here.left) * k, (r.top - here.top + r.height / 2) * k + size * .34);
      pen.fillText(c.textContent, 0, 0);
    });
    upload(0, paper);
  };

  /* ---------- the clip inside ---------- */
  const button = hero.querySelector('[data-next-clip]'), name = hero.querySelector('[data-clip-name]');
  const video = document.createElement('video');
  video.muted = true; video.loop = true; video.playsInline = true;
  let current = 0, fresh = false, cut = 0, spin = 0;
  const show = (i) => {
    current = (i + clips.length) % clips.length;
    const clip = clips[current];
    if (name) name.textContent = clip.title;
    fresh = false;
    if (clip.poster) { const im = new Image(); const mine = current; im.onload = () => { if (!fresh && mine === current) { upload(1, im); if (still) once(); } }; im.src = clip.poster; }
    if (clip.video && !still && !saveData) { video.src = clip.video; video.play().catch(() => {}); } else video.removeAttribute('src');
  };
  const next = () => { if (clips.length) { cut = 1; spin += 5.5; show(current + 1); } };
  if (clips.length) show(0);
  if (button && clips.length) { button.hidden = clips.length < 2; button.addEventListener('click', next); }

  /* ---------- placement, size, quality ---------- */
  const fixed = Number(new URLSearchParams(location.search).get('quality'));       // ?quality=1 holds the resolution, for testing
  let quality = fixed || Math.min(devicePixelRatio || 1, 1.5), home = { x: 0, y: 0, r: 100 };
  const measure = () => {
    box = { width: hero.clientWidth, height: hero.clientHeight };
    const h = hero.getBoundingClientRect(), s = spot.getBoundingClientRect();
    home = { x: s.left - h.left + s.width / 2, y: s.top - h.top + s.height / 2, r: Math.min(s.height / 2.5, s.width / 1.45) };
    canvas.width = Math.round(box.width * quality); canvas.height = Math.round(box.height * quality);
    gl.viewport(0, 0, canvas.width, canvas.height);
    drawText();
  };
  const at = { x: 0, y: 0 }, mouse = { x: 0, y: 0, on: false };
  hero.addEventListener('pointermove', (e) => {
    if (!fine) return;
    const h = hero.getBoundingClientRect();
    mouse.x = e.clientX - h.left; mouse.y = e.clientY - h.top; mouse.on = true;
    hero.classList.toggle('on-gem', !e.target.closest('a, button') && Math.hypot((mouse.x - home.x - at.x) / .6, (mouse.y - home.y - at.y) / 1.2) < home.r);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { mouse.on = false; });
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const h = hero.getBoundingClientRect();
    if (Math.hypot((e.clientX - h.left - home.x - at.x) / .6, (e.clientY - h.top - home.y - at.y) / 1.2) < home.r) next();
  });

  let yaw = .5, tiltX = 0, lean = .3, grow = still ? 1 : 0, bass = 0;
  const mat = (a, x, z) => {
    const [ca, sa, cx, sx, cz, sz] = [Math.cos(a), Math.sin(a), Math.cos(x), Math.sin(x), Math.cos(z), Math.sin(z)];
    // world = Rz * Rx * Ry; the shader wants world to local, so columns here are rows of the forward matrix
    const f = [[cz * ca - sz * sx * sa, -sz * cx, cz * sa + sz * sx * ca], [sz * ca + cz * sx * sa, cz * cx, sz * sa - cz * sx * ca], [-cx * sa, sx, cx * ca]];
    return [f[0][0], f[0][1], f[0][2], f[1][0], f[1][1], f[1][2], f[2][0], f[2][1], f[2][2]];
  };
  const draw = (t) => {
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uCen, (home.x + at.x) * quality, canvas.height - (home.y + at.y) * quality);
    gl.uniform1f(U.uR, home.r * quality); gl.uniform1f(U.uTime, t % 1000); gl.uniform1f(U.uBass, bass);
    gl.uniform1f(U.uCut, cut); gl.uniform1f(U.uGrow, Math.max(.02, grow));
    gl.uniformMatrix3fv(U.uM, false, mat(yaw, tiltX, lean));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const once = () => { measure(); draw(1); };

  let seen = true, last = 0, slow = 0, count = 0, version = -1, born = 0;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) video.play?.().catch(() => {}); else video.pause(); }).observe(hero);
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!seen || document.hidden) { last = 0; return; }
    const gap = last ? now - last : 16; last = now;
    const dt = Math.min(.05, gap / 1000), t = now / 1000;
    born += dt;
    // drop the resolution if this device cannot keep up
    count += 1; slow += gap;
    if (count === 45) { if (!fixed && slow / 45 > 24 && quality > .4) { quality = Math.max(.4, quality * .72); measure(); } count = 0; slow = 0; }
    const m = window.Music?.on ? window.Music : null;
    bass += ((m ? m.bass : 0) - bass) * Math.min(1, dt * 12);
    const wide = innerWidth > 900;
    const tx = mouse.on && wide ? (mouse.x - home.x) * .3 : 0, ty = mouse.on && wide ? (mouse.y - home.y) * .16 : 0;
    at.x += (tx - at.x) * Math.min(1, dt * 3.2); at.y += (ty + Math.sin(t * .9) * 7 - at.y) * Math.min(1, dt * 3.2);
    spin *= 1 - Math.min(1, dt * 1.9);
    yaw += (.22 + spin + bass * .8) * dt + (scrollY - (frame.y || 0)) * .0016; frame.y = scrollY;
    const nx = mouse.on ? mouse.x / box.width - .5 : 0, ny = mouse.on ? mouse.y / box.height - .5 : 0;
    tiltX += (ny * .7 - tiltX) * Math.min(1, dt * 4); lean += (.3 - nx * .5 - lean) * Math.min(1, dt * 4);
    cut *= 1 - Math.min(1, dt * 7); if (cut < .004) cut = 0;
    const g = Math.min(1, Math.max(0, (born - .25) / 1.3)); grow = 1 - (1 - g) ** 4 * (1 - g * .2) + Math.sin(g * Math.PI) * .06;
    if (video.readyState >= 2 && !video.paused) fresh = upload(1, video);
    if (window.Elastic && version !== window.Elastic.version) { version = window.Elastic.version; drawText(); }
    draw(t);
  };
  canvas.addEventListener('webglcontextlost', giveUp);
  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(still ? once : measure, 80); }).observe(hero);
  (document.fonts?.ready || Promise.resolve()).then(() => { if (still) once(); else { measure(); requestAnimationFrame(frame); } });
})();
