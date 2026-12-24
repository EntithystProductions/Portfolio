# COLD OPEN — Entithyst Productions portfolio

Build codename **Cold Open**. Drop-in replacement for
`EntithystProductions/Portfolio`. Same repo, same Pages deploy, same holiday
identity. Everything that made the old page cost you clients is gone.

## Files

| File | Role |
|---|---|
| `index.html` | 33.2 KB (33,237 B). Page. Semantic, all meta in place. Cache-bust `?v=2026-12-23maj7` on `styles.css`, `main.js` and every `assets/anim/*` file. |
| `styles.css` | 70.1 KB (70,137 B), cached separately. No `<style>` block; the only inline style attributes are CSS custom-property vars on the suite timeline bars. |
| `main.js` | 54.4 KB (54,439 B), deferred. Lights, snow caps, snowfall, nav, lightbox, radio, intro, detail layer. |
| `assets/anim/` | Six isolated animation modules (`fx-ambient`, `fx-cards`, `fx-hero`, `fx-scroll`, `fx-stage`, `fx-ui` — `.js` + `.css` each) and `sfx/` (five Pixabay MP3s + `CREDITS.md`). |
| `assets/` | 5 regenerated 1280×720 thumbnails, 3 pool thumbnails (320×180 `srcset` helpers), `entithyst-favicon.svg`, PNG icons (`icon-192`, `icon-512`, `apple-touch-icon`), and the five archive MP4s. |
| `robots.txt`, `sitemap.xml`, `site.webmanifest` | Crawler + install metadata; all three are copied into `_site` by the workflow. |
| `.github/workflows/deploy.yml` | Pages workflow, live in the repo since commit `866e798`. Copies `index.html`, `styles.css`, `main.js`, `robots.txt`, `sitemap.xml`, `site.webmanifest` and `assets/` into `_site`, and fails if any MP4, animation module or SFX file is missing. Triggers on push to `main` and `workflow_dispatch`. |
| `README.md`, `HANDOFF.md` | These docs. |

**Deploy (live):** commit `866e798` was pushed to
`EntithystProductions/Portfolio` `main` on 2026-12-15 and deployed successfully
via GitHub Actions. Live at <https://entithystproductions.github.io/Portfolio/>
with `styles.css` and `main.js` served.

**Going forward (standing instruction, 2026-12-23):** do **not** push directly
to `main`. Changes — including the Dec 23 audit and animation pass — go on a
feature branch (`feat/dec23-audit-animations`) and through a pull request;
merging the PR to `main` is what triggers the Pages deploy. The Dec 23 pass is
prepared on that branch; it is not merged or live until dj merges the PR.

## Decisions waiting on you

1. **Email.** Set to `entithystproductions@gmail.com` in the contact button, the
   `Copy` button (`data-copy`), the footer and the JSON-LD. Change all four if it
   moves.
2. **Third video credit.** `It Took His Sister…` is on `2xAlsoCaleb`, not your
   channels. It's currently labelled "2xAlsoCaleb · Edit". Confirm you edited it
   or pull the card.
3. **Music source.** The eight tracks are Spotify rips (`SPOTISAVER` in the
   filename) hotlinked from a personal Cloudinary account. Player kept as-is.
   Swap the `TRACKS` array in `main.js` when you have licensed audio.
4. **Repo history.** `Entithyst_Refined_Portfolio.zip` (45.8 MB) still sits in
   the original repo's git history — needs `git filter-repo` or BFG.

## Theme

Violet, not Christmas-red. Base `#07060D`, accent `#8C6BFF`, secondary
`#C6A9FF`, mint `#6EE7C7` for small signals. A faint technical grid fades in
from the top, radial violet light behind the fold, and the hero headline runs
violet → lavender → mint with a soft bloom.

**Branding** is a two-line lockup everywhere the studio signs its name:
`ENTITHYST.` with the violet dot, `PRODUCTIONS` tracked underneath — header,
intro card, footer, plus a giant outlined `ENTITHYST PRODUCTIONS` ghost at the
bottom of the page. Contact address is `entithystproductions@gmail.com`.

**Majestic pass** (2026-12-15): larger hero type and section headings with a
white-to-lavender fill, violet stage light behind the edit suite, gradient
pill buttons, richer card surfaces with hover glow, section-head ambient light,
gradient scrollbar and selection, and a rebuilt footer with a display wordmark.

**Lights** are drawn in SVG by `main.js` — a sagging wire with real bulbs, each
one a socket, a glass and a radial glow, cycling rose / amber / mint / violet on
a staggered 3.6 s twinkle. Six sets: one across the header edge, one above each
section label. They're rebuilt on resize, so they stay spaced at any width.

**Snow on the panels** is generated per panel, not a tiled edge. For each card,
the edit suite and the contact panel, `main.js` lays down a field of overlapping
soft circles along the top edge — a gaussian "gathering" decides where snow has
piled up and where the edge is left bare, so each panel gets its own clumps and
its own gaps. There is no drawn outline to look sharp: the silhouette is the
union of blurred blobs, and the whole group carries two `drop-shadow`s so the
bank sits on the panel instead of being pasted onto it.

