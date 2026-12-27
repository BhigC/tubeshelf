# TubeShelf — Design Specification

**Date:** 2026-12-27
**Event:** Agora Edtech Sprint (HCM) — VisionTech Hackathon (Deadline: Dec 28, 2026 @ 22:00 UTC)
**Track:** B2B2C EdTech × E-Commerce × Real-Time Communication (Web + DevOps + Entertainment)

## 1. Problem & Product

Small YouTube educators earn \$0 until they pass YouTube's 1,000-subscriber and 4,000-watch-hour wall. Viewers watching tutorials leave to hunt for the exact tools, ingredients, or gear used on screen. **TubeShelf** turns any YouTube tutorial into a live, shoppable Agora watch-along classroom. Creators earn 75% from Day 1 via timestamp-synced product kits; e-commerce brands pay to sponsor exact lesson timestamps and track conversion ROI.

## 2. Goals, Non-Goals, Constraints

- **Goals:**
  - Welcoming, zero-clutter UX: open `/` and immediately know where to paste a YouTube link or click a live room.
  - 3 pre-loaded real YouTube tutorial rooms (Cooking, Coding, Camera Gear) + live custom YouTube URL generator.
  - Real `agora-rtc-sdk-ng` voice/video watch-along rooms with automatic local preview + `BroadcastChannel` multi-tab fallback when `NEXT_PUBLIC_AGORA_APP_ID` is unset.
  - Timestamp-synced product highlights ("On Screen Now") + 1-tap chapter micro-quizzes + mastery progress bar.
  - 1-click Lesson Kit sandbox checkout (10% bundle discount; exact 75% creator / 15% platform / 10% brand pool split) updating Creator Earnings live.
  - `/brands` B2B Brand Sponsor Portal where brands swap a sponsored product into any room timestamp and inspect conversion/ROAS metrics.
  - Production DevOps: multi-stage `Dockerfile`, GitHub Actions CI, Vitest suite, and clear `README.md` with third-party acknowledgments.
- **Non-Goals:** Real credit-card KYC, mandatory user login walls, external database provisioning.
- **Visual World (`DESIGN.md`):** Warm charcoal (`#181818`, `#202020`, `#262626`), warm off-white ink (`#f5f5f4`), Glacier Teal (`#7eb3c1`), Warm Copper (`#d09372`), Sage Green (`#74bd97`), Soft Rose (`#db8090`), `Space Grotesk` + `IBM Plex Sans` + `IBM Plex Mono`. Built to Impeccable craft floor (no eyebrow kickers above headings, no nested cards, `lucide-react` icons only, themed browser surfaces).
