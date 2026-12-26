/* Turns content.json into the page. Used by build.mjs (deploy) and admin/ (live preview). */

const f = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });
const list = (key, label, itemName, fields, titleKey = 'title') => ({ key, label, type: 'list', itemName, fields, titleKey });

/* Widget registry: the admin builds its forms from this, so a new widget type only needs an entry here. */
export const WIDGETS = {
  hero: {
    name: 'Hero with crystal', icon: '▶', about: 'Headline with a 3D crystal that plays your clips inside it.',
    fields: [
      f('status', 'Availability line'), f('line1', 'Headline, first line'), f('line2', 'Headline, second line'),
      f('sub', 'Intro text', 'area'), f('primary', 'Main button label'), f('primaryLink', 'Main button link'),
      f('secondary', 'Second button label'), f('secondaryLink', 'Second button link'),
      list('clips', 'Clips inside the crystal', 'clip', [f('title', 'Name'), f('video', 'Video file', 'video'), f('preview', 'Small silent version (optional, loads faster)', 'video'), f('poster', 'Still image', 'image')]),
    ],
    defaults: { line1: 'Your idea.', line2: 'Made real.', clips: [] },
  },
  ticker: {
    name: 'Scrolling strip', icon: '⇆', about: 'A moving line of short words.',
    fields: [f('words', 'Words, one per line', 'lines')], defaults: { words: ['Long-form', 'Shorts'] },
  },
  videos: {
    name: 'Videos', icon: '▦', about: 'Up to four YouTube videos stack up large. Anything else becomes a sideways reel.',
    fields: [list('items', 'Videos', 'video', [
      f('title', 'Title'), f('youtube', 'YouTube link or ID'), f('video', 'Or a video file', 'video'), f('preview', 'Small silent version for hovering (optional)', 'video'),
      f('poster', 'Thumbnail (optional for YouTube)', 'image'), f('link', 'Or just a link'),
      f('kicker', 'Small line above the title'), f('desc', 'Description', 'area'), f('tags', 'Tags, comma separated'),
    ])],
    defaults: { title: 'New videos', items: [] },
  },
  cards: {
    name: 'Cards', icon: '▤', about: 'Services get a live format viewer. Cards that all have links become a big link list.',
    fields: [list('items', 'Cards', 'card', [
      f('title', 'Title'), f('tag', 'Small line'), f('desc', 'Description', 'area'),
      f('link', 'Link (makes the card clickable)'), f('linkLabel', 'Link label'),
    ])],
    defaults: { title: 'New cards', items: [] },
  },
  about: {
    name: 'About', icon: '☺', about: 'Your story, skills and process.',
    fields: [f('text', 'Text (blank line starts a new paragraph)', 'area'), f('chips', 'Skills, one per line', 'lines'), f('steps', 'Process steps, one per line', 'lines')],
    defaults: { title: 'About', text: '', chips: [], steps: [] },
  },
  howto: {
    name: 'How it works', icon: '➊', about: 'Numbered steps that show a new client what to do.',
    fields: [list('items', 'Steps', 'step', [f('title', 'Step'), f('text', 'What happens', 'area')])],
    defaults: { title: 'How it works', items: [] },
  },
  contact: {
    name: 'Contact', icon: '✉', about: 'Email button with a copy option and details.',
    fields: [f('text', 'Text', 'area'), list('facts', 'Details', 'detail', [f('title', 'Label'), f('value', 'Value')])],
    defaults: { title: 'Get in touch', text: '', facts: [] },
  },
  compare: {
    name: 'Before and after', icon: '◧', about: 'A slider comparing two frames, good for colour grades.',
    fields: [f('before', 'Before image', 'image'), f('after', 'After image', 'image'), f('beforeLabel', 'Before label'), f('afterLabel', 'After label')],
    defaults: { title: 'Before and after', beforeLabel: 'Raw', afterLabel: 'Graded' },
  },
  stats: {
    name: 'Numbers', icon: '#', about: 'Big figures that count up.',
    fields: [list('items', 'Numbers', 'number', [f('value', 'Number, e.g. 120+'), f('title', 'What it counts')])],
    defaults: { title: '', items: [] },
  },
  quotes: {
    name: 'Client quotes', icon: '❝', about: 'Feedback from people you edited for.',
    fields: [list('items', 'Quotes', 'quote', [f('text', 'Quote', 'area'), f('title', 'Who said it')])],
    defaults: { title: 'What clients say', items: [] },
  },
  faq: {
    name: 'Questions', icon: '?', about: 'Questions that open to show the answer.',
    fields: [list('items', 'Questions', 'question', [f('title', 'Question'), f('text', 'Answer', 'area')])],
    defaults: { title: 'Questions', items: [] },
  },
  gallery: {
    name: 'Image gallery', icon: '▣', about: 'Thumbnails or stills.',
    fields: [list('items', 'Images', 'image', [f('image', 'Image', 'image'), f('title', 'Caption')])],
    defaults: { title: 'Gallery', items: [] },
  },
  text: {
    name: 'Text block', icon: '¶', about: 'A heading with paragraphs and an optional button.',
    fields: [f('text', 'Text (blank line starts a new paragraph)', 'area'), f('button', 'Button label'), f('buttonLink', 'Button link')],
    defaults: { title: 'New section', text: '' },
  },
  banner: {
    name: 'Announcement', icon: '★', about: 'A highlighted message, e.g. a holiday offer.',
    fields: [f('text', 'Message', 'area'), f('button', 'Button label'), f('buttonLink', 'Button link')],
    defaults: { title: 'Holiday slots are open', text: '' },
  },
};

