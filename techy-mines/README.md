# Techy. Mines

A calm zero-guess logic Minesweeper. Mines are placed only after your first
click (with a guaranteed opening around it), and every board is proven
solvable by pure deduction — single-clue counting, the subset/difference
rule, and the global mine count — before you ever see it. No luck, just patterns.

- **Mines Studio** — Classic Easy (9×9, 10 mines), Medium (12×12, 22) and
  Hard (16×16, 40), each with a persistent Best Time record, plus a global
  UTC Daily Board (12×12) that is identical for every player worldwide, one
  locked official attempt per day, a live reset countdown, and a streak.
- **Pattern Guide & Trainer** — five interactive drills: the 1–1 flag, the
  safe reveal, the 1–2–1, chording a satisfied clue, and the 1–2–2–1 subset.
- Fair timer (pauses while the tab is hidden), negative mine counter on
  over-flagging, smart hints that first call out incorrect flags and
  disqualify Best Time/streak eligibility, three themes, synthesized sound,
  and touch controls: Reveal/Flag toggle plus 350ms long-press flagging that
  cancels instantly if you scroll.

## Run locally

```bash
npm install
npm run dev        # development server
npm run verify     # engine, blind solver, generator, daily, hints, lessons
npm run typecheck  # strict TypeScript, no emit
npm run build      # typecheck + production build into dist/
```

## How it works

`src/engine/mines.ts` is a pure board engine (iterative flood fill, safe
chording, win/loss detection). `src/engine/solver.ts` is deliberately blind:
it deduces only from revealed numbers, placed flags, and the mine total —
never from hidden mine positions — and `verifySolvable` uses it to prove
every generated board solvable from the first click before it is dealt.
`src/engine/generator.ts` samples up to 150 verified candidates after the
first click and falls back to a pre-verified seed pool (translated and
re-verified) rather than ever dealing a guessable board. The Daily Board is
`Mulberry32` seeded by the UTC date with a fixed pre-revealed opening.
Routing is hash-based (`#/`, `#/play`, `#/trainer`) with Vite `base: './'`,
so the built site works from any static subpath, including GitHub Pages.

## GitHub Pages

This game is part of the `techy-games` umbrella site. The root workflow
(`.github/workflows/deploy.yml`) builds this folder and assembles it at
`techy-mines/` in the deployed site. To publish standalone instead, run
`npm run build` and deploy the contents of `dist/` to any static host.