Four things give it volume:

- a vertical gradient in `userSpaceOnUse`, mapped to the real height of the bank
  (white on the lit crest, violet-grey where it meets the panel)
- a 0.85 px blur on the group, plus a scatter of powder grains above the crest
- a second, tighter `drop-shadow` at 2 px for contact, 6 px for ambient lift
- panels with a thumbnail get a full bank; dark panels, the suite and the contact
  card get a light dusting so nothing reads as icing

The bank starts inside the corner radius and is clipped vertically only
(`clip-path: inset(-70px 0)`), so it overhangs the top edge but never pokes out
past the rounded sides.

**It moves.** Frost grains pulse on staggered 2.4–6.4 s cycles. A slow band of
light crosses each drift every 22 s, offset per panel. When a falling flake
crosses a panel edge it lands: a halo, a core flash, 2–4 grains thrown outward,
and now and then the grain slips a few pixels before it holds. Landings are
rate-limited so the snow line glitters instead of strobing.

**Falling snow** runs four planes from four pre-rendered sprites: near-invisible
dust, soft far flakes, hard mid crystals and defocused bokeh discs with motion
smear. Wind is three sines plus a gust envelope that swells and dies every ~6–15 s.
Mid flakes catch the light on a four-point glint. The pointer pushes flakes aside
and they drift back. It pauses when the tab hides and stops entirely under
`prefers-reduced-motion`.

## Detail layer

Everything below is new since the first pass — structure and motion, not just
colour.

**Reading the page**
- A 2 px progress hairline at the top fills as you scroll.
- The nav marks the section you're in; the underline slides in and stays.
- Sections arrive with staggered reveals; eyebrow rules draw themselves and the
  big watermark numbers settle in behind the heading.
- A craft ticker runs between the hero and the work, pausing on hover.

**Cards**
- Every card has a metadata row (`Full edit · Long-form · 16:9`) on a hairline.
- The pointer casts a soft violet spotlight inside the card, and the card leans
  into the pointer by up to 4.5° in each axis. Touch and reduced-motion devices
  never see it.
- Thumbnails get a frame that tightens on hover, plus a `Watch ↗` pill.

**Edit suite**
- Timecode runs at 30 fps, a ruler sits over the tracks, and the audio lane is a
  generated waveform (24–120 bars measured to the track) that breathes.
- The monitor carries a scanline mesh; the footer reports `1080p · 24 fps`,
  `Rec.709` and a live `All clips online` pulse.

**Sections**
- Services carry line icons and numbers.
- The four-step process draws its rules left to right, one behind the next,
  when the block comes into view.
- The contact button breathes while it waits; `Copy` writes the address to the
  clipboard and confirms for 1.8 s.
- The footer is a real footer: nav, business name, season, year, back to top,
  and a slow light sweep along the hairline.
- The radio pill rings once every few seconds; the panel has an equaliser, a
  progress bar and a working volume slider.
- The lightbox animates out instead of vanishing.

## Animation layer (2026-12-23)

Six self-contained modules under `assets/anim/`, loaded after `styles.css` /
`main.js`. Each owns its own prefixes (`fx-<name>-*`), never edits another
module, and turns itself off under `prefers-reduced-motion: reduce`.

| Module | What it adds |
|---|---|
| `fx-hero` | Drifting aurora ribbons + lens streak behind the fold, pointer parallax on the hero and edit suite (fine pointers only), sheen across the accent headline, suite-frame glint, status-dot halo, scroll-cue breath. |
| `fx-cards` | Pointer-tracked luminous rim + travelling conic beam on every card, depth parallax + specular sheen on thumbnails, play-button pulse ring, service-icon float, channel-arrow rock, staggered idle glint on the featured row while it is on screen. |
| `fx-scroll` | Watermark parallax drift, heading light sweep + eyebrow rule draw-in on first entry, staggered process-step glow, ticker speed-up that follows scroll velocity (eases back to 1×, hover pause intact), hero scroll-out (suite scale + cue fade). |
| `fx-ambient` | Intro-logo sheen, drifting dust-mote canvas (replaced by five CSS motes at ≤620 px), breathing corner glows, section nebula, slow sheen along the header bulb wire. |
| `fx-ui` | Magnetic buttons, pointer ripples, nav hover glow + mobile-menu stagger, copy-success pulse, radio playing ring. Plays `click`, `chime` and a quiet `hover` cue. |
| `fx-stage` | Cinematic lightbox entrance/exit (panel spring, vignette, media settle, edge shimmer), suite status pulse + timeline glow sweep, radio panel slide-up. Plays `whoosh` on open/close. |

**Sound:** every sound effect is from Pixabay, downloaded to `assets/anim/sfx/`
and listed with author + source page in `assets/anim/sfx/CREDITS.md`. There is
no autoplay: sounds only fire on user clicks/hovers, are skipped entirely under
reduced motion, and fail silently if playback is blocked. `riser.mp3` is bundled
as a credit-listed spare and is not referenced by any module.

