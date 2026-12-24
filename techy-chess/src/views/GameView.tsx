import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Chess } from 'chess.js';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import {
  ArrowUpDown, Bot, ChevronDown, Crown, Flag, Loader2, Maximize2, Minimize2, Pause, Play, RotateCcw,
  Shuffle, Timer, Trophy, Undo2, Users,
} from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import Board from '../components/Board';
import type { LegalTarget } from '../components/Board';
import GlassButton from '../components/GlassButton';
import ThemePicker from '../components/ThemePicker';
import PromotionModal from '../components/PromotionModal';
import MoveHistory from '../components/MoveHistory';
import CapturedTray from '../components/CapturedTray';
import ConfirmPopover from '../components/ConfirmPopover';
import type { DrillPiece } from '../engine/trainerMoves';
import type { AiMove, Difficulty } from '../engine/search';
import { playCapture, playCheck, playGameEnd, playMove, playSoftError, playTap } from '../utils/sound';
import { loadGameSave, storeGameSave } from '../utils/storage';
import type { BoardThemeId, GameSave } from '../utils/storage';
import styles from './GameView.module.css';

type Mode = 'pvp' | 'robot';
type RobotColourChoice = Color | 'random';

const DIFFICULTIES: Array<{ id: Difficulty; label: string; detail: string }> = [
  { id: 'beginner', label: 'Beginner', detail: 'Depth 1 · playful randomness' },
  { id: 'casual', label: 'Casual', detail: 'Depth 2 · material & structure' },
  { id: 'club', label: 'Club', detail: 'Depth 3 · sharper tactics' },
  { id: 'master', label: 'Master', detail: 'Depth 4 · 1,500 ms think' },
];

const MATERIAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Minimum time the robot "thinks" before moving — instant replies feel inhuman. */
const AI_MIN_DELAY_MS: Record<Difficulty, number> = {
  beginner: 900,
  casual: 1300,
  club: 1700,
  master: 2100,
};

interface ClockPreset {
  id: string;
  label: string;
  detail: string;
  initialMs: number | null;
  incrementMs: number;
}

const CLOCK_PRESETS: ClockPreset[] = [
  { id: 'unlimited', label: 'No clock', detail: 'Casual, untimed play', initialMs: null, incrementMs: 0 },
  { id: 'bullet', label: 'Bullet · 1+0', detail: '1 minute, no increment', initialMs: 60_000, incrementMs: 0 },
  { id: 'blitz32', label: 'Blitz · 3+2', detail: '3 minutes + 2s per move', initialMs: 180_000, incrementMs: 2_000 },
  { id: 'blitz5', label: 'Blitz · 5+0', detail: '5 minutes, no increment', initialMs: 300_000, incrementMs: 0 },
  { id: 'rapid10', label: 'Rapid · 10+0', detail: '10 minutes, no increment', initialMs: 600_000, incrementMs: 0 },
  { id: 'classical', label: 'Classical · 15+10', detail: '15 minutes + 10s per move', initialMs: 900_000, incrementMs: 10_000 },
];

const DEFAULT_CLOCK_PRESET: ClockPreset =
  CLOCK_PRESETS.find((p) => p.id === 'rapid10') ?? (CLOCK_PRESETS[0] as ClockPreset);

function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) {
    const seconds = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${seconds}.${tenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Can this colour ever deliver mate with the material it has left? (For timeout draws.) */
function opponentCanMate(chess: Chess, color: Color): boolean {
  let minors = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== color || cell.type === 'k') continue;
      if (cell.type === 'p' || cell.type === 'r' || cell.type === 'q') return true;
      minors += 1;
    }
  }
  return minors >= 2;
}

interface GameOverInfo {
  title: string;
  reason: string;
}

function piecesFromChess(chess: Chess): Record<string, DrillPiece> {
  const out: Record<string, DrillPiece> = {};
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) out[cell.square] = { type: cell.type, color: cell.color };
    }
  }
  return out;
}

function kingSquare(chess: Chess, color: Color): string | null {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === color) return cell.square;
    }
  }
  return null;
}

function gameOverInfo(chess: Chess, resignedBy: Color | null, timedOut: Color | null = null): GameOverInfo | null {
  if (timedOut) {
    const winner: Color = timedOut === 'w' ? 'b' : 'w';
    if (!opponentCanMate(chess, winner)) {
      return { title: 'Draw', reason: 'Timeout · opponent cannot mate' };
    }
    return {
      title: timedOut === 'w' ? 'Black wins' : 'White wins',
      reason: 'Timeout',
    };
  }
  if (resignedBy) {
    return {
      title: resignedBy === 'w' ? 'Black wins' : 'White wins',
      reason: 'By resignation',
    };
  }
  if (chess.isCheckmate()) {
    return {
      title: chess.turn() === 'w' ? 'Black wins' : 'White wins',
      reason: 'Checkmate',
    };
  }
  if (chess.isStalemate()) return { title: 'Draw', reason: 'Stalemate' };
  if (chess.isThreefoldRepetition()) return { title: 'Draw', reason: 'Threefold repetition' };
  if (chess.isInsufficientMaterial()) return { title: 'Draw', reason: 'Insufficient material' };
  if (chess.isDrawByFiftyMoves()) return { title: 'Draw', reason: 'Fifty-move rule' };
  if (chess.isDraw()) return { title: 'Draw', reason: 'Drawn game' };
  return null;
}

