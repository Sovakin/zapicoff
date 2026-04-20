# Project: ZapicOFF — Yandex Music Track Replacement Mod

Two-part system:

1. **Remote SaaS** ([zapicoff-site/](zapicoff-site/)) — standalone Node
   HTTP service with a React SPA cabinet (public landing + user / artist /
   admin kabinets). Holds all persistent data: users, sessions,
   applications, replacement rules, uploaded audio.
2. **Mod client** — runs inside the Яндекс Музыка Electron main process
   (v5.90.0). Intercepts `get-file-info`, matches against rules fetched
   from the SaaS, and patches responses so the player streams user-uploaded
   audio via the local `music-mod://` protocol handler.

The cabinet is **not** served from inside the Electron client anymore.
Artists log in at the SaaS in a browser; the mod overlay inside Яндекс
Музыка only handles device login + global toggle.

## Architecture at a glance

```
┌──────────────────────────────────────────────────────────────┐
│  Remote SaaS: zapicoff-site/  (standalone Node)              │
│                                                              │
│   server/   raw http.createServer + hand-rolled router       │
│     /api/auth/*        register / login / session            │
│     /api/settings      global mod enable flag                │
│     /api/artist-applications/*   submit / list / approve     │
│     /api/replacements/*  CRUD + multipart upload             │
│     /api/rules/active    **consumed by mod client**          │
│     /api/media/audio/:key   Range + Bearer streaming         │
│     /api/media/covers/:key  public cover art                 │
│     /api/admin/*       users, applications                   │
│     /api/stats         role-aware dashboard data             │
│     /api/yandex/search trackId resolution proxy              │
│     (SPA)              web/dist/* served at /                │
│                                                              │
│   db       node:sqlite (single file)                         │
│   storage  fs-storage: /data/storage/{audio,covers}/         │
└──────────────────────────────────────────────────────────────┘
                             ▲
                             │ HTTPS + Bearer
                             │
┌──────────────────────────────────────────────────────────────┐
│  Mod client inside Yandex Music                              │
│                                                              │
│  index.js (bundled, DO NOT EDIT) loads:                      │
│    mod-runtime.js       install(window) — webRequest hook +  │
│                          music-mod:// protocol.handle        │
│    mod-site-client.js   HTTP client + rule cache + refresh   │
│    mod-device-auth.js   device.json (token + user snapshot)  │
│    mod-media-cache.js   on-demand audio cache w/ LRU         │
│    mod-client-controls.js  overlay with login form + toggle  │
│    mod-server.js        **no-op shim** — kept only so the    │
│                          bundled index.js `start()` call     │
│                          doesn't crash                       │
│                                                              │
│  Storage %APPDATA%/YandexMusic/track-replacement-mod/        │
│    ├── device.json       { token, user, apiBase, savedAt }   │
│    ├── rules-cache.json  last snapshot from /api/rules/active │
│    └── media-cache/audio/<key>, media-cache/covers/<key>     │
└──────────────────────────────────────────────────────────────┘
```

### Mod replacement flow

1. User enters email + password in the mod overlay card injected into
   Yandex Music. `mod-device-auth.saveDeviceSession()` persists
   `%APPDATA%/.../device.json`.
2. `mod-site-client.startBackgroundRefresh()` polls
   `GET /api/rules/active` every 10 min (with `If-None-Match`). The
   snapshot lands in `rules-cache.json`.
3. `mod-runtime.onBeforeRequest` catches Yandex's `get-file-info` request,
   redirects 301 → `music-mod://replace-file-info/?target=<original>`.
4. `protocol.handle` fetches the original response (with the
   `__music_mod_bypass=1` query), parses JSON, and runs `findReplacement`
   against the cached rules (direct by `trackId`, then metadata match).
5. On match, `mod-media-cache.ensureLocal(audioKey, token)` downloads the
   file from `/api/media/audio/:key` if not already cached, writes it to
   `%APPDATA%/.../media-cache/audio/<key>`, then
   `mod-runtime.patchDownloadInfo` rewrites `downloadInfo.urls` to
   `music-mod://local-media/audio/<key>`. `transport: 'raw'`, `key`
   deleted — player streams plain bytes.
6. `music-mod://local-media/*` is served by the protocol handler out of
   the local media cache. **Bearer token never reaches the renderer.**

Metadata-only matches that discover a `trackId` on first play call
`PATCH /api/replacements/:id/bind-track-id` so the server promotes the
rule to "exact".

## File map

