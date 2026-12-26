/* Turns content.json into the page. Used by build.mjs (deploy) and admin/ (live preview). */

const f = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });
const list = (key, label, itemName, fields, titleKey = 'title') => ({ key, label, type: 'list', itemName, fields, titleKey });

/* Widget registry: the admin builds its forms from this, so a new widget type only needs an entry here. */
export const WIDGETS = {
  hero: {
    name: 'Hero with timeline', icon: '▶', about: 'Headline plus a timeline visitors can scrub through your clips.',
    fields: [
      f('status', 'Availability line'), f('line1', 'Headline, first line'), f('line2', 'Headline, second line'),
      f('sub', 'Intro text', 'area'), f('primary', 'Main button label'), f('primaryLink', 'Main button link'),
      f('secondary', 'Second button label'), f('secondaryLink', 'Second button link'),
      list('clips', 'Timeline clips', 'clip', [f('title', 'Name'), f('video', 'Video file', 'video'), f('poster', 'Still image', 'image')]),
    ],
    defaults: { line1: 'Your idea.', line2: 'Made real.', clips: [] },
  },
  ticker: {
    name: 'Scrolling strip', icon: '⇆', about: 'A moving line of short words.',
    fields: [f('words', 'Words, one per line', 'lines')], defaults: { words: ['Long-form', 'Shorts'] },
  },
  videos: {
    name: 'Video grid', icon: '▦', about: 'YouTube videos, uploaded clips or links.',
    fields: [list('items', 'Videos', 'video', [
      f('title', 'Title'), f('youtube', 'YouTube link or ID'), f('video', 'Or a video file', 'video'),
      f('poster', 'Thumbnail (optional for YouTube)', 'image'), f('link', 'Or just a link'),
      f('kicker', 'Small line above the title'), f('desc', 'Description', 'area'), f('tags', 'Tags, comma separated'),
    ])],
    defaults: { title: 'New videos', items: [] },
  },
  cards: {
    name: 'Cards', icon: '▤', about: 'Services, channels, packages or prices.',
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

const head = (w) => (w.title || w.note ? `<header class="section-head" data-reveal="wipe">
  <span class="lights" data-lights aria-hidden="true"></span>
  ${w.title ? `<h2 id="${w.id}-title">${esc(w.title)}</h2>` : ''}
  ${w.note ? `<p>${esc(w.note)}</p>` : ''}
</header>` : '');

const section = (w, inner, cls = '') => `<section class="section ${cls}" id="${w.id}" data-widget="${w.type}"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}${w.title ? ` aria-labelledby="${w.id}-title"` : ''}>
<div class="shell">${head(w)}${inner}</div></section>`;

const videoCard = (v) => {
  const yt = youtubeId(v.youtube);
  const video = safeUrl(v.video);
  const link = safeUrl(v.link);
  const title = v.title || 'Untitled';
  const poster = v.poster || (yt ? `https://img.youtube.com/vi/${yt}/maxresdefault.jpg` : '');
  const picture = poster ? img(poster, '') : `<span class="art">${esc(title)}</span>`;
  const play = '<span class="play" aria-hidden="true"></span>';
  let thumb = `<div class="thumb">${picture}</div>`;
  if (yt) thumb = `<button type="button" class="thumb" data-youtube="${yt}" aria-label="Play ${esc(title)}">${picture}${play}</button>`;
  else if (video) thumb = `<button type="button" class="thumb" data-video="${esc(video)}" aria-label="Play ${esc(title)}">${picture}${play}</button>`;
  else if (link) thumb = `<a class="thumb" href="${esc(link)}"${ext(link)} aria-label="${esc(title)}">${picture}</a>`;
  const tags = String(v.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
  return `<article class="card video-card" data-reveal data-tilt>${thumb}<div class="card-body">
  ${v.kicker ? `<p class="kicker">${esc(v.kicker)}</p>` : ''}<h3>${esc(title)}</h3>
  ${v.desc ? `<p>${esc(v.desc)}</p>` : ''}
  ${tags.length ? `<ul class="tags">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
</div></article>`;
};

const RENDER = {
  hero(w, site, content) {
    const clips = arr(w.clips).filter((c) => c.video || c.poster);
    const first = clips[0];
    // floating stills around the headline, taken from the work itself
    const stills = arr(content.widgets).filter((x) => x.type === 'videos' && !x.hidden).flatMap((x) => arr(x.items)).filter((v) => v.poster && safeUrl(v.poster)).slice(0, 4);
    const facts = arr(arr(content.widgets).find((x) => x.type === 'contact' && !x.hidden)?.facts);
    return `<section class="hero" id="${w.id}" data-widget="hero" aria-labelledby="${w.id}-title">
<div class="floaters" aria-hidden="true">${stills.map((v, i) => `<span class="floater floater-${i + 1}" data-depth="${[34, -26, -40, 22][i]}"><img src="${esc(safeUrl(v.poster))}" alt="" width="1280" height="720"></span>`).join('')}</div>
<div class="shell">
  <div class="hero-copy">
    <p class="hello" data-hello>Welcome in</p>
    <p class="status-row">${w.status ? `<span class="status"><i aria-hidden="true"></i>${esc(w.status)}</span>` : ''}<span class="season-chip holiday-only" data-countdown></span></p>
    <h1 id="${w.id}-title" class="hero-title" data-letters><span class="cut"><span>${esc(w.line1)}</span></span> <span class="cut accent"><span>${esc(w.line2)}</span></span></h1>
    <p class="hero-sub">${esc(w.sub)}</p>
    <div class="actions">${orderButton(site, w.primary, w.primaryLink, 'btn-big')}${button(w.secondary, w.secondaryLink, 'ghost btn-big')}</div>
    ${facts.length ? `<ul class="assurances">${facts.map((x) => `<li><span>${esc(x.title)}</span> ${esc(x.value)}</li>`).join('')}</ul>` : ''}
  </div>
  ${first ? `<div class="editor-wrap" data-rise><div class="editor" data-editor aria-label="Preview timeline of ${esc(site.name)} clips" role="group">
    <div class="monitor">
      <video data-monitor muted playsinline preload="none" poster="${esc(safeUrl(first.poster))}" aria-label="Clip preview"></video>
      <p class="monitor-name" data-clip-name>${esc(first.title)}</p>
    </div>
    <div class="transport">
      <button type="button" class="transport-play" data-play aria-pressed="false"><span class="visually-hidden">Play timeline</span></button>
      <output class="timecode" data-timecode>00:00:00</output>
      <span class="transport-hint">Drag the timeline to scrub</span>
    </div>
    <div class="timeline" data-timeline>
      <div class="ruler" aria-hidden="true"></div>
      <div class="track track-video">${clips.map((c, i) => `<button type="button" class="clip" data-clip="${i}" data-src="${esc(safeUrl(c.video))}" data-poster="${esc(safeUrl(c.poster))}" data-name="${esc(c.title)}" style="--i:${i}"><span>${esc(c.title)}</span></button>`).join('')}</div>
      <div class="track track-audio" data-wave aria-hidden="true"></div>
      <div class="playhead" data-playhead role="slider" tabindex="0" aria-label="Timeline position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    </div>
  </div></div>` : ''}
</div></section>`;
  },
  ticker(w) {
    const run = `<span>${arr(w.words).map((x) => `<i>${esc(x)}</i>`).join('')}</span>`;
    return `<div class="ticker" id="${w.id}" data-widget="ticker"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''} aria-hidden="true"><div class="ticker-track" data-ticker>${run}${run}${run}</div></div>`;
  },
  videos: (w) => section(w, `<div class="grid${arr(w.items).length === 3 ? ' is-feature' : ''}">${arr(w.items).map(videoCard).join('')}</div>`),
  cards: (w) => section(w, `<div class="grid">${arr(w.items).map((c) => {
    const url = safeUrl(c.link);
    const tag = url ? 'a' : 'article';
    return `<${tag} class="card info-card" data-reveal data-tilt${url ? ` href="${esc(url)}"${ext(url)}` : ''}>
    ${c.tag ? `<p class="kicker">${esc(c.tag)}</p>` : ''}<h3>${esc(c.title)}</h3>${c.desc ? `<p>${esc(c.desc)}</p>` : ''}
    ${url ? `<span class="card-go">${esc(c.linkLabel || 'Open')}</span>` : ''}</${tag}>`;
  }).join('')}</div>`),
  about: (w) => section(w, `<div class="about">
    <div class="prose" data-reveal>${paras(w.text)}
      <ul class="chips">${arr(w.chips).map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
    ${arr(w.steps).length ? `<ol class="steps" data-reveal="steps">${arr(w.steps).map((s, i) => `<li style="--i:${i}">${esc(s)}</li>`).join('')}</ol>` : ''}
  </div>`),
  howto: (w) => section(w, `<ol class="howto" data-line>${arr(w.items).map((x, i) => `<li class="card howto-card" data-reveal data-tilt style="--i:${i}"><b aria-hidden="true">${i + 1}</b><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p></li>`).join('')}</ol>`, 'section-howto'),
  contact(w, site) {
    const mail = esc(site.email);
    const url = fiverrUrl(site);
    const showMail = !url || site.showEmail !== 'no';
    return section(w, `<div class="contact-card" data-reveal>
    <div>${paras(w.text)}
      <div class="actions">${url ? orderButton(site, '', '', 'btn-big') : (showMail ? `<a class="btn btn-primary btn-big" href="mailto:${mail}?subject=Video%20project"><span>Email me your idea</span></a>` : '')}
      ${showMail ? `<button type="button" class="btn btn-ghost btn-big" data-copy="${mail}"><span data-copy-label aria-live="polite">Copy email</span></button>` : ''}</div>
      ${showMail ? `<p class="mail-line"><a href="mailto:${mail}">${mail}</a></p>` : ''}</div>
    <dl>${arr(w.facts).map((x) => `<div><dt>${esc(x.title)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl>
  </div>`);
  },
  compare: (w) => section(w, w.before && w.after ? `<div class="compare" data-compare data-reveal style="--cut:50%">
    ${img(w.after, w.afterLabel || 'After')}<div class="compare-before">${img(w.before, w.beforeLabel || 'Before')}</div>
    <span class="compare-label left" aria-hidden="true">${esc(w.beforeLabel)}</span><span class="compare-label right" aria-hidden="true">${esc(w.afterLabel)}</span>
    <input type="range" min="0" max="100" value="50" aria-label="Move the divider between before and after"></div>` : ''),
  stats: (w) => section(w, `<dl class="stats">${arr(w.items).map((s) => `<div data-reveal><dt>${esc(s.title)}</dt><dd data-count>${esc(s.value)}</dd></div>`).join('')}</dl>`),
  quotes: (w) => section(w, `<div class="grid">${arr(w.items).map((q) => `<figure class="card quote" data-reveal data-tilt><blockquote>${paras(q.text)}</blockquote><figcaption>${esc(q.title)}</figcaption></figure>`).join('')}</div>`),
  faq: (w) => section(w, `<div class="faq">${arr(w.items).map((q) => `<details data-reveal><summary>${esc(q.title)}</summary><div class="answer">${paras(q.text)}</div></details>`).join('')}</div>`),
  gallery: (w) => section(w, `<div class="grid">${arr(w.items).filter((g) => g.image).map((g) => `<figure class="card shot" data-reveal data-tilt><button type="button" class="thumb" data-image="${esc(safeUrl(g.image))}" aria-label="Enlarge ${esc(g.title || 'image')}">${img(g.image, g.title)}</button>${g.title ? `<figcaption>${esc(g.title)}</figcaption>` : ''}</figure>`).join('')}</div>`),
  text: (w) => section(w, `<div class="prose" data-reveal>${paras(w.text)}<div class="actions">${button(w.button, w.buttonLink)}</div></div>`),
  banner: (w) => `<aside class="section banner-wrap" id="${w.id}" data-widget="banner"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}><div class="shell"><div class="banner" data-reveal>
    <div><h2>${esc(w.title)}</h2>${paras(w.text)}</div>${button(w.button, w.buttonLink)}</div></div></aside>`,
};

export const visibleWidgets = (content) => arr(content.widgets).filter((w) => !w.hidden && RENDER[w.type])
  .map((w) => ({ ...w, id: String(w.id).replace(/[^\w-]/g, '') }));

export function renderPage(content, template, version = 'dev') {
  const site = content.site || {};
  const widgets = visibleWidgets(content);
  const nav = widgets.filter((w) => w.nav).map((w) => `<a href="#${w.id}"${w.season && w.season !== 'always' ? ` data-season="${w.season}"` : ''}>${esc(w.nav)}</a>`).join('');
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