/** Rebuild a game by replaying saved SAN moves; null if anything doesn't match. */
function buildRestoredChess(save: GameSave): Chess | null {
  try {
    const restored = new Chess();
    for (const san of save.sans) restored.move(san);
    return restored.fen() === save.fen ? restored : null;
  } catch {
    return null;
  }
}

interface GameViewProps {
  theme: BoardThemeId;
  onThemeChange: (theme: BoardThemeId) => void;
  onReturnHub: () => void;
}

export default function GameView({ theme, onThemeChange, onReturnHub }: GameViewProps) {
  const [savedGame] = useState<GameSave | null>(() => loadGameSave());
  const restoredChess = useMemo(() => (savedGame ? buildRestoredChess(savedGame) : null), [savedGame]);
  const chessRef = useRef<Chess>(restoredChess ?? new Chess());
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const playerColorRef = useRef<Color>(savedGame?.playerColor ?? 'w');
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFinishRef = useRef<(() => void) | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const tickSideRef = useRef<Color>(chessRef.current.turn());

  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [mode, setMode] = useState<Mode>(savedGame?.mode ?? 'pvp');
  const [robotChoice, setRobotChoice] = useState<RobotColourChoice>(savedGame?.robotChoice ?? 'w');
  const [playerColor, setPlayerColor] = useState<Color>(savedGame?.playerColor ?? 'w');
  const [difficulty, setDifficulty] = useState<Difficulty>(
    savedGame && DIFFICULTIES.some((d) => d.id === savedGame.difficulty) ? savedGame.difficulty : 'casual',
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<Color>(savedGame?.orientation ?? 'w');
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [resignedBy, setResignedBy] = useState<Color | null>(savedGame?.resignedBy ?? null);
  const [thinking, setThinking] = useState(false);
  const [showHistory, setShowHistory] = useState(true);
  const [confirmResign, setConfirmResign] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hideGameOver, setHideGameOver] = useState(false);
  const [shakeSquare, setShakeSquare] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [pendingReset, setPendingReset] = useState<{
    title: string;
    body: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);
  const [clockId, setClockId] = useState<string>(() =>
    savedGame && CLOCK_PRESETS.some((p) => p.id === savedGame.clockId)
      ? savedGame.clockId
      : DEFAULT_CLOCK_PRESET.id,
  );
  const [clocks, setClocks] = useState<{ w: number; b: number }>(() => {
    if (savedGame && savedGame.clocks.w > 0 && savedGame.clocks.b > 0) return savedGame.clocks;
    const preset = CLOCK_PRESETS.find((p) => p.id === savedGame?.clockId) ?? DEFAULT_CLOCK_PRESET;
    return { w: preset.initialMs ?? 0, b: preset.initialMs ?? 0 };
  });
  const [timedOut, setTimedOut] = useState<Color | null>(savedGame?.timedOut ?? null);
  const clocksRef = useRef(clocks);
  clocksRef.current = clocks;

  const clockPreset: ClockPreset =
    CLOCK_PRESETS.find((p) => p.id === clockId) ?? DEFAULT_CLOCK_PRESET;
  const clockPresetRef = useRef<ClockPreset>(clockPreset);
  clockPresetRef.current = clockPreset;

  // Always read from the live instance: re-loading from FEN would discard move
  // history (and with it captured pieces, last-move tint and repetition draws).
  // `fen` changes after every committed move, so it keys these memos.
  const chess = chessRef.current;
  const pieces = useMemo(() => piecesFromChess(chessRef.current), [fen]);
  const history: Move[] = useMemo(() => chessRef.current.history({ verbose: true }), [fen]);
  const over: GameOverInfo | null = useMemo(
    () => gameOverInfo(chessRef.current, resignedBy, timedOut),
    [fen, resignedBy, timedOut],
  );
  const turn = chess.turn();
  const lastMove = history.length > 0 ? history[history.length - 1] : undefined;
  const checkSquare = chess.isCheck() ? kingSquare(chess, turn) : null;
  const lastMoveProp = useMemo(
    () => (lastMove ? { from: lastMove.from, to: lastMove.to } : null),
    [fen], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const effectivelyFullscreen = isFullscreen || pseudoFullscreen;

  const capturedByWhite: DrillPiece[] = [];
  const capturedByBlack: DrillPiece[] = [];
  for (const move of history) {
    if (!move.captured) continue;
    const victim: DrillPiece = { type: move.captured, color: move.color === 'w' ? 'b' : 'w' };
    if (move.color === 'w') capturedByWhite.push(victim);
    else capturedByBlack.push(victim);
  }
  const whiteMaterialGain = capturedByWhite.reduce((s, p) => s + MATERIAL[p.type], 0);
  const blackMaterialGain = capturedByBlack.reduce((s, p) => s + MATERIAL[p.type], 0);
  const whiteDelta = whiteMaterialGain - blackMaterialGain;

  const legalTargets: LegalTarget[] = useMemo(() => {
    if (!selected || over) return [];
    return chessRef.current
      .moves({ square: selected as Square, verbose: true })
      .map((m) => ({ to: m.to, isCapture: Boolean(m.captured) }));
  }, [fen, selected, over]);

  const cancelAI = useCallback((): void => {
    requestIdRef.current += 1;
    pendingFinishRef.current = null;
    if (delayTimerRef.current !== null) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setThinking(false);
  }, []);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (delayTimerRef.current !== null) clearTimeout(delayTimerRef.current);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const markTickNow = (): void => {
    lastTickRef.current = Date.now();
    tickSideRef.current = chessRef.current.turn();
  };

  // Chess clock: timestamp-based (background throttling loses nothing) and
  // charged to the side recorded at the last tick, so a move made mid-interval
  // never lands its elapsed time on the wrong player. Paused (manually, via
  // tab-hide, or while the promotion chooser is open) clocks do not run.
  useEffect(() => {
    if (clockPreset.initialMs === null || over || paused || pendingPromotion) return undefined;
    markTickNow();
    const interval = setInterval(() => {
      const now = Date.now();
      const last = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const elapsed = now - last;
      if (elapsed <= 0) return;
      const side = tickSideRef.current;
      tickSideRef.current = chessRef.current.turn();
      setClocks((prev) => {
        const remaining = Math.max(0, prev[side] - elapsed);
        return remaining === prev[side] ? prev : { ...prev, [side]: remaining };
      });
    }, 200);
    return () => {
      clearInterval(interval);
      lastTickRef.current = null;
    };
  }, [clockPreset.initialMs, over, paused, pendingPromotion]);

  // Flag fall: a clock reaching zero ends the game (unless the opponent
  // cannot possibly mate, which gameOverInfo turns into a draw).
  useEffect(() => {
    if (clockPreset.initialMs === null || timedOut || over || paused) return;
    if (clocks.w <= 0 || clocks.b <= 0) {
      const side: Color = clocks.w <= 0 ? 'w' : 'b';
      cancelAI();
      setTimedOut(side);
    }
  }, [clocks, clockPreset.initialMs, timedOut, over, paused, cancelAI]);

  useEffect(() => {
    if (timedOut) playGameEnd();
  }, [timedOut]);

  // Auto-pause when the tab/app is hidden (phone call, app switch) so nobody
  // flags while away; resume is an explicit tap.
  useEffect(() => {
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden' && clockPreset.initialMs !== null && !over) {
        setPaused((prev) => {
          if (!prev) cancelAI();
          return true;
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clockPreset.initialMs, over, cancelAI]);

  // Keep the screen awake during a live timed game (Android/desktop Chrome).
  useEffect(() => {
    if (clockPreset.initialMs === null || over || paused) return undefined;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return undefined;
    let lock: { release: () => Promise<void> } | null = null;
    const request = (): void => {
      if (document.visibilityState !== 'visible') return;
      void nav.wakeLock?.request('screen').then((sentinel) => { lock = sentinel; }).catch(() => undefined);
    };
    request();
    const onVisibility = (): void => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release().catch(() => undefined);
    };
  }, [clockPreset.initialMs, over, paused]);

  // Persist the game on every committed change so navigation/reload restores it.
  // Clocks are saved as of the last move (not continuously) to avoid churn.
  useEffect(() => {
    storeGameSave({
      version: 1,
      sans: chessRef.current.history(),
      fen: chessRef.current.fen(),
      mode,
      robotChoice,
      playerColor,
      difficulty,
      clockId,
      clocks: clocksRef.current,
      orientation,
      resignedBy,
      timedOut,
    });
  }, [fen, mode, robotChoice, playerColor, difficulty, clockId, orientation, resignedBy, timedOut]);

  // Keep the maximize button truthful when the user exits fullscreen via Esc.
  useEffect(() => {
    const onFullscreenChange = (): void => {
      setIsFullscreen(document.fullscreenElement === boardWrapRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!pseudoFullscreen) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setPseudoFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pseudoFullscreen]);

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    const target = boardWrapRef.current;
    // iPhone Safari has no element fullscreen API — fall back to a
    // fixed-position "pseudo fullscreen" so Maximize still works there.
    if (target && typeof target.requestFullscreen === 'function') {
      void target.requestFullscreen().catch(() => setPseudoFullscreen(true));
      return;
    }
    setPseudoFullscreen(true);
  };

  const afterMoveSounds = useCallback((moved: Move, current: Chess): void => {
    if (gameOverInfo(current, null)) playGameEnd();
    else if (current.isCheck()) playCheck();
    else if (moved.captured) playCapture();
    else playMove();
  }, []);

  const applyAiMoveNow = (aiMove: AiMove | null): void => {
    setThinking(false);
    pendingFinishRef.current = null;
    if (!aiMove) return;
    const current = chessRef.current;
    try {
      const moved = current.move({
        from: aiMove.from as Square,
        to: aiMove.to as Square,
        promotion: aiMove.promotion as PieceSymbol | undefined,
      });
      setFen(current.fen());
      setSelected(null);
      setShakeSquare(null);
      markTickNow();
      const increment = clockPresetRef.current.incrementMs;
      if (increment > 0) {
        const mover = moved.color;
        setClocks((prev) => ({ ...prev, [mover]: prev[mover] + increment }));
      }
      afterMoveSounds(moved, current);
    } catch {
      /* stale position — ignore ghost move */
    }
  };

  /** Tap "Thinking…" to hurry: skip the remaining pause, or stop the search and play a quick move. */
  const hurryRobot = (): void => {
    if (!thinking) return;
    const pending = pendingFinishRef.current;
    if (pending) {
      if (delayTimerRef.current !== null) {
        clearTimeout(delayTimerRef.current);
        delayTimerRef.current = null;
      }
      pendingFinishRef.current = null;
      pending();
      return;
    }
    cancelAI();
    const token = requestIdRef.current + 1;
    requestIdRef.current = token;
    setThinking(true);
    const fenNow = chessRef.current.fen();
    void import('../engine/search')
      .then((mod) => {
        const quick = mod.findBestMove(fenNow, 'beginner');
        delayTimerRef.current = setTimeout(() => {
          if (requestIdRef.current === token) applyAiMoveNow(quick);
        }, 300);
      })
      .catch(() => {
        if (requestIdRef.current === token) setThinking(false);
      });
  };

  const triggerRobot = useCallback(
    (level: Difficulty, fenToSearch: string): void => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setThinking(true);
      const startedAt = Date.now();
      const minDelay = AI_MIN_DELAY_MS[level] + Math.floor(Math.random() * 400);
      const finishWithMove = (aiMove: AiMove | null): void => {
        if (requestIdRef.current !== requestId) return;
        applyAiMoveNow(aiMove);
      };
      const applyResult = (aiMove: AiMove | null): void => {
        if (requestIdRef.current !== requestId) return;
        // Human-like pause: never move instantly, even if search was fast.
        const waitMs = Math.max(0, startedAt + minDelay - Date.now());
        if (waitMs <= 0) {
          finishWithMove(aiMove);
          return;
        }
        pendingFinishRef.current = () => finishWithMove(aiMove);
        delayTimerRef.current = setTimeout(() => {
          if (requestIdRef.current !== requestId) return;
          finishWithMove(aiMove);
        }, waitMs);
      };
      try {
        if (!workerRef.current) {
          workerRef.current = new Worker(new URL('../engine/ai.worker.ts', import.meta.url), {
            type: 'module',
          });
        }
        const worker = workerRef.current;
        worker.onmessage = (event: MessageEvent<{ requestId: number; move: AiMove | null }>): void => {
          if (event.data.requestId !== requestId) return; // ignore stale responses
          applyResult(event.data.move);
        };
        worker.postMessage({ requestId, fen: fenToSearch, level });
      } catch {
        // Fallback only if Worker construction itself fails (very old engines).
        void import('../engine/search')
          .then((mod) => applyResult(mod.findBestMove(fenToSearch, level)))
          .catch(() => {
            if (requestIdRef.current === requestId) setThinking(false);
          });
      }
    },
    [afterMoveSounds],
  );

  const startNewGame = useCallback(
    (
      nextMode: Mode,
      nextChoice: RobotColourChoice,
      nextDifficulty: Difficulty,
      nextClock?: ClockPreset,
    ): void => {
      cancelAI();
      const preset = nextClock ?? clockPresetRef.current;
      const fresh = new Chess();
      chessRef.current = fresh;
      const resolved: Color =
        nextMode === 'robot'
          ? nextChoice === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : nextChoice
          : 'w';
      playerColorRef.current = resolved;
      setPlayerColor(resolved);
      setFen(fresh.fen());
      setSelected(null);
      setPendingPromotion(null);
      setResignedBy(null);
      setTimedOut(null);
      setPaused(false);
      setHideGameOver(false);
      setShakeSquare(null);
      markTickNow();
      setConfirmResign(false);
      setClocks({ w: preset.initialMs ?? 0, b: preset.initialMs ?? 0 });
      setOrientation(nextMode === 'robot' ? resolved : 'w');
      playTap();
      if (nextMode === 'robot' && resolved === 'b') {
        triggerRobot(nextDifficulty, fresh.fen());
      }
    },
    [cancelAI, triggerRobot],
  );

  // If a saved robot game was restored mid-turn, let the robot move.
  const restoredRobotStartedRef = useRef(false);
  useEffect(() => {
    if (restoredRobotStartedRef.current) return;
    restoredRobotStartedRef.current = true;
    if (
      savedGame?.mode === 'robot' &&
      chessRef.current.turn() !== playerColorRef.current &&
      !gameOverInfo(chessRef.current, savedGame.resignedBy, savedGame.timedOut)
    ) {
      triggerRobot(savedGame.difficulty, chessRef.current.fen());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (over) setHideGameOver(false);
  }, [over]);

  const executeMove = useCallback(
    (from: string, to: string, promotion?: PieceSymbol): boolean => {
      const current = chessRef.current;
      let moved: Move;
      try {
        moved = current.move({
          from: from as Square,
          to: to as Square,
          promotion,
        });
      } catch {
        setSelected(null);
        return false; // invalid attempt: state, turn and orientation untouched
      }
      setPendingPromotion(null);
      setSelected(null);
      setShakeSquare(null);
      setFen(current.fen());
      markTickNow();
      const increment = clockPresetRef.current.incrementMs;
      if (increment > 0) {
        const mover = moved.color;
        setClocks((prev) => ({ ...prev, [mover]: prev[mover] + increment }));
      }
      afterMoveSounds(moved, current);
      const finished = gameOverInfo(current, null) !== null;
      // The board never switches sides on its own — orientation only changes
      // when the player presses Flip (or at New Game setup).
      if (mode === 'robot' && !finished && current.turn() !== playerColorRef.current) {
        triggerRobot(difficulty, current.fen());
      }
      return true;
    },
    [afterMoveSounds, difficulty, mode, triggerRobot],
  );

  const attemptMove = useCallback(
    (from: string, to: string): void => {
      if (pendingPromotion || thinking || paused) return;
      const current = chessRef.current;
      const candidates = current
        .moves({ verbose: true })
        .filter((m) => m.from === from && m.to === to);
      if (candidates.length === 0) {
        // Snap back with visible/audible feedback — state itself untouched.
        setShakeSquare(to);
        setShakeNonce((n) => n + 1);
        playSoftError();
        setSelected(null);
        return;
      }
      const needsPromotion = candidates.some((m) => m.isPromotion());
      if (needsPromotion) {
        setPendingPromotion({ from, to });
        return;
      }
      executeMove(from, to);
    },
    [executeMove, pendingPromotion, thinking, paused],
  );

  const canSelect = useCallback(
    (square: string): boolean => {
      if (over || thinking || pendingPromotion || paused) return false;
      const piece = chessRef.current.get(square as Square);
      if (!piece) return false;
      if (mode === 'pvp') return piece.color === chessRef.current.turn();
      return piece.color === playerColorRef.current && chessRef.current.turn() === playerColorRef.current;
    },
    [mode, over, pendingPromotion, thinking, paused],
  );

  const handleSelectSquare = useCallback((square: string): void => {
    setSelected(square);
    playTap();
  }, []);

  const handleSquareTap = useCallback(
    (square: string): void => {
    if (pendingPromotion || thinking || over || paused) return;
    if (selected && square !== selected) {
      const isLegal = chessRef.current
        .moves({ square: selected as Square, verbose: true })
        .some((m) => m.to === square);
      if (isLegal) {
        attemptMove(selected, square);
        return;
      }
    }
    if (square === selected) {
      setSelected(null);
      return;
    }
    if (canSelect(square)) {
      setSelected(square);
      playTap();
    } else {
      setSelected(null);
    }
    },
    [attemptMove, canSelect, over, paused, pendingPromotion, selected, thinking],
  );

  const handleUndo = (): void => {
    const wasThinking = thinking;
    cancelAI();
    const current = chessRef.current;
    const first = current.undo();
    if (!first) return;
    // Undo also refunds the increment that move earned — no clock farming.
    const increment = clockPresetRef.current.incrementMs;
    const refund = (undone: Move): void => {
      if (increment > 0) {
        setClocks((prev) => ({ ...prev, [undone.color]: Math.max(0, prev[undone.color] - increment) }));
      }
    };
    refund(first);
    if (mode === 'robot' && !wasThinking && current.turn() !== playerColorRef.current) {
      const second = current.undo();
      if (second) refund(second);
    }
    setPaused(false);
    setResignedBy(null);
    if (timedOut) {
      // Undoing a flag fall grants a 10-second grace so play can continue.
      const flagged = timedOut;
      setTimedOut(null);
      setClocks((prev) => ({ ...prev, [flagged]: Math.max(prev[flagged], 10_000) }));
    }
    setSelected(null);
    setPendingPromotion(null);
    setConfirmResign(false);
    markTickNow();
    setFen(current.fen());
    if (mode === 'robot') {
      setOrientation(playerColorRef.current);
    }
    playTap();
  };

  const handlePauseToggle = (): void => {
    if (over) return;
    if (paused) {
      setPaused(false);
      playTap();
      if (
        mode === 'robot' &&
        chessRef.current.turn() !== playerColorRef.current &&
        !gameOverInfo(chessRef.current, null)
      ) {
        triggerRobot(difficulty, chessRef.current.fen());
      }
    } else {
      cancelAI();
      setPaused(true);
      setPendingPromotion(null);
      playTap();
    }
  };

  const handleResign = (): void => {
    const side: Color = mode === 'robot' ? playerColorRef.current : chessRef.current.turn();
    cancelAI();
    setPaused(false);
    setResignedBy(side);
    setConfirmResign(false);
    setSelected(null);
    playGameEnd();
  };

  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bottomColor: Color = orientation;

  const playerLabel = (color: Color): string => {
    if (mode === 'robot') {
      if (color === playerColor) return `You · ${color === 'w' ? 'White' : 'Black'}`;
      const level = DIFFICULTIES.find((d) => d.id === difficulty);
      return `Robot · ${level?.label ?? 'Casual'}`;
    }
    return color === 'w' ? 'White' : 'Black';
  };

  const trayFor = (color: Color): { pieces: DrillPiece[]; delta: number } => ({
    pieces: color === 'w' ? capturedByWhite : capturedByBlack,
    delta: color === 'w' ? whiteDelta : -whiteDelta,
  });

  const statusText = over
    ? `${over.title} — ${over.reason}`
    : paused
      ? 'Paused — tap Resume when you are ready'
      : thinking
        ? 'Robot is thinking…'
        : chess.isCheck()
          ? `${turn === 'w' ? 'White' : 'Black'} is in check`
          : `${turn === 'w' ? 'White' : 'Black'} to move`;

  /** Settings changes and New Game discard the live game — confirm first. */
  const guardReset = (title: string, body: string, confirmLabel: string, action: () => void): void => {
    if (history.length > 0 && !over) {
      setPendingReset({ title, body, confirmLabel, action });
    } else {
      action();
    }
  };

  const chooseMode = (next: Mode): void => {
    if (next === mode) return;
    guardReset('Switch game mode?', 'Your current game will be lost and a new one started.', 'Switch mode', () => {
      setMode(next);
      startNewGame(next, robotChoice, difficulty);
    });
  };

  const chooseRobotColour = (choice: RobotColourChoice): void => {
    if (choice === robotChoice && history.length > 0) return;
    guardReset('Change your colour?', 'Your current game will be lost and a new one started.', 'Start new game', () => {
      setRobotChoice(choice);
      startNewGame(mode, choice, difficulty);
    });
  };

  const chooseDifficulty = (level: Difficulty): void => {
    if (level === difficulty) return;
    guardReset('Change robot strength?', 'Your current game will be lost and a new one started.', 'Start new game', () => {
      setDifficulty(level);
      startNewGame(mode, robotChoice, level);
    });
  };

  const chooseClock = (preset: ClockPreset): void => {
    if (preset.id === clockId) return;
    guardReset('Change the clock?', 'Your current game will be lost and a new timed game started.', 'Start new game', () => {
      setClockId(preset.id);
      startNewGame(mode, robotChoice, difficulty, preset);
    });
  };

  const playerBar = (color: Color): ReactNode => {
    const tray = trayFor(color);
    const toMove = !over && turn === color;
    return (
      <div className={styles.playerBar}>
        <span className={`${styles.turnDot} ${toMove ? styles.turnDotActive : ''}`} aria-hidden="true" />
        <span className={styles.playerName}>{playerLabel(color)}</span>
        <span className={styles.traySlot}>
          <CapturedTray captured={tray.pieces} materialDelta={tray.delta} label={`Pieces captured by ${playerLabel(color)}`} />
        </span>
        {toMove ? <span className={styles.toMove}>to move</span> : null}
        {clockPreset.initialMs !== null ? (
          <span
            className={`${styles.clockPill} ${toMove ? styles.clockActive : ''} ${clocks[color] < 20_000 ? styles.clockDanger : ''}`}
            aria-label={`${playerLabel(color)} clock, ${formatClock(clocks[color])} remaining`}
          >
            <Timer strokeWidth={1.75} size={14} aria-hidden="true" />
            <span className="nums">{formatClock(clocks[color])}</span>
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <section className={styles.boardColumn} aria-label="Game board">
          <div
            className={`${styles.boardWrap} ${pseudoFullscreen ? styles.pseudoFullscreen : ''}`}
            key={orientation}
            ref={boardWrapRef}
          >
            {effectivelyFullscreen ? (
              <button
                type="button"
                className={styles.fullscreenBtn}
                aria-label="Exit fullscreen"
                aria-pressed={true}
                title="Exit fullscreen"
                onClick={toggleFullscreen}
              >
                <Minimize2 strokeWidth={1.75} size={18} aria-hidden="true" />
              </button>
            ) : null}
            {playerBar(topColor)}
            <div className={styles.boardSizeWrap}>
            <Board
              pieces={pieces}
              orientation={orientation}
              theme={theme}
              selected={selected}
              legalTargets={legalTargets}
              lastMove={lastMoveProp}
              checkSquare={checkSquare}
              shakeSquare={shakeSquare}
              shakeNonce={shakeNonce}
              interactive={!over && !pendingPromotion && !paused}
              canSelectSquare={canSelect}
              onSelectSquare={handleSelectSquare}
              onSquareTap={handleSquareTap}
              onDropMove={attemptMove}
              ariaLabel="Chess board — tap a piece to see its legal moves, then tap a dotted square"
            />
            {thinking ? (
              <button type="button" className={styles.thinkingPill} onClick={hurryRobot} aria-label="Robot is thinking. Tap to hurry it up.">
                <Loader2 strokeWidth={1.75} size={15} className={styles.spinner} aria-hidden="true" />
                Thinking… · tap to hurry
              </button>
            ) : null}
            {paused && !over ? (
              <button type="button" className={styles.thinkingPill} onClick={handlePauseToggle} aria-label="Game paused. Tap to resume.">
                <Play strokeWidth={1.75} size={15} aria-hidden="true" />
                Paused · tap to resume
              </button>
            ) : null}
            {over && hideGameOver ? (
              <button type="button" className={styles.showResultPill} onClick={() => setHideGameOver(false)}>
                Show result
              </button>
            ) : null}
            {over && !hideGameOver ? (
              <div className={styles.gameOverOverlay} role="status" aria-label={`Game over. ${over.title}, ${over.reason}`}>
                <span className={styles.gameOverIcon} aria-hidden="true">
                  <Trophy strokeWidth={1.75} size={26} />
                </span>
                <p className={styles.gameOverTitle}>{over.title}</p>
                <p className={styles.gameOverReason}>{over.reason}</p>
                <div className={styles.gameOverActions}>
                  <GlassButton
                    variant="primary"
                    icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />}
                    onClick={() => startNewGame(mode, robotChoice, difficulty)}
                  >
                    Rematch
                  </GlassButton>
                  <GlassButton onClick={onReturnHub}>Return to Hub</GlassButton>
                  <GlassButton onClick={() => setHideGameOver(true)}>View board</GlassButton>
                </div>
              </div>
            ) : null}
            </div>
            {playerBar(bottomColor)}
          </div>
          <p className={styles.status} aria-live="polite">
            {statusText}
          </p>
        </section>

        <aside className={styles.panel} aria-label="Game controls">
          <div className={styles.segmented} role="group" aria-label="Game mode">
            <button
              type="button"
              className={`${styles.segment} ${mode === 'pvp' ? styles.segmentActive : ''}`}
              aria-pressed={mode === 'pvp'}
              onClick={() => chooseMode('pvp')}
            >
              <Users strokeWidth={1.75} size={16} aria-hidden="true" /> Pass &amp; play
            </button>
            <button
              type="button"
              className={`${styles.segment} ${mode === 'robot' ? styles.segmentActive : ''}`}
              aria-pressed={mode === 'robot'}
              onClick={() => chooseMode('robot')}
            >
              <Bot strokeWidth={1.75} size={16} aria-hidden="true" /> Vs Robot
            </button>
          </div>

          {mode === 'robot' ? (
            <>
              <p className={styles.panelLabel} id="robot-colour-label">You play</p>
              <div className={styles.segmented} role="group" aria-labelledby="robot-colour-label">
                {([
                  { id: 'w' as const, label: 'White' },
                  { id: 'b' as const, label: 'Black' },
                  { id: 'random' as const, label: 'Random' },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`${styles.segment} ${robotChoice === opt.id ? styles.segmentActive : ''}`}
                    aria-pressed={robotChoice === opt.id}
                    onClick={() => chooseRobotColour(opt.id)}
                  >
                    {opt.id === 'random' ? <Shuffle strokeWidth={1.75} size={15} aria-hidden="true" /> : null}
                    {opt.label}
                  </button>
                ))}
              </div>

              <p className={styles.panelLabel} id="robot-level-label">Robot strength</p>
              <div className={styles.levelList} role="group" aria-labelledby="robot-level-label">
                {DIFFICULTIES.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    className={`${styles.levelBtn} ${difficulty === level.id ? styles.levelActive : ''}`}
                    aria-pressed={difficulty === level.id}
                    onClick={() => chooseDifficulty(level.id)}
                  >
                    <span className={styles.levelName}>
                      {level.id === 'master' ? <Crown strokeWidth={1.75} size={15} aria-hidden="true" /> : null}
                      {level.label}
                    </span>
                    <span className={styles.levelDetail}>{level.detail}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className={styles.toggleRow}>
              <span>
                <span className={styles.toggleTitle}>Pass &amp; play</span>
                <span className={styles.toggleHint}>The board stays put — press Flip whenever you want to change sides.</span>
              </span>
            </div>
          )}

          <p className={styles.panelLabel} id="clock-label">Clock</p>
          <div className={styles.levelList} role="group" aria-labelledby="clock-label">
            {CLOCK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`${styles.levelBtn} ${clockId === preset.id ? styles.levelActive : ''}`}
                aria-pressed={clockId === preset.id}
                onClick={() => chooseClock(preset)}
              >
                <span className={styles.levelName}>
                  <Timer strokeWidth={1.75} size={15} aria-hidden="true" />
                  {preset.label}
                </span>
                <span className={styles.levelDetail}>{preset.detail}</span>
              </button>
            ))}
          </div>
          <p className={styles.clockNote}>
            Changing the clock starts a new game. Running out of time loses — unless your opponent cannot mate.
          </p>

          <div className={styles.actions}>
            <GlassButton
              icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={() =>
                guardReset('Start a new game?', 'Your current game will be lost.', 'New Game', () =>
                  startNewGame(mode, robotChoice, difficulty),
                )
              }
            >
              New Game
            </GlassButton>
            <GlassButton
              icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={handleUndo}
              disabled={history.length === 0}
            >
              Undo
            </GlassButton>
            {clockPreset.initialMs !== null ? (
              <GlassButton
                icon={
                  paused ? (
                    <Play strokeWidth={1.75} size={16} aria-hidden="true" />
                  ) : (
                    <Pause strokeWidth={1.75} size={16} aria-hidden="true" />
                  )
                }
                onClick={handlePauseToggle}
                disabled={over !== null}
                aria-pressed={paused}
              >
                {paused ? 'Resume' : 'Pause'}
              </GlassButton>
            ) : null}
            <GlassButton
              icon={<ArrowUpDown strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={() => {
                setOrientation((o) => (o === 'w' ? 'b' : 'w'));
                playTap();
              }}
            >
              Flip
            </GlassButton>
            <GlassButton
              icon={<Maximize2 strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={toggleFullscreen}
              aria-label="Maximize board fullscreen"
              aria-pressed={effectivelyFullscreen}
            >
              Fullscreen
            </GlassButton>
            <ConfirmPopover
              open={confirmResign}
              title="Resign this game?"
              body="The game ends immediately and your opponent is declared the winner. This cannot be taken back."
              confirmLabel="Resign"
              onConfirm={handleResign}
              onCancel={() => setConfirmResign(false)}
            >
              <GlassButton
                variant="danger"
                icon={<Flag strokeWidth={1.75} size={16} aria-hidden="true" />}
                disabled={over !== null}
                onClick={() => setConfirmResign((v) => !v)}
              >
                Resign
              </GlassButton>
            </ConfirmPopover>
          </div>

          <div className={styles.themeRow}>
            <span className={styles.panelLabelInline} id="game-theme-label">Board</span>
            <ThemePicker value={theme} onChange={onThemeChange} />
          </div>

          <div className={styles.historyCard}>
            <button
              type="button"
              className={styles.historyToggle}
              aria-expanded={showHistory}
              onClick={() => setShowHistory((v) => !v)}
            >
              <span>Moves{history.length > 0 ? ` · ${history.length}` : ''}</span>
              <ChevronDown
                strokeWidth={1.75}
                size={17}
                aria-hidden="true"
                className={`${styles.chevron} ${showHistory ? styles.chevronOpen : ''}`}
              />
            </button>
            {showHistory ? <MoveHistory sans={history.map((m) => m.san)} /> : null}
          </div>
        </aside>
      </div>

      {pendingReset ? (
        <ConfirmDialog
          title={pendingReset.title}
          body={pendingReset.body}
          confirmLabel={pendingReset.confirmLabel}
          onConfirm={() => {
            const action = pendingReset.action;
            setPendingReset(null);
            action();
          }}
          onCancel={() => setPendingReset(null)}
        />
      ) : null}

      {pendingPromotion ? (
        <PromotionModal
          color={mode === 'pvp' ? chessRef.current.turn() : playerColor}
          onChoose={(piece) => executeMove(pendingPromotion.from, pendingPromotion.to, piece)}
          onCancel={() => {
            setPendingPromotion(null);
            setSelected(null);
          }}
        />
      ) : null}
    </main>
  );
}
