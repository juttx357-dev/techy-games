# Techy. Gravity Four

A calm, tactile Connect 4 studio. Drop discs, build forks, and — in Pop Out
mode — pull your own bottom disc out from under the column to flip the board.
Local pass-and-play or a four-level Web Worker robot, with full keyboard play.

- **Gravity Arena** — Classic and Pop Out variants (mover wins simultaneous
  fours; threefold repetition draws), Local PvP or Vs Robot across Beginner,
  Casual, Club (900ms alpha-beta) and Master (1500ms, odd/even threat aware).
  Exact undo (1 ply PvP, 2 plies vs Robot), auto-save, separate scoreboards
  per variant × opponent, and a Drop/Pop Out toggle plus per-column chevrons.
- **Guide & Trainer** — five interactive drills: take the win, block the
  threat, build the fork, stack the vertical, and win by popping.
- Frosted glass UI, three themes (Warm Ivory, Cool Slate, Soft Sage),
  drop/slide/victory Web Audio sounds with a persisted mute toggle,
  dropping-disc physics, hover ghosts, and keyboard support
  (1–7, arrows + Enter, Z undo, R restart). 100% offline.

## Run locally

```bash
npm install
npm run dev        # development server
npm run verify     # rules, Pop Out tiebreak/repetition, lessons, AI timing
npm run typecheck  # strict TypeScript, no emit
npm run build      # typecheck + production build into dist/
```

## How it works

`src/engine/gravityFour.ts` is a pure, immutable rules engine (gravity drops,
column shifts on pop, four-window win detection, 3-fold repetition via
position keys). `src/engine/ai.ts` holds the four difficulty strategies;
`src/engine/ai.worker.ts` runs search off the main thread with monotonic
request IDs — any new game, undo, mode, or side change cancels the pending
search and restarts the worker, so a delayed robot move can never land on a
fresh board. Routing is hash-based (`#/`, `#/play`, `#/trainer`) with Vite
`base: './'`, so the built site works from any static subpath, including
GitHub Pages, with no server redirects.

## GitHub Pages

This game is part of the `techy-games` umbrella site. The root workflow
(`.github/workflows/deploy.yml`) builds this folder and assembles it at
`techy-gravity-four/` in the deployed site. To publish standalone instead, run
`npm run build` and deploy the contents of `dist/` to any static host.
