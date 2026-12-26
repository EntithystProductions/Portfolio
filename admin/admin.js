/* Widget editor. Edits content.json, previews it live, publishes it through the GitHub API. */
import { WIDGETS, COMMON_FIELDS, renderPage } from '../render.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.filter((x) => x !== null && x !== false && x !== undefined));
  return el;
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const DRAFT = 'entithyst-draft';
const storage = (kind) => { try { return window[kind]; } catch { return null; } };

let content, published, template;
let selected = null;
const undoStack = [], redoStack = [];
let lastSnapshot = '';
const uploads = new Map();   // path -> { blob, url } waiting for the next publish

/* ---------- uploads survive reloads in IndexedDB ---------- */
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('entithyst-editor', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('uploads');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const dbDo = async (mode, fn) => {
  try {
    const d = await db();
    return await new Promise((ok, no) => {
      const t = d.transaction('uploads', mode);
      const out = fn(t.objectStore('uploads'));
      t.oncomplete = () => ok(out); t.onerror = () => no(t.error);
    });
  } catch { return null; }
};
const restoreUploads = async () => {
  const found = [];
  await dbDo('readonly', (s) => { s.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { found.push([c.key, c.value]); c.continue(); } }; });
  found.forEach(([path, blob]) => uploads.set(path, { blob, url: URL.createObjectURL(blob) }));
};

/* ---------- state ---------- */
const toast = (message) => {
  const t = $('[data-toast]');
  // an open modal dialog sits above the page, so the message has to live inside it
  ($('dialog[open]') || document.body).append(t);
  t.textContent = message; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 6000);
};
const dirty = () => JSON.stringify(content) !== JSON.stringify(published);
const showState = () => {
  $('[data-state]').textContent = dirty() ? 'Unpublished changes, saved as a draft on this device' : 'Everything is published';
  $('[data-undo]').disabled = !undoStack.length;
  $('[data-redo]').disabled = !redoStack.length;
};
let previewTimer, commitTimer;
const save = () => {
  storage('localStorage')?.setItem(DRAFT, JSON.stringify({ base: published, content }));
  showState();
  clearTimeout(previewTimer); previewTimer = setTimeout(preview, 250);
};
/* typing is grouped into one undo step; buttons record immediately */
const changed = (typing = false) => {
  clearTimeout(commitTimer);
  const record = () => {
    const now = JSON.stringify(content);
    if (now === lastSnapshot) return;
    undoStack.push(lastSnapshot); redoStack.length = 0; lastSnapshot = now;
    if (undoStack.length > 100) undoStack.shift();
    showState();
  };
  if (typing) commitTimer = setTimeout(record, 600); else record();
  save();
};
const travel = (from, to) => {
  if (!from.length) return;
  to.push(JSON.stringify(content));
  lastSnapshot = from.pop(); content = JSON.parse(lastSnapshot);
  drawList(); drawEditor(); drawSettings(); save();
};

/* ---------- preview ---------- */
const preview = () => {
  const frame = $('[data-frame]');
  let y = 0;
  try { y = frame.contentWindow.scrollY; } catch { /* first load */ }
  const season = $('[data-season-preview]').value;
  const view = clone(content);
  if (season) view.site.holiday = season;
  let html = renderPage(view, template)
    .replace('<html ', '<html data-preview ')
    .replace('<head>', `<head><base href="${new URL('../', location.href).href}">`);
  uploads.forEach((u, path) => { html = html.split(`"${path}"`).join(`"${u.url}"`); });
  frame.onload = () => {
    const doc = frame.contentDocument;
    doc.documentElement.style.scrollBehavior = 'auto';
    frame.contentWindow.scrollTo(0, y);
    doc.documentElement.style.scrollBehavior = '';
  };
  frame.srcdoc = html;
};
const showInPreview = (id) => $('[data-frame]').contentDocument?.getElementById(id)?.scrollIntoView();

