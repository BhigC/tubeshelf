# TubeShelf

Turn any YouTube tutorial into a live, shoppable classroom with synced chapters, quick checks, live voice/video study rooms, and timestamped product shelves.

## Problem & Solution

Millions of people learn cooking, coding, and filmmaking from YouTube tutorials, yet three gaps remain:

1. **Creators lose revenue** by burying affiliate links inside collapsed description boxes instead of featuring gear when learners actually see it used.
2. **Learners watch alone** with no structured checkpoints, quick quizzes, or live peers to ask questions mid-step.
3. **Brands guess at attribution** instead of sponsoring the exact timestamp where their tool solves a real problem.

TubeShelf closes all three gaps with zero login friction: paste any YouTube URL on `/`, and TubeShelf builds a live room with 4 interactive chapters, comprehension checks, an Agora-ready watch-together stage, and a shoppable shelf synced to the current timestamp.

## Business Model (B2B2C)

Every product or bundle sale uses an exact penny-safe revenue split:

- **75% Creator** — paid from Day 1, no minimum follower count.
- **15% Platform** — funds hosting, extraction, and checkout infrastructure.
- **10% Brand & Learner Pool** — funds referral rebates and co-marketing incentives.

Buying all tools in a lesson triggers an automatic **10% bundle discount** before the 75/15/10 split.

On the B2B side (`/brands`), sponsors inspect live classroom inventory, conversion rates, and estimated ROAS, then book a **timestamped product placement** (`POST /api/sponsors`) at the exact second a tool appears on screen.

## Architecture

- **Frontend:** Next.js 15 App Router, React 19, Tailwind CSS v4, `lucide-react` icons, and Google Fonts (`Space Grotesk`, `IBM Plex Sans`, `IBM Plex Mono`).
- **API & Store:** 5 App Router route handlers backed by Zod validation and an in-memory store seeded with 3 live classrooms (`wok-seared-basics`, `fullstack-desk-setup`, `cinema-lighting-101`). Generated and updated rooms also sync to `localStorage` (`tubeshelf:rooms`) for resilience across serverless restarts.
- **Extraction Pipeline:** Fetches real title/author/thumbnail via YouTube oEmbed, attempts structured chapter/quiz/tool generation via Gemini 2.0 Flash when `GEMINI_API_KEY` is set, and falls back deterministically to curated category templates within a 3-second timeout.
- **Live Watch Together:** Uses `agora-rtc-sdk-ng` when `NEXT_PUBLIC_AGORA_APP_ID` is configured. Without a key, it gracefully uses local browser camera/mic preview plus `BroadcastChannel` for live chat, hand raises, seek sync, and order notifications across tabs.

### Pages & API Routes

- `/` — Paste any YouTube link or enter a live seeded room.
- `/room/[slug]` — Embedded YouTube player, chapter timeline with auto-advance clock, `QuizBar`, `AgoraStage`, and `ShopShelf`.
- `/brands` — Dynamic GMV/CVR/payout metrics, live inventory table, and inline timestamp sponsor form.
- `GET /api/rooms` — List classrooms.
- `GET /api/rooms/[slug]` — Load a classroom by slug.
- `POST /api/rooms/generate` — Generate a classroom from a YouTube URL.
- `POST /api/orders` — Record a single-item or bundle sandbox order with exact 75/15/10 math.
- `POST /api/sponsors` — Replace or sponsor the closest timestamp slot in a room.

## Quickstart

```bash
npm install
cp .env.example .env.local # optional — app runs without any API keys
npm run dev
```

Open `http://localhost:3000`.

### Checks

```bash
npm run typecheck
npm test
npm run build
```

## Environment Variables

Both keys in `.env.example` are optional:

| Variable | Purpose | Default when unset |
| --- | --- | --- |
| `NEXT_PUBLIC_AGORA_APP_ID` | Enables live multi-user Agora Web SDK voice/video channels. | Local preview + `BroadcastChannel` room sync. |
| `GEMINI_API_KEY` | Enables Gemini 2.0 Flash extraction for pasted YouTube links. | Deterministic category templates (`Cooking`, `Coding`, `Camera Gear`, `Fitness`, `General`). |

## Docker & CI

Build and run the multi-stage standalone production image (Node 20 Alpine, non-root `nextjs` user, port `3000`):

```bash
docker build -t tubeshelf .
docker run -p 3000:3000 tubeshelf
```

GitHub Actions (`.github/workflows/ci.yml`) runs on every `push` and `pull_request` to execute `npm ci`, `npm run typecheck`, `npm test`, and `npm run build`.

## Third-Party Acknowledgments

TubeShelf builds on the following open-source libraries, SDKs, fonts, and public web APIs:

- **Next.js** — App Router framework, server routes, and standalone build output.
- **React & React DOM** — UI rendering and hooks.
- **Tailwind CSS** — Styling and design token utilities.
- **Zod** — Runtime request and AI response schema validation.
- **Agora Web SDK (`agora-rtc-sdk-ng`)** — Real-time audio/video room transport.
- **Lucide React** — Consistent vector UI icons.
- **YouTube oEmbed & IFrame Player API** — Video metadata lookup and embedded playback.
- **Google Fonts** — `Space Grotesk`, `IBM Plex Sans`, and `IBM Plex Mono`.
- **Google Gemini 2.0 Flash API** *(optional)* — Structured lesson and product extraction.
- **Vitest, jsdom & TypeScript** — Automated testing and static type checking.