/* Fields every widget has, shown first in the editor. */
export const COMMON_FIELDS = [
  f('title', 'Heading'), f('note', 'Line under the heading'),
  f('nav', 'Menu label (blank keeps it out of the menu)'),
  f('season', 'When to show it', 'select', { options: [['always', 'All year'], ['holiday', 'Only December 1 to January 15'], ['offseason', 'Only outside the holidays']] }),
];

export const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Only web, mail, anchor and relative addresses get through. */
export const safeUrl = (v = '') => {
  const url = String(v).trim();
  if (!url) return '';
  if (/^(https?:|mailto:|#)/i.test(url)) return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return '';
  return url;
};

export const youtubeId = (v = '') => {
  const s = String(v).trim();
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : '');
};

/* Only a real fiverr.com address becomes the order button. */
export const fiverrUrl = (site) => (/^https:\/\/([a-z]+\.)?fiverr\.com\/\S+$/i.test(String(site.fiverr || '').trim()) ? site.fiverr.trim() : '');
const orderButton = (site, fallbackLabel, fallbackLink, extra = '') => {
  const url = fiverrUrl(site);
  const label = url ? 'Order on Fiverr' : fallbackLabel;
  const href = url || safeUrl(fallbackLink);
  return label && href ? `<a class="btn btn-primary ${extra}" href="${esc(href)}"${ext(href)}><span>${esc(label)}</span></a>` : '';
};

const paras = (t = '') => String(t).split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p>${esc(p.trim())}</p>`).join('');
const arr = (v) => (Array.isArray(v) ? v : []);
const ext = (url) => (/^https?:/i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : '');
const button = (label, link, kind = 'primary') => {
  const url = safeUrl(link);
  return label && url ? `<a class="btn btn-${kind}" href="${esc(url)}"${ext(url)}><span>${esc(label)}</span></a>` : '';
};
const img = (src, alt, extra = '') => `<img src="${esc(safeUrl(src))}" alt="${esc(alt)}" width="1280" height="720" loading="lazy" decoding="async"${extra}>`;

const head = (w) => (w.title || w.note ? `<header class="section-head">
  ${w.title ? `<h2 id="${w.id}-title" data-elastic>${esc(w.title)}</h2>` : ''}
  ${w.note ? `<p data-reveal>${esc(w.note)}</p>` : ''}
</header>` : '');

const section = (w, inner, cls = '') => `<section class="section ${cls}" id="${w.id}" data-widget="${w.type}"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}${w.title ? ` aria-labelledby="${w.id}-title"` : ''}>
<div class="shell">${head(w)}${inner}</div></section>`;

const tagList = (v) => {
  const tags = String(v.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return tags.length ? `<ul class="tags">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
};
const thumb = (v) => {
  const yt = youtubeId(v.youtube);
  const video = safeUrl(v.video);
  const link = safeUrl(v.link);
  const title = v.title || 'Untitled';
  const poster = v.poster || (yt ? `https://img.youtube.com/vi/${yt}/maxresdefault.jpg` : '');
  const picture = poster ? img(poster, '') : `<span class="art" aria-hidden="true">${esc(title)}</span>`;
  const play = '<span class="play" aria-hidden="true"></span>';
  if (yt) return `<button type="button" class="thumb" data-youtube="${yt}" aria-label="Play ${esc(title)}">${picture}${play}</button>`;
  if (video) return `<button type="button" class="thumb" data-video="${esc(video)}" data-preview="${esc(safeUrl(v.preview) || video)}" aria-label="Play ${esc(title)}">${picture}${play}</button>`;
  if (link) return `<a class="thumb" href="${esc(link)}"${ext(link)} aria-label="${esc(title)}">${picture}</a>`;
  return `<div class="thumb">${picture}</div>`;
};
const caption = (v) => `<div class="caption">${v.kicker ? `<p class="kicker">${esc(v.kicker)}</p>` : ''}<h3>${esc(v.title || 'Untitled')}</h3>${v.desc ? `<p>${esc(v.desc)}</p>` : ''}${tagList(v)}</div>`;