/* ---------- widget list ---------- */
const move = (list, from, to) => {
  if (to < 0 || to >= list.length || from === to) return;
  list.splice(to, 0, ...list.splice(from, 1));
};
const uid = (type) => `${type}-${Math.random().toString(36).slice(2, 7)}`;
let dragFrom = null;

function drawList() {
  const ol = $('[data-widgets]');
  ol.replaceChildren(...content.widgets.map((w, i) => {
    const def = WIDGETS[w.type];
    const label = w.title || w.line1 || def?.name || w.type;
    const act = (text, fn, extra = {}) => h('button', { type: 'button', onclick: () => { fn(); changed(); drawList(); }, ...extra }, text);
    const li = h('li', { className: w.hidden ? 'is-off' : '' },
      h('span', { className: 'grip', draggable: true, title: 'Drag to reorder', 'aria-hidden': 'true' }, '⠿'),
      h('button', { type: 'button', className: 'pick', onclick: () => { selected = w.id; drawEditor(); showInPreview(w.id); } },
        h('strong', {}, label), h('small', {}, `${def?.name || w.type}${w.hidden ? ', hidden' : ''}${w.season === 'holiday' ? ', holidays only' : ''}`)),
      h('div', { className: 'row' },
        act('↑', () => move(content.widgets, i, i - 1), { disabled: i === 0, 'aria-label': `Move ${label} up` }),
        act('↓', () => move(content.widgets, i, i + 1), { disabled: i === content.widgets.length - 1, 'aria-label': `Move ${label} down` }),
        act(w.hidden ? 'Show' : 'Hide', () => { w.hidden = !w.hidden; }),
        act('Duplicate', () => content.widgets.splice(i + 1, 0, { ...clone(w), id: uid(w.type), nav: '' })),
        act('Delete', () => { content.widgets.splice(i, 1); toast(`Deleted “${label}”. Undo brings it back.`); }, { className: 'danger' })));
    const grip = li.firstChild;
    grip.addEventListener('dragstart', (e) => { dragFrom = i; li.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', w.id); e.dataTransfer.setDragImage(li, 10, 10); });
    grip.addEventListener('dragend', () => { dragFrom = null; li.classList.remove('is-drag'); });
    li.addEventListener('dragover', (e) => { if (dragFrom === null) return; e.preventDefault(); li.classList.add('is-over'); });
    li.addEventListener('dragleave', () => li.classList.remove('is-over'));
    li.addEventListener('drop', (e) => { e.preventDefault(); if (dragFrom === null) return; move(content.widgets, dragFrom, i); changed(); drawList(); });
    return li;
  }));
}

/* ---------- forms built from the widget registry ---------- */
const addUpload = async (file) => {
  if (file.size > 25 * 1024 * 1024) { toast('That file is over 25 MB. Export a smaller version and try again.'); return ''; }
  const clean = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '');
  const path = `assets/uploads/${Date.now().toString(36)}-${clean}`;
  uploads.set(path, { blob: file, url: URL.createObjectURL(file) });
  await dbDo('readwrite', (s) => s.put(file, path));
  return path;
};

function control(field, obj, onType) {
  const value = obj[field.key];
  const set = (v) => { obj[field.key] = v; onType(true); };
  if (field.type === 'area') return h('label', {}, field.label, h('textarea', { value: value || '', oninput: (e) => set(e.target.value) }));
  if (field.type === 'lines') return h('label', {}, field.label, h('textarea', { value: (value || []).join('\n'), oninput: (e) => set(e.target.value.split('\n').filter((x) => x.trim())) }));
  if (field.type === 'select') {
    const sel = h('select', { onchange: (e) => set(e.target.value) }, ...field.options.map(([v, t]) => h('option', { value: v }, t)));
    sel.value = value || field.options[0][0];
    return h('label', {}, field.label, sel);
  }
  const input = h('input', { type: 'text', value: value || '', oninput: (e) => set(e.target.value) });
  if (field.type !== 'image' && field.type !== 'video') return h('label', {}, field.label, input);
  input.setAttribute('aria-label', `${field.label} path or link`);
  const thumb = field.type === 'image' && value ? h('img', { src: uploads.get(value)?.url || new URL(value, new URL('../', location.href)).href, alt: '' }) : null;
  const pick = h('input', { type: 'file', accept: `${field.type}/*`, onchange: async (e) => {
    const file = e.target.files[0];
    const path = file && await addUpload(file);
    if (!path) return;
    obj[field.key] = path; input.value = path; onType(false);
    toast('File added. It uploads when you publish.');
  } });
  return h('fieldset', {}, h('legend', {}, field.label), h('div', { className: 'media' }, input, h('label', { className: 'file-btn' }, 'Upload', pick), thumb));
}

function listEditor(field, obj, onChange, redraw) {
  const items = (obj[field.key] ||= []);
  const act = (text, fn, extra = {}) => h('button', { type: 'button', onclick: () => { fn(); onChange(false); redraw(); }, ...extra }, text);
  return h('fieldset', {}, h('legend', {}, field.label), h('div', { className: 'items' }, ...items.map((item, i) => {
    const title = () => item[field.titleKey] || item.title || item.text || `New ${field.itemName}`;
    const summary = h('summary', {}, title());
    const box = h('details', { className: 'item', open: item === listEditor.open }, summary,
      ...field.fields.map((sub) => control(sub, item, (typing) => { summary.textContent = title(); onChange(typing); })),
      h('div', { className: 'row' },
        act('Move up', () => move(items, i, i - 1), { disabled: i === 0 }),
        act('Move down', () => move(items, i, i + 1), { disabled: i === items.length - 1 }),
        act('Delete', () => items.splice(i, 1), { className: 'danger' })));
    box.addEventListener('toggle', () => { if (box.open) listEditor.open = item; });
    return box;
  }), act(`Add ${field.itemName}`, () => { const item = {}; items.push(item); listEditor.open = item; })));
}

function drawEditor() {
  const view = $('[data-edit-view]');
  const w = content.widgets.find((x) => x.id === selected);
  view.hidden = !w;
  $('[data-list-view]').hidden = Boolean(w);
  if (!w) { selected = null; view.replaceChildren(); return; }
  const def = WIDGETS[w.type];
  const onChange = (typing) => changed(typing);
  const build = (field) => (field.type === 'list' ? listEditor(field, w, onChange, drawEditor) : control(field, w, onChange));
  view.replaceChildren(
    h('button', { type: 'button', onclick: () => { selected = null; drawList(); drawEditor(); } }, '← All widgets'),
    h('h2', { style: 'margin-top:16px' }, def.name),
    h('p', { className: 'hint' }, def.about),
    ...(w.type === 'hero' ? COMMON_FIELDS.filter((x) => x.key === 'nav') : COMMON_FIELDS).map(build),
    ...def.fields.map(build));
}

const SETTINGS = [
  ['name', 'Business name'], ['brand', 'Logo word'], ['brandSub', 'Logo second line'], ['title', 'Browser tab title'],
  ['description', 'Description for search and link previews', 'area'], ['fiverr', 'Your Fiverr link (https://www.fiverr.com/…). Turns the main buttons into “Order on Fiverr”'], ['email', 'Contact email'], ['tagline', 'Footer line'], ['greeting', 'Holiday greeting'],
];
function drawSettings() {
  const site = content.site;
  const holiday = { key: 'holiday', label: 'Christmas theme', type: 'select', options: [['auto', 'Automatic: December 1 to January 15'], ['on', 'Always on'], ['off', 'Off']] };
  const tracks = { key: 'tracks', label: 'Radio tracks', type: 'list', itemName: 'track', titleKey: 'title', fields: [{ key: 'title', label: 'Title' }, { key: 'artist', label: 'Artist' }, { key: 'src', label: 'Audio file link' }] };
  const mail = { key: 'showEmail', label: 'Show your email once the Fiverr link is set', type: 'select', options: [['yes', 'Yes'], ['no', 'No, send everyone to Fiverr']] };
  $('[data-settings]').replaceChildren(control(holiday, site, changed), control(mail, site, changed),
    ...SETTINGS.map(([key, label, type]) => control({ key, label, type }, site, changed)),
    listEditor(tracks, site, changed, drawSettings));
}

function drawPalette() {
  $('[data-palette]').replaceChildren(...Object.entries(WIDGETS).map(([type, def]) => h('button', { type: 'button', onclick: () => {
    const widget = { id: uid(type), type, season: 'always', ...clone(def.defaults) };
    // new widgets go above the contact panel, which usually closes the page
    const end = content.widgets.findIndex((w) => w.type === 'contact');
    content.widgets.splice(end < 0 ? content.widgets.length : end, 0, widget);
    selected = widget.id; changed(); drawList(); drawEditor();
    $('[data-dialog="add"]').close();
    setTimeout(() => showInPreview(widget.id), 700);
  } }, h('span', { 'aria-hidden': 'true' }, def.icon), h('strong', {}, def.name), h('small', {}, def.about))));
}

/* ---------- GitHub ---------- */
const CONNECTION = 'entithyst-github';
const connection = () => {
  const raw = storage('sessionStorage')?.getItem(CONNECTION) || storage('localStorage')?.getItem(CONNECTION);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
};
const api = async (c, path, options = {}) => {
  const res = await fetch(`https://api.github.com/repos/${c.repo}${path}`, {
    ...options, cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${c.token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.ok) return res.json();
  const reasons = {
    401: 'GitHub did not accept the token. It may have expired. Connect again with a new one.',
    403: 'The token cannot write to this repository. Set its Contents permission to “Read and write”.',
    404: 'GitHub cannot find that repository or branch with this token.',
    422: 'GitHub refused the change, most likely because the branch moved or is protected. Try publishing again, or publish to another branch.',
  };
  throw new Error(reasons[res.status] || `GitHub returned error ${res.status}. Try again in a minute.`);
};
const base64 = (blob) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error);
  r.readAsDataURL(blob);
});
const decode = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function publish() {
  const c = connection();
  if (!c) { $('[data-dialog="connect"]').showModal(); return; }
  if (!dirty()) { toast('There is nothing new to publish.'); return; }
  const button = $('[data-publish]');
  button.disabled = true; button.textContent = 'Publishing…';
  try {
    const branch = c.branch.split('/').map(encodeURIComponent).join('/');
    const ref = await api(c, `/git/ref/heads/${branch}`);
    const parent = await api(c, `/git/commits/${ref.object.sha}`);
    const remote = await api(c, `/contents/content.json?ref=${encodeURIComponent(c.branch)}`).catch(() => null);
    if (remote && JSON.stringify(JSON.parse(decode(remote.content))) !== JSON.stringify(published)
      && !confirm('The site changed on GitHub since you opened the editor. Publish anyway and replace those changes?')) return;

    const sent = clone(content);
    const text = `${JSON.stringify(sent, null, 2)}\n`;
    const tree = [{ path: 'content.json', mode: '100644', type: 'blob', content: text }];
    const used = [...uploads.keys()].filter((path) => text.includes(`"${path}"`));
    for (const path of used) {
      const blob = await api(c, '/git/blobs', { method: 'POST', body: { content: await base64(uploads.get(path).blob), encoding: 'base64' } });
      tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await api(c, '/git/trees', { method: 'POST', body: { base_tree: parent.tree.sha, tree } });
    const commit = await api(c, '/git/commits', { method: 'POST', body: { message: 'Update site content from the editor', tree: newTree.sha, parents: [ref.object.sha] } });
    await api(c, `/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: commit.sha } });

    published = sent;
    // keep local copies for preview until the deploy has them; just stop re-queueing them
    await dbDo('readwrite', (s) => used.forEach((p) => s.delete(p)));
    save();
    toast(c.branch === 'main' ? 'Published. The live site updates in a minute or two.' : `Saved to the “${c.branch}” branch. It goes live once merged into main.`);
  } catch (error) {
    toast(`Not published. ${error.message}`);
  } finally {
    button.disabled = false; button.textContent = 'Publish';
  }
}

/* ---------- wiring ---------- */
$('[data-undo]').addEventListener('click', () => travel(undoStack, redoStack));
$('[data-redo]').addEventListener('click', () => travel(redoStack, undoStack));
$('[data-publish]').addEventListener('click', publish);
$$('[data-open]').forEach((b) => b.addEventListener('click', () => $(`[data-dialog="${b.dataset.open}"]`).showModal()));
$$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
$('[data-season-preview]').addEventListener('change', preview);
$$('[data-width]').forEach((b) => b.addEventListener('click', () => {
  $('[data-frame]').style.width = b.dataset.width;
  $$('[data-width]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
}));
$('[data-connect]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const c = { repo: data.get('repo').trim(), branch: data.get('branch').trim(), token: data.get('token').trim() };
  const error = $('[data-connect-error]');
  error.textContent = 'Checking…';
  try {
    if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo)) throw new Error('Write the repository as owner/name.');
    await api(c, `/git/ref/heads/${c.branch.split('/').map(encodeURIComponent).join('/')}`);
    storage('localStorage')?.removeItem(CONNECTION);
    storage(data.get('remember') ? 'localStorage' : 'sessionStorage')?.setItem(CONNECTION, JSON.stringify(c));
    error.textContent = ''; e.target.elements.token.value = '';
    $('[data-dialog="connect"]').close();
    toast('Connected. Press Publish when you are ready.');
  } catch (err) { error.textContent = err.message; }
});
$('[data-disconnect]').addEventListener('click', () => {
  storage('localStorage')?.removeItem(CONNECTION); storage('sessionStorage')?.removeItem(CONNECTION);
  $('[data-connect-error]').textContent = 'Disconnected. The token has been removed from this browser.';
});
$('[data-export]').addEventListener('click', () => {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' })), download: 'content.json' });
  a.click(); URL.revokeObjectURL(a.href);
});
$('[data-import]').addEventListener('change', async (e) => {
  try {
    const next = JSON.parse(await e.target.files[0].text());
    if (!next.site || !Array.isArray(next.widgets) || !next.widgets.every((w) => WIDGETS[w.type])) throw new Error();
    content = next; selected = null; changed(); drawList(); drawEditor(); drawSettings();
    toast('Backup restored.');
  } catch { toast('That file is not a site backup. Choose a content.json you downloaded from this editor.'); }
  e.target.value = '';
});
$('[data-discard]').addEventListener('click', () => {
  if (!dirty() || !confirm('Discard your unpublished changes?')) return;
  content = clone(published); changed(); drawList(); drawSettings();
});

(async () => {
  try {
    const get = async (path) => { const r = await fetch(path, { cache: 'no-store' }); if (!r.ok) throw new Error(path); return r.text(); };
    [published, template] = await Promise.all([get('../content.json').then(JSON.parse), get('../template.html')]);
    // when connected, GitHub is newer than the deployed copy
    const c = connection();
    if (c) {
      const remote = await api(c, `/contents/content.json?ref=${encodeURIComponent(c.branch)}`).catch(() => null);
      if (remote) published = JSON.parse(decode(remote.content));
    }
    content = clone(published);
    try {
      const draft = JSON.parse(storage('localStorage')?.getItem(DRAFT) || 'null');
      if (draft && JSON.stringify(draft.content) !== JSON.stringify(published)) {
        content = draft.content;
        if (JSON.stringify(draft.base) !== JSON.stringify(published)) toast('Restored your draft. The published site has changed since, so check it before publishing.');
      }
    } catch { /* unreadable draft */ }
    lastSnapshot = JSON.stringify(content);
    await restoreUploads();
    drawList(); drawPalette(); drawSettings(); showState(); preview();
  } catch {
    $('[data-state]').textContent = 'Could not load the site. Open this page from the published site or a local server, not as a file.';
  }
})();
