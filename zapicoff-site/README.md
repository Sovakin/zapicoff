# zapicoff-site

Standalone SaaS for the **ZapicOFF** track replacement mod. Ships the public
React landing + three role-specific cabinets (user / artist / admin) and the
Node HTTP API that the mod client consumes at runtime.

## Stack

- **Server** — Node ≥22.5, raw `http.createServer` + hand-rolled router, no
  Express. SQLite via the built-in `node:sqlite`. scrypt + session tokens for
  auth. Multi-part upload parser ported from the original in-process mod
  server (kept because it handles Cyrillic mojibake correctly).
- **Web** — React 18 + Vite + React Router, Motion (ex-Framer Motion), Phosphor
  icons, `@formkit/auto-animate`. Plain CSS with custom properties, "Underground
  Neon" palette, Space Grotesk + IBM Plex Mono + Fraunces via Google Fonts.
- **Storage** — SQLite file (`/data/zapicoff.db`) + filesystem (`/data/storage`
  with `audio/` and `covers/` subdirs).

## Development

Requires Node ≥22.5.

```bash
# 1. Start the backend (serves API + static /dist in prod, API-only in dev)
npm install
npm run dev        # node server/index.js, default :8080

# 2. Start the Vite dev server with hot reload (separate terminal)
cd web
npm install
npm run dev        # :5173, proxies /api to :8080
```

Open `http://localhost:5173/` in a browser. The first request to `/bootstrap`
will create the initial admin if the DB is empty.

## Production build

```bash
npm run build:web
npm run migrate    # optional, applied on boot too
npm start
```

The server serves the built SPA from `web/dist` at `/` and keeps the API at
`/api/*`.

## Docker

```bash
docker compose build
docker compose up -d
```

Data persists in `./data` via the bind-mounted volume.

## Environment

See [.env.example](.env.example) for the full list. Minimum for local dev:

```
PORT=8080
HOST=127.0.0.1
PUBLIC_BASE_URL=http://127.0.0.1:8080
```

## API surface

| Path | Purpose |
|---|---|
| `POST /api/auth/register` | Self-service user signup |
| `POST /api/auth/login` | Email + password → Bearer token |
| `POST /api/auth/bootstrap-admin` | Create first admin (only when DB empty) |
| `POST /api/artist-applications` | User submits upgrade request |
| `POST /api/admin/artist-applications/:id/approve` | Admin upgrades user → artist |
| `GET /api/replacements` | Artist sees their own, admin sees all |
| `POST /api/replacements/upload` | Multipart upload of audio + cover |
| `GET /api/rules/active` | **Mod client endpoint.** Bearer gated; returns active rule list with ETag |
| `GET /api/media/audio/:key` | Bearer-gated audio stream (Range-aware) |

Mod-side client is implemented in the main repo under
`mod-runtime.js` + `mod-site-client.js` + `mod-device-auth.js` +
`mod-media-cache.js`.
