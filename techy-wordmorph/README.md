# Techy. WordMorph

A calm, tactile word-ladder studio. Morph one 4-letter word into another by
changing exactly one letter per rung — every rung a real word, never repeated.

- **Play Studio** — endless unique levels on Easy (par 3–4), Medium (5–6) and
  Hard (7–9), generated from a built-in offline dictionary graph. Pairs never
  repeat until a difficulty is exhausted.
- **Daily Morph** — one shared Medium puzzle per day for everyone, seeded by
  the UTC date, with one locked official attempt per day.
- **Guide & Trainer** — four guided ladders (COLD→CARD, HEAD→SEAL, GAME→TIME,
  COLD→WARM) with a practice board and completion checkmarks.
- Hints, Undo, Give Up / Reveal Path, Exact Par badges, par streaks, share
  text, three quiet themes (Warm Ivory, Cool Slate, Soft Sage), and pure
  Web Audio sound with a persisted mute toggle. 100% offline, no API calls.

## Run locally

```bash
npm install
npm run dev        # development server
npm run verify     # dictionary, lesson, generator and daily checks
npm run typecheck  # strict TypeScript, no emit
npm run build      # typecheck + production build into dist/
```

## How it works

`src/data/words.ts` holds 1,200+ common four-letter words. `src/engine/wordGraph.ts`
builds a wildcard-bucket graph (`_OLD`, `C_LD`, …) so neighbours are one-letter
edits, filters play to the largest connected component, and uses BFS for pars,
hints, reveals and level generation. The daily puzzle is deterministic:
`Mulberry32` seeded with the UTC date string. Routing is hash-based
(`#/`, `#/play`, `#/trainer`) with Vite `base: './'`, so the built site works
from any static subpath, including GitHub Pages, with no server redirects.

## GitHub Pages

This game is part of the `techy-games` umbrella site. The root workflow
(`.github/workflows/deploy.yml`) builds this folder and assembles it at
`techy-wordmorph/` in the deployed site. To publish standalone instead, run
`npm run build` and deploy the contents of `dist/` to any static host.