/* Every uploaded clip on the page, reused inside the crystal and the format viewer. */
const allClips = (content) => {
  const seen = new Set();
  return arr(content.widgets).filter((x) => !x.hidden).flatMap((x) => (x.type === 'videos' ? arr(x.items) : x.type === 'hero' ? arr(x.clips) : []))
    .filter((c) => c.video && safeUrl(c.video) && !seen.has(c.video) && seen.add(c.video));
};

/* Which demonstration a service gets in the format viewer, read from its own words. */
const demoFor = (c) => {
  const t = `${c.title} ${c.tag}`.toLowerCase();
  if (/vertical|short|reel|tiktok/.test(t)) return 'captions';
  if (/cinema|film/.test(t)) return 'cinema';
  if (/gam|montage|energy/.test(t)) return 'punch';
  if (/kinetic|motion|text|title/.test(t)) return 'type';
  if (/inform|document|explain/.test(t)) return 'info';
  if (/long|youtube|creator/.test(t)) return 'chapters';
  return 'plain';
};
const ratioFor = (c) => {
  const m = `${c.tag} ${c.title}`.match(/(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)/);
  const r = m ? Number(m[1]) / Number(m[2]) : 16 / 9;
  return r > .3 && r < 4 ? r.toFixed(3) : '1.778';
};

