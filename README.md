# TubeShelf

Turn any YouTube tutorial into a live, shoppable Agora watch-along classroom.

Small YouTube educators earn \$0 until they pass 1,000 subscribers and 4,000 watch hours. Viewers watching cooking, coding, or camera tutorials leave to hunt for the tools shown on screen, so creators capture nothing and brands miss high-intent buyers. TubeShelf fixes both sides: paste any YouTube tutorial link to open a live Agora voice/video classroom with chapter Quick Checks and a timestamp-synced product shelf where creators keep **75%** from Day 1.

## Architecture

![TubeShelf Architecture](diagrams/tubeshelf-architecture.png)

Source files: [Mermaid source](diagrams/tubeshelf-architecture.mmd) · [Editable Excalidraw scene](diagrams/tubeshelf-architecture.excalidraw) · [SVG](diagrams/tubeshelf-architecture.svg).

For the design trade-offs behind Secured Mode Agora tokens, penny-exact splits, and offline fallbacks, read [docs/explanation-architecture.md](docs/explanation-architecture.md).

## Quickstart (Working App in 3 Steps)

**Prerequisites:** Node.js 20+ and npm.

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the dev server:**
   ```bash
   npm run dev
   ```
3. **Open `http://localhost:3000`** (zero API keys required). Click any pre-loaded live room (`Wok Seared Basics`, `Full-Stack Desk & Dev Setup`, `Cinema Lighting 101`) or paste any public YouTube tutorial URL.

### Enable Live Agora Cloud RTC & Gemini Extraction (Optional)

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Required | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_AGORA_APP_ID` | Optional | Enables multi-user Agora Web SDK voice/video channels. Without it, TubeShelf runs local webcam/mic preview + `BroadcastChannel` multi-tab sync. |
| `AGORA_APP_CERTIFICATE` | Optional | Enables Secured Mode (`App ID + Token`) via `POST /api/agora/token`, minting signed 1-hour RTC tokens per room. |
| `GEMINI_API_KEY` | Optional | Uses Gemini 2.0 Flash (3s timeout) to extract chapters, quizzes, and tools from pasted YouTube links. Falls back cleanly to category templates when unset. |

## Core Surfaces

- **Home (`/`):** Paste any YouTube URL (`watch`, `youtu.be`, `shorts`, `embed`) to generate a live classroom, or join 3 pre-loaded rooms with zero login friction.
- **Live Classroom (`/room/[slug]`):** Synced YouTube IFrame player, interactive chapter timeline, 1-tap EdTech **Quick Check** quizzes with mastery bar, **Watch Together** Agora RTC voice/video stage with Raise Hand and Live Q&A, and **Shop What's On Screen** timestamp-synced commerce.
- **B2B Brand Portal (`/brands`):** Live GMV, timestamp conversion rate, and creator payout metrics, plus a **Sponsor This Timestamp** workflow that swaps a sponsored product directly into any room.

## B2B2C Business Model

1. **Marketplace Take-Rate (15%):** Every individual tool or 10%-off Full Lesson Kit purchase splits automatically with exact 2-decimal penny conservation:
   - **75%** Creator payout (Day 1, no 1,000-sub wall)
   - **15%** TubeShelf platform fee
   - **10%** Brand & referral pool
2. **B2B Timestamp Sponsorships (`/brands`):** E-commerce brands pay CPA (\$5–\$12/order) plus SaaS seats to place products at the exact second learners see them used in a tutorial.

## API Overview

Full request/response schemas and `curl` examples live in [docs/reference-api.md](docs/reference-api.md).

| Method & Path | Purpose |
| --- | --- |
| `GET /api/rooms` | List all active rooms (seed + user-generated) |
| `GET /api/rooms/[slug]` | Fetch a single room by slug |
| `POST /api/rooms/generate` | Validate YouTube URL, extract chapters/tools, create room |
| `POST /api/orders` | Record sandbox order, compute exact 75/15/10 split, update creator earnings |
| `POST /api/sponsors` | Swap a sponsored product into a room timestamp |
| `POST /api/agora/token` | Mint a signed 1-hour Agora RTC token for Secured Mode |

## Verification & DevOps

```bash
npm run typecheck   # tsc --noEmit (0 errors)
npm test            # Vitest (42 unit & API tests)
npm run build       # Next.js standalone production build
```

- **Docker:** Multi-stage Node 20 Alpine build in [Dockerfile](Dockerfile):
  ```bash
  docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=your_id -t tubeshelf .
  docker run -p 3000:3000 -e AGORA_APP_CERTIFICATE=your_cert tubeshelf
  ```
- **CI:** GitHub Actions workflow in [.github/workflows/ci.yml](.github/workflows/ci.yml) runs `npm ci`, `typecheck`, `test`, and `build` on every push and pull request.

## Documentation Index

- [API Reference](docs/reference-api.md) (Reference)
- [Architecture & Trade-Offs](docs/explanation-architecture.md) (Explanation)
- [Design System (`DESIGN.md`)](DESIGN.md)

## Third-Party Acknowledgments

- **Next.js 15 & React 19** (MIT): App Router framework and UI runtime
- **Tailwind CSS v4** (MIT): Utility styling
- **Agora Web SDK (`agora-rtc-sdk-ng`) & `agora-token`**: Real-time audio/video channels and server-side RTC token signing
- **Zod** (MIT): Request and response schema validation
- **Lucide React** (ISC): Icon set
- **YouTube oEmbed & IFrame Player API**: Video metadata and embedded playback
- **Google Fonts (`Space Grotesk`, `IBM Plex Sans`, `IBM Plex Mono`)**: Typography
- **Google Gemini API** (optional): Structured chapter and product extraction
- **Vitest** (MIT): Unit and route-handler testing
- **Color Palette**: Adapted from the `pgvx` warm-charcoal, glacier-teal, and terracotta palette
