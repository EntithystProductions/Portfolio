// Builds the deployable site into _site/ from content.json + template.html.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { renderPage } from './render.js';

const files = ['template.html', 'content.json', 'render.js', 'season.js', 'app.js', 'fx.js', 'crystal.js', 'music.js', 'styles.css', 'holiday.js', 'holiday.css', 'robots.txt', 'sitemap.xml', 'site.webmanifest'];
const hash = createHash('sha1');
for (const file of files) hash.update(await readFile(file));
const version = hash.digest('hex').slice(0, 10);

const content = JSON.parse(await readFile('content.json', 'utf8'));
const template = await readFile('template.html', 'utf8');

await rm('_site', { recursive: true, force: true });
await mkdir('_site', { recursive: true });
for (const file of files) await cp(file, `_site/${file}`);
await cp('assets', '_site/assets', { recursive: true });
// The editor stays off the public site until it has real sign-in accounts.
// To use it on your own computer: ADMIN=1 node build.mjs, then serve _site.
if (process.env.ADMIN === '1') await cp('admin', '_site/admin', { recursive: true });
await writeFile('_site/index.html', renderPage(content, template, version));
await writeFile('_site/.nojekyll', '');

// fail the deploy if the content points at a file that is not in the repo
const missing = [];
for (const [, path] of JSON.stringify(content).matchAll(/"(assets\/[^"]+)"/g)) {
  try { await readFile(path); } catch { missing.push(path); }
}
if (missing.length) throw new Error(`content.json points at missing files: ${missing.join(', ')}`);
console.log(`Built _site (${version})`);
