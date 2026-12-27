# TubeShelf — Design System (`DESIGN.md`)

## Palette (from pgvx)
- `--bg-default`: `#181818`
- `--bg-paper`: `#202020`
- `--bg-light`: `#262626`
- `--text-primary`: `#f5f5f4`
- `--text-secondary`: `rgba(245, 245, 244, 0.78)`
- `--text-muted`: `rgba(245, 245, 244, 0.64)`
- `--primary`: `#7eb3c1` (light `#a3c9d2`, dark `#5d99a8`, contrast `#0f242b`)
- `--secondary`: `#d09372` (light `#e2b095`, dark `#a86f4f`, contrast `#2b160c`)
- `--success`: `#74bd97`
- `--warning`: `#e89a3e`
- `--error`: `#db8090`
- `--border-main`: `rgba(126, 179, 193, 0.18)`
- `--border-strong`: `rgba(126, 179, 193, 0.32)`

## Typography
- Display: `Space Grotesk` (Google Font via `next/font/google`)
- Body: `IBM Plex Sans`
- Data / Timestamps / Prices: `IBM Plex Mono` with `font-variant-numeric: tabular-nums`

## UX & Impeccable Craft Floor
- Welcoming, dead-simple UX: plain English labels, one unmistakable YouTube paste bar on `/`, zero login friction.
- No kicker/eyebrow labels above headings. Let headings carry their own weight.
- No nested cards, no gradient text, no one-sided accent bars, no emoji used as UI icons (use `lucide-react`).
- Theme browser surfaces: `::selection` tinted with `#7eb3c1`, `caret-color: #7eb3c1`, clear `focus-visible` outlines, styled scrollbars.
- Full interactive states: hover, focus, loading, empty, error, disabled.
