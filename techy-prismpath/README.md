# Techy. PrismPath

A calm light-beam mirror puzzle. Rotate frosted mirrors and half-silvered
splitters to bend amber, sky, and rose beams into their matching crystals —
every level handcrafted and machine-verified to start unsolved and solve at
exactly its par.

- **PrismPath Studio** — 12 escalating levels across Intro, Splitters, and
  Colors & Filters tiers, with locked progression, best-rotation records,
  Perfect Par stars, undo/reset, and hints that pulse one mis-rotated tile
  (marking the run "Hint Used").
- **Daily Prism** — the same scrambled multi-mirror puzzle for everyone,
  seeded by the UTC date: auto-saved attempts, one locked official result
  per day, streaks, and a live reset countdown.
- **Optics Guide & Trainer** — four interactive drills: 45° mirrors, routing
  around a wall, beam splitters, and recolouring through a filter.
- Frosted glass UI, three themes (Warm Ivory, Cool Slate, Soft Sage), and
  pure Web Audio sound — glass-tink rotations, rising crystal pings, locked
  ticks, and a warm solving chord — with a persisted mute toggle.

## Run locally

```bash
npm install
npm run dev        # development server
npm run verify     # reflections, splitter/filter, cycle guard, level pars, daily
npm run typecheck  # strict TypeScript, no emit
npm run build      # typecheck + production build into dist/
```

## How it works

`src/engine/rayTracer.ts` is a pure, cycle-safe tracer: a BFS queue of rays
keyed by `(r, c, dir, color)` in a visited set, so facing mirrors and
splitter loops terminate immediately instead of hanging, with a hard cap of
256 beam segments. Mirrors reflect (`/` and `\` tables), splitters pass the
beam straight and reflect a copy, filters recolour, and a level is won only
when every crystal is lit by its matching colour. Every level's par is the
exact brute-forced minimum number of rotations, asserted in
`scripts/verify.ts`. The Daily Prism picks a curated template from the
UTC-date `Mulberry32` seed and scrambles its tiles, guaranteeing an unsolved
start. Routing is hash-based (`#/`, `#/play`, `#/trainer`) with Vite
`base: './'`, so the built site works from any static subpath, including
GitHub Pages, with no server redirects.

## GitHub Pages

This game is part of the `techy-games` umbrella site. The root workflow
(`.github/workflows/deploy.yml`) builds this folder and assembles it at
`techy-prismpath/` in the deployed site. To publish standalone instead, run
`npm run build` and deploy the contents of `dist/` to any static host.
