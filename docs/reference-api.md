# TubeShelf API Reference

All routes live under `src/app/api/`, accept and return JSON, and validate inputs with Zod (`src/lib/types.ts`).

## `GET /api/rooms`

Returns all seed and user-generated classrooms currently in the store.

- **Response `200 OK`:** `{ "rooms": ClassroomRoom[] }`

```bash
curl -s http://localhost:3000/api/rooms
```

## `GET /api/rooms/[slug]`

Fetches a single classroom by its URL slug.

- **Path params:** `slug` (string, e.g., `wok-seared-basics`)
- **Response `200 OK`:** `{ "room": ClassroomRoom }`
- **Response `404 Not Found`:** `{ "error": "Classroom not found" }`

## `POST /api/rooms/generate`

Validates a YouTube URL (`youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/embed/`), fetches oEmbed metadata, generates 4 lesson steps with quizzes and 4 timestamped shoppable tools, and stores the room.

- **Body:** `{ "youtubeUrl": string }`
- **Response `201 Created`:** `{ "room": ClassroomRoom }`
- **Response `400 Bad Request`:** `{ "error": string }` (non-YouTube host or malformed URL)

```bash
curl -s -X POST http://localhost:3000/api/rooms/generate \
  -H "Content-Type: application/json" \
  -d '{"youtubeUrl":"https://www.youtube.com/watch?v=ZJy1ajvMU1k"}'
```

## `POST /api/orders`

Records a sandbox checkout order, calculates the 10% bundle discount (when `isBundle: true`) and exact 75% creator / 15% platform / 10% pool split, and increments the room's `earningsUsd`, `totalOrders`, and purchased item counts.

- **Body:**
  ```json
  {
    "roomSlug": "wok-seared-basics",
    "itemIds": ["wok-item-1"],
    "isBundle": false,
    "buyerName": "Guest Learner"
  }
  ```
- **Response `201 Created`:** `{ "order": OrderRecord, "room": ClassroomRoom }`
- **Response `400` / `404`:** `{ "error": string }`

## `POST /api/sponsors`

Replaces the closest-timestamp product in a classroom with a sponsored placement (`isSponsored: true`).

- **Body:**
  ```json
  {
    "roomSlug": "wok-seared-basics",
    "timestampSec": 24,
    "name": "Pro Titanium Wok",
    "brand": "Kanso Kitchen",
    "priceUsd": 49,
    "sponsorCpaUsd": 6.5
  }
  ```
  Optional `affiliateUrl` must use `http:` or `https:`.
- **Response `200 OK`:** `{ "item": ShoppableItem, "room": ClassroomRoom }`
- **Response `400` / `404`:** `{ "error": string }`

## `POST /api/agora/token`

Mints a 1-hour Agora RTC publisher token (`RtcTokenBuilder.buildTokenWithUid`) when `AGORA_APP_CERTIFICATE` is configured. Returns `{ "token": null, "mode": "testing" }` when only `NEXT_PUBLIC_AGORA_APP_ID` is set.

- **Body:** `{ "channelName": string (1–64 chars, /^[a-zA-Z0-9_-]+$/), "uid"?: number }`
- **Response `200 OK`:** `{ "token": string | null, "appId": string, "channelName": string, "uid": number, "mode": "secured" | "testing" }`
- **Response `400` / `503`:** `{ "error": string }`

## Related

- [README](../README.md)
- [Architecture & Trade-Offs](explanation-architecture.md)
