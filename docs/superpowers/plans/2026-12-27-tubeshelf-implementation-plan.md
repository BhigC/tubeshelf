# TubeShelf Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify TubeShelf, a B2B2C web app that turns any YouTube tutorial into a live, Agora-powered shoppable watch-along classroom with micro-quizzes, 1-click Lesson Kit checkout, and a B2B Brand Sponsor Portal.

**Architecture:** Single Next.js 15 App Router TypeScript app in `/Users/mac/.gemini/antigravity/scratch/tubeshelf` with Zod-validated API routes (`/api/rooms`, `/api/rooms/[slug]`, `/api/rooms/generate`, `/api/orders`, `/api/sponsors`), an in-memory store seeded with 3 real YouTube tutorials (synced with client `localStorage`), real `agora-rtc-sdk-ng` voice/video rooms with graceful local preview + `BroadcastChannel` fallback, Impeccable UI in the `pgvx` palette, and Docker + GitHub Actions CI.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Zod, `agora-rtc-sdk-ng`, `lucide-react`, Vitest.

**Spec:** `/Users/mac/.gemini/antigravity/scratch/tubeshelf/docs/superpowers/specs/2026-12-27-tubeshelf-design.md`

## Global Constraints

- Project root: `/Users/mac/.gemini/antigravity/scratch/tubeshelf`, brand name `TubeShelf` everywhere.
- Exact `pgvx` color palette (`#181818`, `#202020`, `#262626`, `#f5f5f4`, `#7eb3c1`, `#d09372`, `#74bd97`, `#db8090`) + `Space Grotesk`, `IBM Plex Sans`, `IBM Plex Mono`.
- Impeccable craft floor: NO eyebrow/kicker pills above headings, NO nested cards, NO emoji icons (use `lucide-react`), NO gradient text, themed `::selection`/focus/scrollbars, welcoming plain-English UX.
- Zero login walls, zero mandatory external DBs, zero crashes when `NEXT_PUBLIC_AGORA_APP_ID`, `GEMINI_API_KEY`, or `OPENAI_API_KEY` are unset.
- Revenue split math fixed: `75%` creator, `15%` platform, `10%` brand/referral pool, rounded to cents with exact penny conservation (`creatorShareUsd + platformShareUsd + poolShareUsd === totalUsd`). Full Lesson Kit discount = `10%`.
- Every task must leave `npx tsc --noEmit` and `npx vitest run` green.

---

### Task 1: Project Scaffold, Config, Core Types & Pricing/YouTube Engine

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `postcss.config.mjs`, `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/lib/types.ts`, `src/lib/pricing.ts`, `src/lib/youtube.ts`
- Test: `tests/core.test.ts`

**Interfaces:**
- `src/lib/types.ts`: `QuizItem`, `LessonStep`, `ShoppableItem`, `ClassroomRoom`, `OrderRecord`, `ChatMessage`, `GenerateRoomRequestSchema`, `CreateOrderRequestSchema`, `SponsorSlotRequestSchema`
- `src/lib/pricing.ts`: `calculateOrderSplit(pricesUsd: number[], isBundle: boolean)` returning exact 2-decimal `{ subtotalUsd, discountUsd, totalUsd, creatorShareUsd, platformShareUsd, poolShareUsd }`
- `src/lib/youtube.ts`: `extractYoutubeId(url: string): string | null`, `fetchYoutubeMetadata(youtubeId: string): Promise<{ title: string; authorName: string; thumbnailUrl: string }>`

- [ ] Scaffold Next.js 15 + Tailwind v4 + Vitest + `zod`, `lucide-react`, `agora-rtc-sdk-ng`; configure `Space_Grotesk`, `IBM_Plex_Sans`, `IBM_Plex_Mono` in `layout.tsx` and `pgvx` CSS tokens + browser surface theming in `globals.css`.
- [ ] TDD `tests/core.test.ts`: schema validation, exact 75/15/10 penny conservation (single & 10%-off bundle), YouTube URL extraction (standard, short, shorts, embed, rejecting non-YouTube hosts).
- [ ] Implement `types.ts`, `pricing.ts`, `youtube.ts`, run `npx tsc --noEmit && npx vitest run`, commit.

---

### Task 2: Seed Rooms, AI/Fallback Extractor, Server Store & REST API Routes