const RENDER = {
  hero(w, site, content) {
    const clips = arr(w.clips).filter((c) => safeUrl(c.poster) || safeUrl(c.video));
    const facts = arr(arr(content.widgets).find((x) => x.type === 'contact' && !x.hidden)?.facts);
    const data = JSON.stringify(clips.map((c) => ({ title: c.title || '', video: safeUrl(c.preview) || safeUrl(c.video), poster: safeUrl(c.poster) })));
    return `<section class="hero" id="${w.id}" data-widget="hero" aria-labelledby="${w.id}-title">
<canvas class="gem" data-gem data-clips="${esc(data)}" aria-hidden="true"></canvas>
<div class="shell">
  <p class="hello"><span data-hello>Welcome in.</span> <span class="season-chip holiday-only" data-countdown></span></p>
  <h1 id="${w.id}-title" data-elastic data-fit=".8"><span class="line">${esc(w.line1)}</span> <span class="line second">${esc(w.line2)}</span></h1>
  <div class="gem-spot" data-gem-spot></div>
  <div class="hero-foot">
    <div><p class="hero-sub">${esc(w.sub)}</p>
      <div class="actions">${orderButton(site, w.primary, w.primaryLink)}${button(w.secondary, w.secondaryLink, 'ghost')}</div></div>
    <dl class="facts">${w.status ? `<div class="status"><dt>Right now</dt><dd>${esc(w.status)}</dd></div>` : ''}${facts.map((x) => `<div><dt>${esc(x.title)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>
  ${clips.length ? `<button type="button" class="next-clip" data-next-clip hidden><span>In the crystal: <b data-clip-name>${esc(clips[0].title)}</b></span><span class="next-label">Cut to next clip</span></button>` : ''}
  </div>
</div></section>`;
  },
  ticker(w) {
    const run = `<span>${arr(w.words).map((x, i) => `<i class="w${i % 3}">${esc(x)}</i>`).join('')}</span>`;
    return `<div class="ticker" id="${w.id}" data-widget="ticker"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''} aria-hidden="true"><div class="ticker-track" data-ticker>${run}${run}${run}</div></div>`;
  },
  videos(w) {
    const items = arr(w.items);
    // a few full videos get a big stacked cut each; anything longer becomes a reel to drag through
    if (items.length && items.length <= 4 && items.every((v) => youtubeId(v.youtube))) {
      return section(w, `<div class="stack">${items.map((v, i) => `<article class="stack-card tone-${i % 3}" data-stack>${thumb(v)}${caption(v)}</article>`).join('')}</div>`, 'section-stack');
    }
    return section(w, `<div class="reel" data-reel tabindex="0" role="group" aria-label="${esc(w.title || 'Videos')}, scrolls sideways">${items.map((v) => `<article class="frame">${thumb(v)}${caption(v)}</article>`).join('')}</div>`, 'section-reel');
  },
  cards(w, site, content) {
    const items = arr(w.items);
    if (items.length && items.every((c) => safeUrl(c.link))) {
      return section(w, `<ul class="doors">${items.map((c) => { const url = safeUrl(c.link); return `<li data-reveal><a href="${esc(url)}"${ext(url)}><strong>${esc(c.title)}</strong><span class="door-info">${c.tag ? `<span class="kicker">${esc(c.tag)}</span>` : ''}${esc(c.desc)}</span><span class="door-go">${esc(c.linkLabel || 'Open')}</span></a></li>`; }).join('')}</ul>`, 'section-doors');
    }
    const clips = allClips(content);
    const viewer = clips.length ? `<div class="viewer" aria-hidden="true"><div class="viewer-frame" data-viewer>
      <video muted loop playsinline preload="none"></video><div class="overlay" data-overlay></div></div><p class="viewer-ratio" data-ratio></p></div>` : '';
    return section(w, `<div class="formats${viewer ? '' : ' no-viewer'}"${viewer ? ' data-formats' : ''}>${viewer}<ul>${items.map((c, i) => {
      const clip = clips[i % Math.max(1, clips.length)] || {};
      const url = safeUrl(c.link);
      return `<li data-format="${demoFor(c)}" data-aspect="${ratioFor(c)}" data-src="${esc(safeUrl(clip.preview) || safeUrl(clip.video))}" data-poster="${esc(safeUrl(clip.poster))}"><h3>${esc(c.title)}</h3>${c.tag ? `<p class="kicker">${esc(c.tag)}</p>` : ''}${c.desc ? `<p>${esc(c.desc)}</p>` : ''}${url ? `<a class="text-link" href="${esc(url)}"${ext(url)}>${esc(c.linkLabel || 'Open')}</a>` : ''}</li>`;
    }).join('')}</ul></div>`, 'section-formats');
  },
  about: (w) => section(w, `<div class="about">
    <div class="story" data-read>${paras(w.text)}</div>
    ${arr(w.steps).length ? `<ol class="process" data-process>${arr(w.steps).map((s) => `<li><span>${esc(s)}</span></li>`).join('')}</ol>` : ''}
    ${arr(w.chips).length ? `<ul class="chips">${arr(w.chips).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
  </div>`, 'section-about'),
  howto: (w) => section(w, `<ol class="tracks" data-tracks style="--n:${Math.max(1, arr(w.items).length)}">${arr(w.items).map((x, i) => `<li class="track-clip tone-${i % 3}" style="--i:${i}"><b aria-hidden="true">${i + 1}</b><div><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></div></li>`).join('')}</ol>`, 'section-howto'),
  contact(w, site) {
    const mail = esc(site.email);
    const url = fiverrUrl(site);
    const showMail = !url || site.showEmail !== 'no';
    return section(w, `<div class="contact">
    <div class="contact-text">${paras(w.text)}
      <div class="actions">${url ? orderButton(site, '', '', 'btn-light') : `<a class="btn btn-light" href="mailto:${mail}?subject=Video%20project"><span>Email me your idea</span></a>`}
      ${showMail ? `<button type="button" class="btn btn-ghost" data-copy="${mail}"><span data-copy-label aria-live="polite">Copy email</span></button>` : ''}</div>
      ${showMail ? `<p class="mail-line"><a href="mailto:${mail}">${mail}</a></p>` : ''}</div>
    <dl class="facts">${arr(w.facts).map((x) => `<div><dt>${esc(x.title)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>
  </div>`, 'section-contact');
  },
  compare: (w) => section(w, w.before && w.after ? `<div class="compare" data-compare data-reveal style="--cut:50%">
    ${img(w.after, w.afterLabel || 'After')}<div class="compare-before">${img(w.before, w.beforeLabel || 'Before')}</div>
    <span class="compare-label left" aria-hidden="true">${esc(w.beforeLabel)}</span><span class="compare-label right" aria-hidden="true">${esc(w.afterLabel)}</span>
    <input type="range" min="0" max="100" value="50" aria-label="Move the divider between before and after"></div>` : ''),
  stats: (w) => section(w, `<dl class="stats">${arr(w.items).map((s) => `<div data-reveal><dt>${esc(s.title)}</dt><dd data-count>${esc(s.value)}</dd></div>`).join('')}</dl>`),
  quotes: (w) => section(w, `<div class="grid">${arr(w.items).map((q) => `<figure class="card quote" data-reveal><blockquote>${paras(q.text)}</blockquote><figcaption>${esc(q.title)}</figcaption></figure>`).join('')}</div>`),
  faq: (w) => section(w, `<div class="faq">${arr(w.items).map((q) => `<details data-reveal><summary>${esc(q.title)}</summary><div class="answer">${paras(q.text)}</div></details>`).join('')}</div>`),
  gallery: (w) => section(w, `<div class="grid">${arr(w.items).filter((g) => g.image).map((g) => `<figure class="card shot" data-reveal><button type="button" class="thumb" data-image="${esc(safeUrl(g.image))}" aria-label="Enlarge ${esc(g.title || 'image')}">${img(g.image, g.title)}</button>${g.title ? `<figcaption>${esc(g.title)}</figcaption>` : ''}</figure>`).join('')}</div>`),
  text: (w) => section(w, `<div class="prose" data-reveal>${paras(w.text)}<div class="actions">${button(w.button, w.buttonLink)}</div></div>`),
  banner: (w) => `<aside class="section banner-wrap" id="${w.id}" data-widget="banner"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}><div class="shell"><div class="banner" data-reveal>
    <div><h2>${esc(w.title)}</h2>${paras(w.text)}</div>${button(w.button, w.buttonLink)}</div></div></aside>`,
};

export const visibleWidgets = (content) => arr(content.widgets).filter((w) => !w.hidden && RENDER[w.type])
  .map((w) => ({ ...w, id: String(w.id).replace(/[^\w-]/g, '') }));

export function renderPage(content, template, version = 'dev') {
  const site = content.site || {};
  const widgets = visibleWidgets(content);
  // the page timeline: one clip per section, in order
  const nav = widgets.filter((w) => w.type === 'hero' || w.nav || w.title).map((w, i) => `<a href="#${w.id}" class="tone-${i % 3}" title="${esc(w.nav || w.title || 'Intro')}"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}><span>${esc(w.nav || (w.type === 'hero' ? 'Intro' : w.title))}</span></a>`).join('');
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: site.name, url: site.url, email: site.email, sameAs: arr(site.sameAs) }).replace(/</g, '\\u003c');
  const slots = {
    title: esc(site.title), description: esc(site.description), url: esc(site.url), name: esc(site.name),
    brand: esc(site.brand), brandSub: esc(site.brandSub), tagline: esc(site.tagline), email: esc(site.email),
    holiday: ['on', 'off'].includes(site.holiday) ? site.holiday : 'auto',
    greeting: esc(site.greeting), image: esc(new URL(safeUrl(site.shareImage) || 'assets/icon-512.png', site.url || 'https://example.com/').href),
    cta: orderButton(site, 'Start a project', '#contact', 'btn-head'),
    dock: orderButton(site, 'Start a project', '#contact'),
    footmail: fiverrUrl(site) && site.showEmail === 'no' ? '' : `<p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>`,
    nav, main: widgets.map((w) => RENDER[w.type](w, site, content)).join('\n'),
    radio: JSON.stringify(arr(site.tracks).filter((t) => safeUrl(t.src))).replace(/</g, '\\u003c'),
    jsonLd, v: version,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in slots ? slots[k] : m));
}
