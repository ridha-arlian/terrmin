# terrmin

Find the hour that works across time zones. Shared rooms with a live 24-hour rail, working-hour overlap, and a confirmed meeting window that expires after 24 hours.

## Run locally

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

- **New Room** creates a real server room and opens `/r/<slug>`.
- **`/r/sample`** stays a local demo and does not hit the room API.
- In `nuxt dev` there is no Durable Object runtime, so the API falls back to an in-memory store and the room page polls every 4 seconds. All room mutations still go through the same `/api/rooms/:slug/mutate` API.

## How rooms work

- Each room is one Cloudflare Durable Object with SQLite storage, addressed by slug.
- All room mutations are serialized inside that object and broadcast to connected clients as full snapshots.
- Presence comes from active WebSocket connections using the Hibernation API.
- Each room expires 24 hours after creation; a Durable Object alarm deletes the room and closes its sockets.
- A session is a random id kept in `localStorage`; it owns the viewer clock row and can edit only its own viewer row. Room city clocks are shared.
- Room mutations go through `POST /api/rooms/:slug/mutate`; WebSocket carries snapshots and presence, with a 4-second polling fallback when WebSocket is unavailable.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/rooms` | Create a room |
| `GET` | `/api/rooms/:slug` | Read a room snapshot (optional `session` for presence) |
| `POST` | `/api/rooms/:slug/mutate` | Apply a room action for a session |
| `GET` (upgrade) | `/api/rooms/:slug/ws?session=...` | WebSocket snapshot stream and presence (Workers only) |

Rate limits are enforced per IP for create, get, and WebSocket upgrades; per session for room mutations; and per session for WebSocket messages. Connection caps and payload limits apply to the API and WebSocket messages. Rate-limited responses return `429` with `Retry-After`.

## Stack

Nuxt 4, Vue 3, Tailwind CSS v4, shadcn-vue, vue-sonner, Cloudflare Workers, Durable Objects, WebSockets.

## Where things live

| Path | Purpose |
| --- | --- |
| `app/pages/index.vue` | New Room landing page |
| `app/pages/r/[slug].vue` | Room screen, add-city dialog, confirmed state |
| `app/composables/useRoomDemo.ts` | Room client: API, WebSocket, polling fallback, viewer sync |
| `app/composables/useNewRoom.ts` | Create room via `POST /api/rooms` |
| `app/utils/roomApi.ts` | Room API fetch wrapper and error mapping |
| `app/utils/room.ts` | Shared types re-export and `/r/sample` demo room |
| `shared/room.ts` | Room schema, validation, reducer, rate limit constants |
| `server/durable/RoomDurableObject.ts` | Per-room SQLite store, WebSocket presence, alarm |
| `server/durable/RateLimitDurableObject.ts` | Sharded SQLite rate limiter |
| `server/cloudflare-entry.ts` | Workers entry: Durable Object exports and WS upgrade routing |
| `server/api/rooms/` | Nitro room routes and dev WS fallback |
| `wrangler.jsonc` | Worker, assets, and Durable Object bindings/migrations |
| `app/utils/time.ts` | Timezone offsets, working ranges, window scoring, formatting |
| `app/utils/cities.ts` | City catalog and search |
| `app/assets/css/tailwind.css` | Design tokens and typography |

## Build and deploy

Standard Node build for local preview:

```bash
pnpm build
```

Cloudflare Workers build:

```bash
NITRO_PRESET=cloudflare_module pnpm build
pnpm exec wrangler deploy
```

PowerShell:

```powershell
$env:NITRO_PRESET = 'cloudflare_module'
pnpm build
pnpm exec wrangler deploy
```

The Workers build uses `server/cloudflare-entry.ts`, bundles the Durable Object exports, and serves `.output/public` through the `ASSETS` binding. `wrangler.jsonc` declares the `ROOM` and `RATE_LIMIT` SQLite-backed Durable Object migrations. Use `pnpm exec wrangler deploy --dry-run` to validate the bundle and bindings without deploying.