| Path | Purpose |
|------|---------|
| [index.js](index.js) | Bundled Electron main. **DO NOT EDIT.** Loads `mod-runtime`, `mod-server`, `mod-client-controls` at [index.js:2724-2762](index.js#L2724-L2762). `music-mod` scheme registered at [index.js:2387](index.js#L2387). |
| [preload.js](preload.js) | Bundled preload. Exposes `window.desktopEvents.invoke`. Don't edit. |
| [mod-runtime.js](mod-runtime.js) | webRequest hook + `music-mod://` protocol handler. Pulls rules from `mod-site-client` cache; streams audio from `mod-media-cache`. |
| [mod-runtime-config.js](mod-runtime-config.js) | Mod-side constants: `apiBase`, storage paths, `music-mod` hostnames. Reads `ZAPICOFF_API_BASE` env var. |
| [mod-site-client.js](mod-site-client.js) | HTTP client for the SaaS: login/logout, rule refresh with ETag, auto-bind trackId, settings. |
| [mod-device-auth.js](mod-device-auth.js) | Reads/writes `device.json` in `%APPDATA%`. |
| [mod-media-cache.js](mod-media-cache.js) | On-demand audio download + LRU eviction. Exposes `resolveLocalMediaUrl` and `resolveLocalMediaPath`. |
| [mod-media.js](mod-media.js) | Range-aware file streaming helper used by the `music-mod://local-media/` protocol handler. |
| [mod-client-controls.js](mod-client-controls.js) | Injects an overlay card into Yandex Music renderer with a login form + mod toggle + "open cabinet" button. Uses `executeJavaScript` + IPC (`TRACK_REPLACEMENT_MOD_*`). |
| [mod-server.js](mod-server.js) | **No-op shim.** The bundled `index.js` still calls `require('./mod-server').start()` at app start; this file exports `start = async () => {}` so nothing crashes. All real server logic moved to `zapicoff-site/server/`. |
| [zapicoff-site/](zapicoff-site/) | Standalone SaaS. See its [README.md](zapicoff-site/README.md) and [API-CONTRACT.md](zapicoff-site/API-CONTRACT.md). |
| [scripts/mod-cli.js](scripts/mod-cli.js) | Management CLI: `install` / `uninstall` / `guardian` / `status`. |
| [scripts/mod-lib/paths.js](scripts/mod-lib/paths.js) | List of mod files copied into `app.asar` during install. Must match the actual mod file set. |
| [scripts/patch-yandex-integrity.js](scripts/patch-yandex-integrity.js) | Rewrites `INTEGRITY/ELECTRONASAR` resource in the Yandex Music executable after we repack the asar. |

## Storage layout

The mod keeps three things locally under `%APPDATA%/YandexMusic/track-replacement-mod/`:

```
├── device.json          mod session token + user snapshot
├── rules-cache.json     last /api/rules/active snapshot (with etag)
├── media-cache/
│   ├── audio/<key>
│   └── covers/<key>
└── (install-time) installed.json, mod-cli.log, guardian-*.xml
```

Override with `TRACK_REPLACEMENT_STORAGE_DIR`. The mod **no longer stores
rules or user accounts** — those live in the SaaS database.

Remote SaaS data (users, rules, audio) lives in the container volume:

```
/data/
├── zapicoff.db         node:sqlite database file
└── storage/
    ├── audio/<uuid>.<ext>
    └── covers/<uuid>.<ext>
```

## Running

### SaaS (standalone)

```bash
# Install server + web deps (one time).
npm run zapic:install

# Dev: run backend + vite frontend in two terminals.
npm run zapic:dev       # node server/index.js → http://localhost:8080
npm run zapic:web:dev   # vite → http://localhost:5173 with /api proxy

# Production build of the SPA (put result in zapicoff-site/web/dist).
npm run zapic:web:build

# Apply DB migrations manually.
npm run zapic:migrate

# Docker deploy.
cd zapicoff-site && docker compose up -d --build
```

Default admin bootstrap: first visit to `/bootstrap` on an empty DB creates
the initial admin account.

### Mod

Point the mod at a running SaaS instance via env var:

```bash
# Dev against local site
set ZAPICOFF_API_BASE=http://127.0.0.1:8080

# Prod
# No env var → defaults to https://zapicoff.site
```

Install the mod into Yandex Music (same CLI as before):

```bash
npm run mod:install     # patches app.asar + INTEGRITY resource
npm run mod:status
npm run mod:uninstall
```

The installer reads the list of files to copy from
[scripts/mod-lib/paths.js](scripts/mod-lib/paths.js); keep that list in
sync with the `mod-*.js` files at the repo root.

## Gotchas — read before editing

- **`index.js` and `preload.js` are bundled.** Rollup output from the real
  Яндекс build. Edit the `mod-*.js` files, not the bundles. The bundled
  `index.js` loads `mod-runtime`, `mod-server`, and `mod-client-controls`
  by exact filename, so **those three files must exist**. `mod-server.js`
  is intentionally a no-op.
- **Bearer token lives in Node main only.** The mod overlay collects
  email+password via `executeJavaScript`, ships them over IPC to the
  main process (`TRACK_REPLACEMENT_MOD_LOGIN`), the main process hits the
  SaaS, and the token is stored in `device.json`. The renderer never
  sees the token. Audio is also fetched from Node main and served to the
  player via `music-mod://local-media/` → player sees a local URL, not
  a tokened public URL.
- **Rule refresh is best-effort offline.** If the SaaS is unreachable,
  `mod-site-client.fetchActiveRules` returns the last cached snapshot
  from `rules-cache.json`. The mod keeps working for already-cached
  audio files. Don't ever drop the cache just because a refresh failed.
- **Hand-rolled multipart parser.** Ported verbatim to
  [zapicoff-site/server/util/multipart.js](zapicoff-site/server/util/multipart.js).
  Do not replace with busboy/formidable — this pattern preserves binary
  file bytes while decoding Cyrillic field values.
- **ETag is load-bearing.** `/api/rules/active` returns `W/"sha256(…)"`.
  The mod uses `If-None-Match` to short-circuit refresh when nothing
  changed. Don't alter the etag algorithm without updating both sides.
- **`transport: 'raw'` + deleted `key`.** Yandex normally streams
  `encraw` with an AES key. We signal "plain bytes, don't decrypt" by
  forcing `raw` and dropping `key`. Don't reintroduce the key field.
- **`__music_mod_bypass=1` is load-bearing.** Prevents the runtime from
  re-intercepting its own forwarded fetch. Removing it = infinite
  redirect loop.
- **Don't broaden `REQUEST_URL_FILTER` beyond GETs.** Mutating non-GET
  Yandex calls would break auth/likes/playlists.
- **`node:sqlite` is experimental.** Requires Node ≥22.5 (we test on
  24). The Docker image pins `node:22-alpine`. Watch the
  `ExperimentalWarning` — not a bug, but don't deploy on older Node.
- **Russian user-facing strings, English for logs/errors.** Match this
  split when adding copy.
- **Windows-only paths** in the install flow and
  `scripts/patch-yandex-integrity.js`. Linux/macOS out of scope.
- **Shell inside Claude Code is bash** (Git Bash), but the target
  runtime is Windows — use forward slashes and `$APPDATA` /
  `$LOCALAPPDATA`, not `%VAR%`.

## Code conventions

- **Mod + server:** `'use strict';`, CommonJS `require`, raw
  `http.createServer` on the server side. No Express/Fastify. Adding
  one is a scope-creep decision requiring explicit user confirmation.
- **Web SPA:** ESM, React 18, plain JSX, plain CSS with CSS custom
  properties. No TypeScript, no Tailwind, no shadcn. Motion (ex-Framer
  Motion) + `@formkit/auto-animate` + `@phosphor-icons/react` are the
  only UI libraries.
- **Design system:** "Underground Neon" palette (electric lime
  `#C6FF3D` on near-black `#0A0A0B`, hot pink `#FF2E63` accent).
  Space Grotesk + IBM Plex Mono + Fraunces display. See
  [zapicoff-site/web/src/styles/tokens.css](zapicoff-site/web/src/styles/tokens.css).
- **Motion rules:** one spring curve (`{ stiffness: 260, damping: 28 }`
  from `config/motion-config.js`), `prefers-reduced-motion` is a hard
  gate, animate only `transform` / `opacity`, no `backdrop-filter` on
  scrolling surfaces, Lenis reserved for landing (not in cabinet).
- **Logging in mod main:** `electron-log.scope('TrackReplacement*')`.
- **Errors with HTTP codes:** `Object.assign(new Error('...'), { statusCode: N })`.
  The top-level error handler reads `.statusCode`.
- **IDs:** `randomUUID()`. **Slugs:** `createRuleSlug`. **Strings:**
  `normalizeString` before hitting storage.

## Legacy cleanup

Files removed in the SaaS split:

- `mod-accounts.js` — replaced by
  [zapicoff-site/server/auth/users.js](zapicoff-site/server/auth/users.js).
- `mod-config.js` — replaced by
  [mod-runtime-config.js](mod-runtime-config.js) (mod side) +
  [zapicoff-site/server/util/normalize.js](zapicoff-site/server/util/normalize.js)
  and [zapicoff-site/server/util/slug.js](zapicoff-site/server/util/slug.js)
  (server side).
- `mod/site/` — replaced by
  [zapicoff-site/web/](zapicoff-site/web/).
- `mod/track-replacements.json` — no longer used; migrate with
  [zapicoff-site/scripts/import-legacy-storage.js](zapicoff-site/scripts/import-legacy-storage.js).
- `site-backend/` — Go rewrite that predates the SaaS split. Not used.
