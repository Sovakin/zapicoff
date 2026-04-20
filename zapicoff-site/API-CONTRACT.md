# ZapicOFF mod ↔ site API contract

Single source of truth for everything the mod client ([mod-site-client.js](../mod-site-client.js))
exchanges with the SaaS. Mirrored in [web/src/lib/api.js](web/src/lib/api.js) via JSDoc typedefs.

All responses are JSON. Errors have shape `{ error: string }` with an HTTP
status code. Authentication is via `Authorization: Bearer <token>` — no
cookies, no query-string tokens, no CSRF.

## Auth

### `POST /api/auth/login`
Request: `{ email, password }`
Response: `{ token, user }`

`user` fields:
```
id, role ('user'|'artist'|'admin'), displayName, email,
artistName (null for role=user), ownerSlug (null for role=user),
createdAt, updatedAt, lastLoginAt
```

The mod client saves `token` in `%APPDATA%/YandexMusic/track-replacement-mod/device.json`
and sends it on every subsequent request. Session TTL is 30 days.

### `GET /api/auth/session`
Returns `{ user }` for the current Bearer token. Used by web cabinet on
focus + by the mod client to verify the token is still valid.

### `POST /api/auth/logout`
Invalidates the Bearer token.

## Rule sync (mod client)

### `GET /api/rules/active`
Headers: `Authorization: Bearer <token>`, optional `If-None-Match: <etag>`.

Response 200:
```json
{
  "enabled": true,
  "etag": "W/\"<sha256>\"",
  "rules": [
    {
      "id": "uuid",
      "trackId": "12345",
      "title": "...",
      "artistName": "...",
      "albumTitle": "...",
      "description": null,
      "audioKey": "1775-uuid.mp3",
      "audioCodec": "mp3",
      "coverKey": "1775-uuid.png",
      "ownerArtistName": "...",
      "ownerSlug": "...",
      "updatedAt": "2026-04-12T..."
    }
  ]
}
```

Response 304: empty body + `ETag` header. The mod client reuses its cached
`rules-cache.json` snapshot.

ETag is `W/"sha256((enabled?1:0) + Σ(id|updatedAt|audioKey|trackId))"`. If
the server restarts but data is unchanged, the etag stays stable.

When `enabled === false`, `rules` is always `[]`. The mod client should use
that as the global kill switch instead of maintaining a separate flag.

## Media streaming (mod client)

### `GET /api/media/audio/:key`
Headers: `Authorization: Bearer <token>`, optional `Range: bytes=<start>-<end>`.

Responses:
- `200 OK` — full file, `Content-Type` sniffed from extension.
- `206 Partial Content` — ranged response, `Content-Range: bytes <s>-<e>/<total>`.
- `401` — missing/invalid token.
- `404` — unknown key.
- `416` — malformed Range.

The mod client fetches the audio on-demand, writes it to
`media-cache/audio/<key>`, then points Yandex player at
`music-mod://local-media/audio/<key>`. The Bearer token never enters the
renderer process or the player URL.

Query-string fallback `?_t=<token>` exists **only** for the browser cabinet's
`<audio>` preview tag — the mod client must use the Authorization header.

## Auto-bind trackId (mod client)

### `PATCH /api/replacements/:id/bind-track-id`
Body: `{ trackId }`
Response: `{ item: Replacement }`

When a rule matches by metadata (no `trackId` yet) and the mod serves it for
the first time, the runtime should persist the discovered Yandex `trackId`
back to the server so subsequent matches skip the metadata heuristic.

## Settings

### `GET /api/settings`
Response: `{ enabled: boolean }`

### `POST /api/settings`
Body: `{ enabled: boolean }`
Any authenticated user (including role=user) may toggle. This is intentional.

## Rate limits / spam

Registration: 5 per IP per hour (in-memory; NOT yet implemented in v0.1).
Login: 20 per IP per 5 minutes (NOT yet implemented).

## Version field

There is no `/api/version` yet. Clients should send their version via
`User-Agent: zapicoff-mod/<version>` so the server can log drift between
site and mod. Not enforced yet.
