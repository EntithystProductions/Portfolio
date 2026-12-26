# Entithyst Productions portfolio

The page is laid out as an editing timeline. The bar at the bottom shows every section as a clip: click one, or drag to scrub the whole site.

## Editing the site
The editor is **not published** on the live site. It will come back once it has sign-in accounts.

To use it on your own computer, run `ADMIN=1 node build.mjs`, then `python3 -m http.server -d _site`, and open http://localhost:8000/admin/.

1. Add, reorder, hide, duplicate or delete widgets. Select one to edit it. The preview updates as you type.
2. **Connect GitHub** with a fine-grained token limited to this repository, with Contents set to read and write.
3. **Publish**. This commits `content.json` and any new files; GitHub Actions rebuilds the site.

Publishing to `main` goes live. To review first, set another branch when connecting.
Never share the token. Only tick "Keep me connected" on your own computer.

## Holiday theme
On from December 1 to January 15 (visitor's date): garland lights, snow, snow on the panels,
a greeting and a countdown. Site settings can force it on or off. Preview with `?holiday=on` or `off`.
Each widget can also be set to show only in, or only outside, the holidays.

## Files
| File | What |
|---|---|
| `content.json` | All words, widgets and settings |
| `template.html`, `render.js` | Page shell and widget renderers (also used by the editor preview) |
| `styles.css`, `app.js` | Design and motion |
| `season.js`, `holiday.js`, `holiday.css` | Holiday layer |
| `admin/` | The editor |
| `build.mjs` | Builds `_site/`; fails if `content.json` names a missing file |

## Run locally
    node build.mjs
    python3 -m http.server -d _site 8000

A new widget type needs one entry in `WIDGETS` and one renderer in `render.js`.

## Fiverr

In the editor, open the site settings and paste your Fiverr address (`https://www.fiverr.com/…`). The main buttons then read "Order on Fiverr". Until then they say "Start a project" and point to the contact section. You can also choose to hide your email once the link is set.

`fx.js` holds the mouse effects. They switch off for visitors who ask for reduced motion.

`music.js` reads the radio so the dots, headline, lights and snow move with it. `holiday.js` draws the light strings and snow.

## GitHub Pages setting
In the repository's Settings, under Pages, set **Source** to **GitHub Actions**. With "Deploy from a branch", GitHub publishes this README in place of the site.

## How the design works
| File | What it does |
| --- | --- |
| `crystal.js` | The amethyst in the hero. A WebGL shader traces light through it and shows the hero clips inside. If WebGL is missing, the hero works without it. |
| `fx.js` | Stretching headings, stacked videos, the format viewer and the draggable reel |
| `app.js` | The timeline bar, player, radio and hover previews |
| `holiday.js` | Lights, falling snow, and the snow that settles on the timeline bar |
| `assets/previews/` | Small silent versions of the clips, used for the crystal and hovering. Add one through the "Small silent version" field in the editor |
| `assets/fonts/` | Anybody and Hanken Grotesk, both under the Open Font License |
