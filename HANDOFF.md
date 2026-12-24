# COLD OPEN — handoff

**Project name:** *Cold Open* — the Entithyst Productions portfolio rebuild.

Written 2026-12-15; updated 2026-12-23 after the audit + animation pass was
prepared on a feature branch. Read this first when picking the work back up.

**Live:** <https://entithystproductions.github.io/Portfolio/> — commit `866e798`
on `EntithystProductions/Portfolio` `main` (2026-12-15), deployed successfully
via GitHub Actions; the live site still serves the pre-Dec-23 build.
**Working tree:** the Dec 23 pass, on branch `feat/dec23-audit-animations`,
opened as a PR against `main` (not merged, not live). Uses
`?v=2026-12-23maj7` on `styles.css`, `main.js` and all `assets/anim/*` files.

## Where things are

| Path | What |
|---|---|
| `C:\Users\c6140\Downloads\Agents\entithyst-portfolio\` | The build: `index.html`, `styles.css`, `main.js`, `assets/`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, `.github/workflows/deploy.yml`, plus `README.md` and this file. |
| `index.html` | 33.2 KB (33,237 B). Cache-bust query on `styles.css`, `main.js` and every `assets/anim/*` file — **bump it after every CSS/JS edit**. Current: `?v=2026-12-23maj7`. |
| `styles.css` | 70.1 KB (70,137 B). All styling, no `<style>` block (inline `style` attrs only carry custom-property vars on the suite timeline bars). Audit fixes: contrast tokens, hero/section type clamps, layout containment, focus rings, scroll-margin-top, print + forced-colors rules, retimed intro fade. |
| `main.js` | 54.4 KB (54,439 B). Lights, snow caps, snowfall, nav, lightbox (inert + Tab trap + focus restore, poster, heading title), radio (`ended`-driven auto-advance), intro (inert page, skip button focus, 3100ms), detail layer. |
| `assets/anim/` | Six isolated animation modules: `fx-ambient`, `fx-cards`, `fx-hero`, `fx-scroll`, `fx-stage`, `fx-ui` (each `.js` + `.css`) and `sfx/` (`click`, `whoosh`, `chime`, `hover`, `riser` MP3s from Pixabay + `CREDITS.md`). |
| `assets/` | 5 regenerated 1280x720 thumbnails + 3 pool thumbnails (`pool-*.jpg`, 320x180) + `entithyst-favicon.svg` + `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` + the 5 archive MP4s (restored from `Entithyst_Refined_Portfolio.zip`, byte-identical to the live repo; MP4s total ~46 MiB / ~48.4 MB). |
| `robots.txt`, `sitemap.xml`, `site.webmanifest` | New root metadata; copied into `_site` by the workflow. Manifest lists the 192/512 PNG icons + SVG; sitemap lastmod 2026-12-23. |
| `.github/workflows/deploy.yml` | Pages workflow, live in the repo since commit `866e798`; updated Dec 23 to require and copy `robots.txt`, `sitemap.xml`, `site.webmanifest`, and to `test -s` every `assets/anim/*` module and SFX file. Triggers on push to `main` and `workflow_dispatch` — a feature-branch push alone does not deploy. |
| `D:\opencode\assets\2026-12-23\` | Dec 23 verification screenshots: `anim-desktop-{top,work,about}.png`, `anim-mobile-{top,work}.png`, `fx-cards-hover.png`, `fx-hero-verify/` (older virtual-time `anim-desktop-1440.png` kept for reference). |
| `D:\opencode\assets\2026-12-15\` | Earlier screenshots: `majestic-desktop-*`, `majestic-mobile-*`, `majestic-intro.png`; earlier `final-*` and `cold-open-verify\` sets kept. |
| `%LOCALAPPDATA%\Temp\opencode\` | Scratch: verification harnesses (`cdp-probe.js`, `cdp-eval.js`, `serve8812.py`), cap block sources, splice scripts. |

## Preview

A static server is (or was) running:

```
python -m http.server 8811 --bind 127.0.0.1
```

from the build folder → `http://127.0.0.1:8811/index.html`. `file://` is blocked
in the browse tool, so the server is required. Chrome is maximised on
`\\.\DISPLAY2` (2560x1440 at X=1920). Hard refresh with Ctrl+F5.

The deployed copy is at <https://entithystproductions.github.io/Portfolio/> —
use it to confirm what `main` actually serves.

## State: done

- Full rebuild of the page: structure, copy, palette (violet/futuristic), meta.
- Holiday layer: SVG bulbs on a sagging wire (6 sets), intro card, season pills,
  year-round music player.
- Falling snow: four planes, sprite set, gusting wind, glints, pointer repel,
  reduced-motion teardown/restart, visibility pause.
- Panel snow: per-panel generated bank, blob-union silhouette (no drawn outline),
  gradient in `userSpaceOnUse`, frost twinkle, sheen sweep, landing puffs and
  occasional slide.
- Detail layer: scroll progress, active nav, hero line reveal + aurora,
  craft ticker, section watermarks, eyebrow rules, card metadata + pointer
  spotlight + 4.5° tilt, suite waveform + ruler + scanlines + status,
  service icons, staged process rules, copy-email button, footer nav + sweep,
  radio equaliser + progress, lightbox exit animation.
- Business name **Entithyst Productions** in title, OG, JSON-LD (`Organization`
  + `Person` graph), intro, about copy, contact card, footer.
- Brand lockup **ENTITHYST. / PRODUCTIONS** in header, intro card and footer
  (`brand-line` + `brand-sub`; intro uses `logo-word` + `logo-sub`), plus the
  outlined `ENTITHYST PRODUCTIONS` footer wordmark.
- Majestic pass (2026-12-15): hero to `clamp(3.05rem, 7.7vw, 6.15rem)`, section
  headings to `clamp(2.1rem, 4.4vw, 3.45rem)` with white→lavender text fill,
  violet stage-light crown behind the suite (`.hero::after`), gradient CTAs,
  richer card surfaces, gradient chips/pills, ambient section-head glow,
  gradient scrollbar + selection, rebuilt footer. Contact email is
  `entithystproductions@gmail.com` (button, footer, JSON-LD, `data-copy`).
- Deployed 2026-12-15: commit `866e798` pushed to
  `EntithystProductions/Portfolio` `main`; GitHub Actions Pages run completed
  successfully; live at <https://entithystproductions.github.io/Portfolio/> with
  `styles.css` and `main.js` served (`?v=2026-12-15maj6` on both).

**Dec 23 pass (branch `feat/dec23-audit-animations`, PR open, not merged):**
- Audit fixes folded into `index.html` / `styles.css` / `main.js`: OG/Twitter
  image dims + alt + JSON-LD graph, skip link to `#main-content`, 1280x720
  image dimensions, new-tab link hints, copy-button aria-live, radio markup +
  `ended`-driven advance, lightbox focus trap + `inert` + poster + card-heading
  title, intro inert + 3.1s fade alignment, reduced rAF timecode paused
  off-screen, reveal classes cleaned after transition, contrast + type clamps,
  `scroll-margin-top` anchors, print + forced-colors, scroll-reveal cleanup,
  pool `srcset` thumbnails, PNG icons + manifest, robots/sitemap, workflow copy.
- Animation layer: six isolated modules under `assets/anim/` (see README table)
  + five Pixabay SFX with credits. All modules are prefix-scoped, silent except
  `fx-ui` (click/chime/hover) and `fx-stage` (whoosh), respect
  `prefers-reduced-motion` (init + live toggle), and default to visible content
  if JS/observers never run.
- Heads-up for future edits:
  - fx-scroll owns `.sec-index` individual `translate`/`rotate`, `.hero .suite`
    `scale`, and `.hero .scroll-cue` filter/scale; fx-hero owns `.hero .suite`
    `translate`/`rotate` and the `.hero-title .accent::after` /
    `.status-dot::after` pseudos; fx-cards owns `.fx-cards-*` layers inside
    cards/thumbs. Do not switch those to `transform` without checking both.
  - Header bulb sheen in fx-ambient pans `background-position` inside `.lights`
    instead of translating a full-width pseudo (the old translate widened
    document scrollWidth to 3096px after its 4s delay).
  - `.fx-cards-live` is toggled by IntersectionObserver so the featured-row
    idle glint only runs while in view.
  - `assets/anim/sfx/CREDITS.md` lists every sound and its Pixabay source page;
    do not add audio from any other source.

## Current snow numbers (the knobs)

In `buildCaps()` in `main.js`:

- `EDGE = 26`, `H = 60`; CSS `.snowcap { top: -26px; height: 60px }` must match.
- `drifts`: 2–3 gaussian "gatherings" along the edge; `presence()` decides where
  snow exists and where the edge is bare.
- `fullBank`: panels with a `.thumb` get the full bank; everything else (suite,
  services, channels, contact) gets a thin frost crust instead.
- full-bank radius: `(2.2 + rand*3.2) * unit * (0.55 + p) * (0.35 + edgeFade*0.65)`,
  hard-capped at `5.6`; blobs with `r <= 1.2` are skipped (that is what leaves
  natural bare stretches between drifts on the cards).
- frost-crust radius: `(1.5 + 1.4*p) * sqrt(unit) * rnd(0.88, 1.12) * (0.66 + edgeFade*0.34)`,
  placed wherever `presence > 0.03` and stepped by `max(0.8, r * rnd(0.42, 0.78))`
  so neighbours always overlap — a drift reads as one continuous ridge. (The old
  `sizeScale = 0.3` pushed most blobs under the `1.2` cutoff and left dotted rows
  of beads on the dark panels.)
- `blobs` start at `x = 9..15` and stop at `w - 9` so they never poke past the
  rounded corners.
- `.snowcap { clip-path: inset(-70px 0px) }` → overhangs vertically, clipped
  horizontally.

## Verified at handoff

| Check | Result |
|---|---|
| Console errors | 0 |
| Snow caps | 20 desktop, 20 at 390 px |
| Horizontal overflow | none at 390 / 1902 |
| Broken images | 0 of 12 |
| Nav link count on mobile | 5 (menu opens, all 5 links reachable) |
| List markers on process | removed (`list-style: none`, items read `01 Brief` … `04 Delivery`) |
| JSON-LD | parses (Organization + Person) |
| Archive video card | opens lightbox, `cod-clip-01.mp4` loads 1280x720, 31.4 s |
| YouTube card | opens nocookie iframe, closes clean |
| Radio | opens, shows `Linger / Södermalm Strand`, closes |
| Reduced motion | reveals instant, snow canvas idle, 20 caps still built |
| DCL / load | 90 ms / 272 ms, 11 requests |

Last pass re-run 2026-12-15 after restoring the missing MP4s to `assets/`.
Local preview was 404ing all five archive clips before that; in the live repo
the MP4s already exist under `assets/`, so deploy only needs the changed files.

Majestic pass re-verify (cache-bust `?v=2026-12-15maj6`, 1902 px and 390 px):
0 console errors, 20 caps both sizes, 12/12 images, horizontal overflow 0,
radio opens `Linger`, YouTube lightbox opens with iframe and closes, mobile
menu 5/5 links, header brand 96 px wide at 390, footer wordmark fits 350 px.
The section-head glow pseudo-element is width-capped at `min(480px, 108%)` —
an uncapped 480 px glow inflated the mobile layout viewport to 473 px.

Dusting pass (same evening; verified under cache-bust `?v=2026-12-15an`, the
live build now carries `?v=2026-12-15maj6`): the no-thumb snow
was rebuilt as its own continuous frost crust (see knobs above) — services,
channels and contact no longer show dotted rows of beads. Re-verified with the
MP4s in place: 0 console errors, 20 caps desktop / 20 at 390 px, 12/12 images,
archive clip opens with no media error, YouTube lightbox + Esc, radio opens
`Linger / Södermalm Strand`, mobile menu 5/5 links, reduced motion clean,
no overflow at 1440 / 390, JSON-LD parses, 1 h1 + ordered headings. Blobs:
~3,200 desktop / ~2,900 mobile (was ~2,150). Fresh shots in
`D:\opencode\assets\2026-12-15\cold-open-verify\`.

Dec 23 pass verify (local static server `serve8812.py` on 127.0.0.1:8812 so
parallel asset requests never hit Python's 5-slot backlog; headless Chrome via
CDP at 1440x900 and 390x844):
- 1440x900: 0 console errors, `scrollWidth` 1440 at load and after 8.5 s
  (ticker track is clipped by `.ticker`; card rims 18, sheens/rings 9/9,
  featured 3, hero aura 1 + ribbons 4, mote canvas 1, glows 1, lights 6,
  caps 20); `#work` entry -> eyebrow `fx-scroll-in`, watermark drift 2.54px /
  -0.33deg, heading sweep runs and cleans up, `#about` -> process
  `fx-scroll-process-in` + `fx-scroll-step-num`, `--fx-scroll-hero` 1.000;
  lightbox video opens ("Call of Duty edit 01"), panel `fx-stage-panel-in`,
  main inert, focus on close button, closes, stage cleared; radio opens with
  `fx-stage-radio-in`; `click.mp3` and `whoosh.mp3` returned 200.
- 390x844: 0 console errors, overflow 0, `fx-ambient-lite` (5 CSS motes, no
  canvas), hero/title/actions all visible, lightbox + radio pass.
- Reduced motion (`prefers-reduced-motion: reduce` emulated): root has no fx
  classes, 0 card/hero layers, glows hidden, 0 running animations, hero/title/
  work/process all visible, lightbox + radio usable without animation.
- Static QA: duplicate IDs 0, unresolved anchors/aria refs 0, missing local
  assets 0, `_blank` without `noopener` 0, JSON-LD parses, 12/12 images alt +
  dims, CSS braces balanced, `node --check` passes on `main.js` and all six
  `assets/anim/*.js`.

## Open decisions

1. **Third video card** — `It Took His Sister…` (YouTube `VVD5z1GAXY8`) is on
   `2xAlsoCaleb`, labelled "2xAlsoCaleb · Edit". Confirm dj edited it or pull
   the card.
2. **Music** — eight Spotify rips (`SPOTISAVER` filenames) hotlinked from a
   personal Cloudinary. Swap `TRACKS` in `main.js` when licensed audio exists.
3. **Deploy and branch workflow** — **live:** commit `866e798` on
   `EntithystProductions/Portfolio` `main` (pushed 2026-12-15, dj confirmed)
   adds `styles.css`, `main.js`, the rebuilt `index.html`, regenerated
   thumbnails/favicon and the fixed `deploy.yml` (copies `styles.css` +
   `main.js` into `_site`); the Pages run completed successfully and the site is
   live at <https://entithystproductions.github.io/Portfolio/>. **Standing
   instruction (2026-12-23):** no more direct pushes to `main`. Changes —
   including the planned Dec 23 audit and animations pass — go on a feature
   branch and through a pull request; merging the PR to `main` triggers the
   Pages deploy (a push to the feature branch alone does not, since `deploy.yml`
   triggers only on `main` and `workflow_dispatch`). The Dec 23 pass is on
   `feat/dec23-audit-animations` with a PR open; nothing from it is merged or
   deployed yet. Auth: GitHub MCP works again (`CorbinPlayz`); the working token
   lives in `~/.config/opencode/opencode.json` (do not print it). Old push clone
   at `%LOCALAPPDATA%\Temp\opencode\portfolio-push` is throwaway.
4. **Repo history** — `Entithyst_Refined_Portfolio.zip` (45.8 MB) still sits in
   the original repo's git history; needs `git filter-repo` or BFG.

## Gotchas

- `main.js` and `index.html` (and `styles.css`, `README.md`, `HANDOFF.md`) are
  UTF-8 **without BOM**. PowerShell rewrites must use
  `New-Object System.Text.UTF8Encoding($false)`; plain `Set-Content` has
  corrupted em dashes and injected a literal `?` before. Prefer the edit tool.
- Always bump `?v=` on `styles.css`, `main.js` and every `assets/anim/*.css` /
  `.js` link in `index.html` or the browser serves stale files (and the deploy
  can pair new CSS/JS with cached old copies).
- Never push directly to `main` — feature branch + PR (see Open decisions #3).
- `node --check main.js` before every reload.
- Console output in this environment mangles `·` and `—`; check the file with
  the read tool before assuming corruption.
- Screenshots go to `D:\opencode\assets\` per the machine storage policy, not
  the project folder.

## If snow needs another pass

The last iterations showed the failure modes clearly:

- too uniform → reads as torn paper / a strip;
- too tall and smooth → reads as icing or whipped cream;
- isolated circles → reads as bubbles.

The current version (heavy overlap, blur 0.85 px, full bank vs frost crust) is
the closest. For the dusting never drop blobs below overlap size — step by
`r * 0.42..0.78`; tune crust radius first, then bank radius, then `presence()` —
not the blur, which is what keeps the edge from looking cut. A fourth failure
mode to avoid: scaling the full bank down (`0.3 *`) filters out most blobs and
turns a dusting into dashed beads.
