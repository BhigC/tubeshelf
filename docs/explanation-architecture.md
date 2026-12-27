# TubeShelf Architecture & Trade-Offs

TubeShelf turns passive YouTube tutorials into live Agora classrooms with timestamp-synced commerce. Every architectural decision optimizes for two realities: zero-friction onboarding for creators and learners, and resilient live demos under unreliable network or API-key conditions.

## 1. Server-Side Agora Token Minting (`/api/agora/token`)

**Problem:** Modern Agora Console projects enforce Secured Mode (`App ID + Token required`). Generating temporary tokens by hand expires after 24 hours and breaks dynamic rooms created from pasted YouTube URLs.

**Approach:** `src/app/api/agora/token/route.ts` signs a fresh 1-hour RTC publisher token on demand using `agora-token` (`RtcTokenBuilder.buildTokenWithUid`) for any channel slug (`tubeshelf-<slug>`). The Primary Certificate stays server-only (`AGORA_APP_CERTIFICATE`) and never ships to the browser.

**Fallback:** If `NEXT_PUBLIC_AGORA_APP_ID` is unset or a user denies camera/mic permission, `AgoraStage` degrades cleanly to local `getUserMedia` preview plus `BroadcastChannel` cross-tab sync for chat and Raise Hand.

## 2. Penny-Exact Revenue Splits (`src/lib/pricing.ts`)

**Problem:** Naive floating-point math (`total * 0.75`, `total * 0.15`, `total * 0.10`) drifts by \$0.01 on odd prices or 10%-off bundles, breaking accounting invariants.

**Approach:** `calculateOrderSplit` rounds `platformShareUsd` (15%) and `poolShareUsd` (10%) to exact cents first, then assigns `creatorShareUsd = round2(totalUsd - platformShareUsd - poolShareUsd)`. The three shares always sum exactly to `totalUsd`, and any 1-cent rounding residual goes to the creator.

## 3. Zero-Config Persistence & Serverless Safety (`src/lib/store.ts` + `src/lib/local-rooms.ts`)

**Problem:** Requiring Postgres or Supabase setup before running blocks rapid evaluation and local judging.

**Approach:** The server keeps a `globalThis`-guarded store pre-seeded with 3 real tutorial rooms (`wok-seared-basics`, `fullstack-desk-setup`, `cinema-lighting-101`). Generated rooms and updates mirror to browser `localStorage` (`mergeRooms` treats server data as authoritative while preserving client-only rooms across serverless cold starts).

**Trade-off:** Cross-device persistence for newly generated rooms requires swapping `roomStore` for Postgres/Supabase in production. All route handlers call `roomStore` methods rather than mutating arrays directly, keeping that migration isolated to one file.

## Related

- [README](../README.md)
- [API Reference](reference-api.md)
