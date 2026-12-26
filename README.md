# Entithyst Productions portfolio

Purple static site with a scrubbable timeline hero, a widget editor and a holiday theme.

## Editing the site
Open `/admin/` on the live site (https://entithystproductions.github.io/Portfolio/admin/).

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
