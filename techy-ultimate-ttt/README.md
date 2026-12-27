# Techy. Tic-Tac-Toe

The timeless 3×3 duel, distilled: claim the centre, finish your row, block
threats, and build forks — against a friend on this device or a four-level
robot that visibly thinks before it moves.

- **Play — 3×3 Arena** — local pass-and-play PvP, or Vs Robot across four
  levels (Beginner, Casual, Club, Master) running in a dedicated Web Worker.
  The robot pauses a natural 0.5–1.7s per move (by level) under a
  "Thinking…" pill instead of snapping instantly. Play as X, O, or a rolled
  random side; exact undo (1 ply PvP, 2 plies vs Robot), auto-save, move log,
  and separate PvP/Robot scoreboards.
- **Guide & Trainer** — five deterministic interactive drills: take the
  centre, win the row, block the threat, block with a fork, and close the
  diagonal. Completions persist with checkmarks.
- Frosted glass UI, three themes (Warm Ivory, Cool Slate, Soft Sage), pure
  Web Audio sound with a persisted mute toggle. 100% offline, no API calls.

## Run locally

```bash
npm install
npm run dev        # development server
npm run verify     # rules, lessons, AI legality and Master-never-loses checks
npm run typecheck  # strict TypeScript, no emit
npm run build      # typecheck + production build into dist/
```

## How it works

`src/engine/ticTacToe.ts` is a pure, immutable rules engine (legal moves,
three-in-a-row on rows/columns/diagonals, drawn full board). `src/engine/ai.ts`
holds the four difficulty strategies — Beginner and Casual heuristics, Club
depth-4 minimax, and Master full-depth perfect minimax (it never loses).
`src/engine/ai.worker.ts` runs the robot off the main thread with
monotonically increasing request IDs, so any new game, undo, or settings
change cancels the pending search; a sampled thinking delay then holds the
reply so the robot reads as an opponent, not a reflex. Routing is hash-based
(`#/`, `#/play`, `#/trainer`) with Vite `base: './'`, so the built site works
from any static subpath, including GitHub Pages, with no server redirects.

Note: this folder previously shipped an Ultimate (9-board) variant; it has
been replaced with this classic 3×3 game. The folder slug is kept so existing
links keep working.

## GitHub Pages

This game is part of the `techy-games` umbrella site. The root workflow
(`.github/workflows/deploy.yml`) builds this folder and assembles it at
`techy-ultimate-ttt/` in the deployed site. To publish standalone instead, run
`npm run build` and deploy the contents of `dist/` to any static host.