## What changed and why

### Copy
- **Removed four separate disclaimers** — welcome modal, top banner, channels
  note, per-card "archived snippet" labels. The site opened by telling visitors
  the work wasn't good enough. That framing is gone.
- **Real titles.** `Full video 01/02/03` → the actual titles pulled from YouTube
  (`Nightmare Mode Is INSANE`, `Why I Spent 100 Hours Building This Base`,
  `It Took His Sister…`).
- **Real descriptions.** Three identical "Full-length video created by me" lines
  → one specific line per piece.
- Reframed the archive as "earlier edits, same instincts" instead of an apology.

### Contact
- **Added the thing the site was missing.** Email CTA, reply time, tooling,
  delivery formats. Before this there was no way to reach you anywhere on the page.

### Holiday layer — kept
- Garland runs along the header edge and above each section label, in the flow
  rather than on top of headings. The old garland buried every eyebrow label.
- Intro holds 2.6 s and skips on click, Esc, Enter or Space.
- `Winter 2026 · Holiday edition` badges in the hero, the intro and the footer.
- Music player unchanged in spirit: same eight tracks, collapsed to a pill,
  expands upward, never overlaps content.

### Bugs fixed
- **Music panel covered the hero and cards on mobile** — now a fixed pill that
  expands upward inside the viewport.
- **Nav overflowed past the right edge on mobile**, hiding two links — now a
  hamburger with all five reachable.
- **Garland sat on top of section headings** — moved into flow.
- **Third video thumbnail never loaded** — now uses `maxresdefault.jpg`.
- **All thumbnails were screenshots of the site**, play button baked into the
  pixels. Regenerated from the source MP4s at clean timestamps, with a light
  grade and vignette so the grid reads as one set.

### Structure
- 153 KB single file → split build. Current sizes: `index.html` 33.2 KB +
  `styles.css` 70.1 KB + `main.js` 54.4 KB + 12 animation module files under
  `assets/anim/` (the CSS and JS grew in the majestic, dusting, Dec 23 audit and
  animation passes; at the split they were 52 KB and 44 KB). CSS and JS cache
  across visits.
- 114 KB of inline CSS and 15 KB of inline JS gone from the document.

### Metadata
- Added `description`, Open Graph with image dimensions + alt, Twitter card,
  canonical URL, `color-scheme`, `site.webmanifest` (192/512 PNG icons),
  `apple-touch-icon`, `robots.txt` and `sitemap.xml`.
- JSON-LD is now a graph: `Organization` for **Entithyst Productions** and a
  `Person` editor node that `worksFor` it. The business name also appears in the
  intro, the about copy, the contact card and the footer.
- Sharing the link in a DM now produces a real preview card instead of a grey box.

### Accessibility
- One `h1`, ordered headings, skip link, visible focus rings on every control.
- All 12 images have `alt`, explicit `width`/`height`; thumbnails lazy-load, and
  the three decorative suite pool images use a 320 px `srcset` with `alt=""`.
- Intro overlay marks the page inert while it runs and focuses its Skip button;
  the lightbox traps Tab, sets `inert` on the page behind it and restores focus.
- `prefers-reduced-motion` kills the snow, the intro bar, every transition and
  all six animation modules (including their sounds). Print stylesheet.
- All four new-tab links announce "(opens in new tab)"; lightbox video has a
  poster frame and card-heading title.

## Verified

Spot checks from 2026-12-15 on local preview (pre-deploy) — historical, not
re-run for this doc pass.

| Check | Result |
|---|---|
| Horizontal overflow @ 390 px | none |
| Broken images | 0 of 12 |
| Snow caps built (desktop / mobile) | 20 / 20 |
| Frost grains | ~480 |
| Lightbox open / Esc / scroll lock | pass |
| Mobile nav | 5 links reachable |
| Headings | 1 h1, ordered h2/h3 |
| Unnamed buttons or links | 0 |
| Console errors | 0 |
| Requests | 11 |
| DCL / load | 68 ms / 145 ms |

Dec 23 pass (branch `feat/dec23-audit-animations`, local static server 8812,
headless Chrome CDP at 1440×900 and 390×844): horizontal overflow 0 at rest and
after 8.5 s (also under the ticker / bulb sweep), all 6 animation modules active
(18 card rims, 9 sheens/rings, hero aura + 4 ribbons, mote canvas + glows,
drift on the section watermark, process step glow, eyebrow rule, hero scroll-out),
lightbox opens/closes with title "Call of Duty edit 01", stage cleared, `inert`
and focus trap verified, radio panel opens with slide-up, `click.mp3` and
`whoosh.mp3` requested (200), reduced-motion run: zero fx modules mounted,
no running animations, all content visible, lightbox/radio usable. Screenshots
in `D:\opencode\assets\2026-12-23\anim-*.png` (older virtual-time captures
`anim-desktop-1440.png` kept for reference).
