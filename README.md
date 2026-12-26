# Entithyst Productions portfolio

The page is laid out as an editing timeline. The bar at the bottom shows every section as a clip: click one, or drag to scrub the whole site.

## Editing the site
The editor is **never part of the public site**: `node build.mjs` (used by GitHub Pages) leaves `admin/` out of `_site/`. Only the hosted editor Worker builds with `ADMIN=1`, and Cloudflare Access blocks every visitor who is not on its short allow list (sign-in codes go to the email address; no GitHub token is typed into the browser).

Open https://entithyst-admin.entithystproductions.workers.dev/admin/ and sign in with an allowed email.

1. Add, reorder, hide, duplicate or delete widgets. Select one to edit it. The preview updates as you type.
2. **Publish**. The editor's Worker (`/api/publish`) checks your Access token, then commits `content.json` and any new files under `assets/uploads/` to `EntithystProductions/Portfolio` on `main` using the server-side `GITHUB_TOKEN` secret. GitHub Actions rebuilds the public site and Workers Builds redeploys the editor.

To preview on your own computer without publishing:
    ADMIN=1 node build.mjs
    python3 -m http.server -d _site 8000
Then open http://localhost:8000/admin/. There is no `/api` on localhost, so it shows “Publishing unavailable”; your edits stay in the browser draft.

### Hosted editor Worker (`entithyst-admin`)
| Piece | Where |
|---|---|
| Worker code | `worker/index.js` (tests: `node --test worker/index.test.mjs`) |
| Config | `wrangler.jsonc` (assets from `_site`, `run_worker_first` on `/api`, `TEAM_DOMAIN`, `POLICY_AUD`) |
| Static build | Workers Builds runs `ADMIN=1 node build.mjs`, then `npx wrangler deploy` on every push to `main` |
| Access | Zero Trust self-hosted app “Entithyst Admin” on the whole Worker (production + preview URLs), Allow policy lists only the editors' emails. `POLICY_AUD` is that app's AUD tag; `TEAM_DOMAIN` is `https://cold-night-d519.cloudflareaccess.com` |
| `GITHUB_TOKEN` | Worker secret, set only in Cloudflare (never committed). Fine-grained GitHub token for `EntithystProductions/Portfolio` only, Contents: Read and write. It expires on the date picked when creating it; rotate it in the Cloudflare dashboard when it does |

Order every time the Worker is set up fresh: deploy the Worker and confirm Access blocks signed-out visitors **before** adding `GITHUB_TOKEN`, then add the secret. The Worker refuses every `/api/*` call with 503 until `TEAM_DOMAIN`, `POLICY_AUD`, and `GITHUB_TOKEN` are all present, rejects cross-site requests, and only ever reads or writes `content.json` and `assets/uploads/*` in `EntithystProductions/Portfolio@main`.

Deploy manually (only if you are not using Workers Builds): `ADMIN=1 node build.mjs`, then `npx wrangler deploy`.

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
| `admin/` | The editor (bundled into `_site/` only when `ADMIN=1`; hosted behind Cloudflare Access) |
| `worker/`, `wrangler.jsonc` | The private editor Worker `entithyst-admin` and its `/api/*` publishing endpoints |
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