**Files:**
- Create: `src/lib/seed-rooms.ts`, `src/lib/extractor.ts`, `src/lib/store.ts`
- Create: `src/app/api/rooms/route.ts`, `src/app/api/rooms/[slug]/route.ts`, `src/app/api/rooms/generate/route.ts`, `src/app/api/orders/route.ts`, `src/app/api/sponsors/route.ts`
- Test: `tests/api-store.test.ts`

**Interfaces:**
- `SEED_ROOMS`: 3 real public YouTube tutorial rooms (`wok-seared-basics`, `fullstack-desk-setup`, `cinema-lighting-101`), each with 4 chapters/quizzes & 4 timestamped shoppable products.
- `generateClassroomFromVideo(youtubeId, youtubeUrl)`: optional Gemini/OpenAI JSON extraction + deterministic category-aware fallback that never throws.
- `roomStore`: `listRooms()`, `getRoom(slug)`, `addRoom(room)`, `recordOrder(input)`, `sponsorTimestamp(input)`, `reset()`.
- All 5 API route handlers with Zod validation (`200`, `201`, `400`, `404`).

- [ ] TDD `tests/api-store.test.ts`: seed rooms integrity, offline/no-key extractor fallback, `GET /api/rooms`, `POST /api/rooms/generate` (400 invalid, 201 valid), `POST /api/orders` (exact creator earnings increment), `POST /api/sponsors` (400 negative price, 404 unknown slug, 200 live swap).
- [ ] Implement store, extractor, seed rooms, and all 5 routes; run `npx tsc --noEmit && npx vitest run`, commit.

---

### Task 3: Agora RTC Wrapper, Live Stage & Classroom Components

**Files:**
- Create: `src/lib/agora.ts`, `src/components/Navbar.tsx`, `src/components/AgoraStage.tsx`, `src/components/QuizBar.tsx`, `src/components/ShopShelf.tsx`
- Test: `tests/agora-fallback.test.ts`

**Interfaces:**
- `getRtcMode(): 'agora' | 'local-preview'`, `createRoomSyncChannel(slug, onEvent)`
- `<Navbar activeRoute="home" | "room" | "brands" liveEarningsUsd?: number />`
- `<AgoraStage roomSlug creatorName activeLearners currentSec onSyncSeek />`
- `<QuizBar steps currentStepIndex completedStepIds onCompleteStep />`
- `<ShopShelf roomSlug items currentSec onOrderComplete />`

- [ ] TDD `tests/agora-fallback.test.ts`: `getRtcMode()` and `BroadcastChannel`-safe sync helper.
- [ ] Implement `agora.ts` (client-only dynamic import of `agora-rtc-sdk-ng` + graceful local webcam/mic preview fallback) and all 4 Impeccable UI components (`pgvx` palette, `lucide-react` icons, no eyebrow kickers, no nested cards, warm welcoming copy).
- [ ] Run `npx tsc --noEmit && npx vitest run`, commit.

---

### Task 4: Pages (`/`, `/room/[slug]`, `/brands`) & DevOps (`Dockerfile`, CI, `README.md`)

**Files:**
- Create: `src/app/page.tsx`, `src/app/room/[slug]/page.tsx`, `src/app/brands/page.tsx`
- Create: `Dockerfile`, `.dockerignore`, `.github/workflows/ci.yml`, `.env.example`, `README.md`

**Interfaces:**
- `/`: Ultra-welcoming Home Page — centered YouTube URL paste bar ("Open Classroom"), 3 plain steps, 3 clickable live room cards (`wok-seared-basics`, `fullstack-desk-setup`, `cinema-lighting-101`).
- `/room/[slug]`: Split live classroom — synced YouTube IFrame player + chapter jump buttons + `QuizBar` on left; `AgoraStage` + timestamp-synced `ShopShelf` ("On Screen Now" highlight + 1-click buy + Full Kit 10% off + live Creator Earnings ticker) on right, with `localStorage` persistence.
- `/brands`: Simple B2B Brand Sponsor Portal — 3 headline KPIs, live room/timestamp conversion table, and interactive "Sponsor Timestamp" form that swaps products live into any room.
- DevOps: Multi-stage Node 20 Alpine `Dockerfile` (`output: 'standalone'`), GitHub Actions CI running `tsc`, `vitest`, `next build`, `.env.example`, and clean `README.md` with third-party credits.

- [ ] Implement all 3 pages and DevOps files.
- [ ] Run full verification: `npx tsc --noEmit && npx vitest run && npm run build`, commit.
