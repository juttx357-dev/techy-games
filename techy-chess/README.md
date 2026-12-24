# Techy. Chess

A calm, tactile chess web app — light, airy, and handcrafted like a native Apple app.
Two experiences: a **Game Studio** (pass-and-play + a four-level robot) and a **Guide & Trainer**
with eight progressive levels. Built with TypeScript (strict, no `any`), React, Vite,
CSS Modules with custom properties, `chess.js`, and real bundled `cburnett` SVG pieces.

## Features

- **Hash routing** (`#/`, `#/play`, `#/trainer`) — refreshing any screen works on GitHub Pages with no 404s.
- **Full chess rules** via `chess.js`: castling, en passant, promotion modal, check/checkmate,
  stalemate, threefold repetition, insufficient material, fifty-move rule.
- **Interaction**: click-to-select/click-to-move *and* smooth pointer drag-and-drop; legal-move dots,
  capture rings, last-move tint, check glow, board coordinates.
- **Player vs Player**: local pass-and-play — the board stays put (Flip only when you press it), plus a fullscreen maximize button on the board
  (respects `prefers-reduced-motion`).
- **Player vs Robot**: 4 levels — Beginner (depth 1 + controlled randomness), Casual (depth 2),
  Club (depth 3, iterative, 2500 ms budget, MVV-LVA ordering), Master (iterative deepening to depth 4, strict 1500 ms budget,
  bounded quiescence). Search runs in a **Web Worker** with monotonic `requestId`s; stale replies
  are ignored and the worker is terminated on New Game / Undo / Resign / unmount. The robot always
  pauses a human-like 0.9–2.1 s (by level, plus jitter) before moving — never an instant reply.
- **Chess clocks**: No clock, Bullet 1+0, Blitz 3+2 / 5+0, Rapid 10+0, Classical 15+10.
  Clocks run for the side to move (robot thinking time included), increment is added after each
  move, low time turns red, and flag fall loses — unless the opponent cannot possibly mate (draw).
  Timer pills sit on the player bars, so they stay visible in fullscreen; timing is timestamp-based
  so backgrounded phones/tabs don't lose time. Pause button (auto-pauses when the tab is hidden,
  screen wake-lock during live timed games), Undo refunds earned increment (no clock farming),
  and the game/settings/clocks persist across navigation and reload. Destructive actions
  (New Game, mode/colour/strength/clock changes mid-game) ask for confirmation first.
- **Trainer**: separate `trainerMoves.ts` generator for isolated-piece drills (no missing-king
  crashes, consecutive White moves) and full `chess.js` for castling, en passant, promotion,
  check-escapes and mates. Hints unlock after two mistakes; progress persists in `localStorage`.
- **Sound**: fully synthesised with the Web Audio API (wooden tap, capture thud, check bell,
  success double-tone) — zero audio files to 404. Mute toggle persists.
- **Themes**: Green & White, Black & White, Brown & White — live-switched, persisted.
- **Accessible & responsive**: semantic buttons with square labels (`"e4, white pawn"`), visible
  focus rings, `prefers-reduced-motion` support, fluid from 375 px phones to wide desktops.
- **No console errors**: `npm run build` type-checks with `tsc --noEmit` first.

## Local development

```bash
npm install
npm run dev
```

Other commands:

```bash
npm run typecheck   # tsc --noEmit (strict)
npm run build       # typecheck + production build into dist/
npm run preview     # serve the production build locally
```

## Deploy to GitHub Pages

1. Push this folder to a GitHub repository (the app is the project root — `package.json`, `index.html`, `src/`).
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**,
   or simply publish the built `dist/` output:
   - Quickest: run `npm run build`, then publish the `dist/` folder with any Pages-compatible
     method (e.g. the `gh-pages` branch), or use the *Static HTML* source pointing at `dist/` if your workflow uploads it.
3. `vite.config.ts` already sets `base: './'`, and routing is hash-based, so the built site works
   from any sub-path (e.g. `https://<user>.github.io/<repo>/`) and survives refreshes on every screen.

## Project layout

```
src/
  assets/pieces/     12 cburnett SVG pieces (wP…bK)
  styles/            tokens.css · themes.css · global.css
  components/        Board · Piece · GlassButton · ThemePicker · PromotionModal ·
                     MoveHistory · CapturedTray · ConfirmPopover · TopBar
  views/             HubView · GameView · TrainerView
  engine/            evaluate.ts · search.ts · ai.worker.ts · trainerMoves.ts
  data/lessons.ts    8-level deterministic curriculum
  utils/             sound.ts · storage.ts
```
# Techy Games

## Play Techy Chess
**[▶ Play Live in Browser](https://juttx357-dev.github.io/techy-games/)**
*(Works on PC, laptop, tablet, and phone — no download needed.)*
