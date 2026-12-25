# Techy. 2048 — Precision Edition

A calm, tactile 2048 puzzle for the **Techy. Games** collection — light Apple-style clarity,
frosted glass, silky tile physics, and honest strategy lessons. TypeScript (strict, no `any`),
React, Vite, CSS Modules with custom properties. Part of
[techy-games](https://github.com/YOUR-USERNAME/techy-games) (Techy. Chess is the sibling game).

## Features

- **Classic mode — 3×3, 4×4, 5×5:** endless play past 2048 (celebration toast), auto-save after
  every move (refresh-safe), **separate Best score per board size**, undo stack of the last
  10 moves (Best never rolls back).
- **Daily Challenge (4×4, global UTC seed):** Mulberry32 PRNG seeded from today’s UTC date —
  everyone worldwide gets the same board and spawn order. One official ranked attempt per day,
  **no undo**, persisted board/PRNG state, streak tracking, countdown to the next UTC midnight,
  and unranked **Practice Again** runs that never touch your official score.
- **Ghost-tile merge animation:** both merging tiles slide together for 140 ms (original ids,
  `z-index: 1`), then the merged tile pops in (`z-index: 2`, delayed `0.85 → 1.08 → 1`).
  A tile merges at most once per move. Fast input flushes pending cleanups safely.
  `prefers-reduced-motion` disables slide/pop/delay.
- **Controls:** Arrow keys + WASD, `Z`/`Ctrl+Z` undo (Classic), `R` new game, smooth pointer
  swipe (24 px dead-zone, `touch-action: none`).
- **Strategy Trainer:** 5 interactive drills — Corner Locking, the Snake Pattern, Never Break
  the Wall, Full-Row Discipline, Chain Merge Finale — with shake feedback, hints after mistakes,
  and persisted completion.
- **Themes:** Warm Ivory, Cool Slate, Soft Sage — live-switched, persisted. Six matte tile
  palettes never neon.
- **Sound:** fully synthesized Web Audio (slide tick, merge pop that rises with tile value,
  new-best chord, bump). Glassy persisted mute toggle.
- **Hash routing** (`#/`, `#/play`, `#/trainer`) — refreshing any screen works on GitHub Pages.

## Run locally

```bash
npm install
npm run dev
```

```bash
npm run typecheck   # tsc --noEmit (strict)
npm run verify      # engine + lesson-solvability + daily-seed regression checks
npm run build       # typecheck + production build into dist/
npm run preview     # serve the production build
```

## Deploy (GitHub Pages, part of techy-games)

This repo folder sits inside the `techy-games` repository. The root
`.github/workflows/deploy.yml` builds this game and publishes it at
`https://YOUR-USERNAME.github.io/techy-games/techy-2048/`. After pushing, enable
**Settings → Pages → Source: GitHub Actions** once. `vite.config.ts` uses `base: './'`, so the
build works from any sub-path.

## Layout

```
src/
  engine/    game2048.ts (pure slide/spawn/canMove) · prng.ts (Mulberry32) · types.ts
  data/      lessons.ts (5 trainer drills, strict win-condition schema)
  components/ Board · Tile · GlassButton · ThemePicker · TopBar · ConfirmPopover · ScorePill
  views/     HubView · GameView · TrainerView
  styles/    tokens.css · themes.css · global.css
  utils/     sound.ts · storage.ts
```
