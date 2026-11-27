# terrmin

Find the hour that works — UI prototype for a cross-time-zone meeting-time finder.

This is a **local demo**. Room data lives in the browser's `localStorage`; there is no backend, no account, and no deployment target. Cloudflare Workers / Durable Objects were intentionally removed so the design can be iterated quickly.

## Run

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## How the demo works

- **New Room** — name, date, length, city clocks. Submitting creates a room with a generated slug and saves it in `localStorage`.
- **Room** — `/r/<slug>`. Opening a slug without saved data seeds a six-city demo room, so the layout is always populated.
- **Grid** — one row per city, each row drawn in that city's local day. The selected UTC window is painted at each city's local position.
- **Selection / confirm / copy message** — all local state, persisted to `localStorage`.
- **Presence** — the first three clocks are shown as online. It is mock data, not real presence.
- **Expiry** — each room gets a 24-hour timestamp; after that the room screen shows the expired state.

Rooms are **not shared between devices or browsers**. Clearing site data removes them.

## Stack

Nuxt 4 · Vue 3 · Tailwind CSS v4 · shadcn-vue components · vue-sonner

## Where things live

| Path | Purpose |
| --- | --- |
| `app/pages/index.vue` | New Room |
| `app/pages/r/[slug].vue` | Room, add-city dialog, confirmed state |
| `app/components/` | Grid, rail, window panel, overlap track, city search |
| `app/composables/useRoomDemo.ts` | Local room state and actions |
| `app/utils/room.ts` | Room types, mock room creation, `localStorage` persistence |
| `app/utils/time.ts` | Timezone offsets, working ranges, window scoring, formatting |
| `app/utils/cities.ts` | City catalog and search |
| `app/assets/css/tailwind.css` | Design tokens and typography |

## Build

```bash
pnpm build
```

Standard Nuxt/Nitro build. No Worker or Durable Object configuration is involved.
