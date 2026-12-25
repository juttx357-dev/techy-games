import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, Eye, Flame, Maximize2, Minimize2, Play, RotateCcw, Trophy, Undo2 } from 'lucide-react';
import Board from '../components/Board';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import ThemePicker from '../components/ThemePicker';
import ConfirmPopover from '../components/ConfirmPopover';
import {
  canMove, clearTileFlags, cloneTiles, highestTile, initialTiles, slideBoard, spawnTile,
} from '../engine/game2048';
import { Mulberry32, todayUtcDate } from '../engine/prng';
import type { BoardSize, Direction, ThemeId, Tile, UndoSnapshot } from '../engine/types';
import {
  loadClassic, loadDaily, loadDailyOfficial, prefersReducedMotion, setBestForSize,
  getBestBySize, storeClassic, storeDaily, storeDailyOfficial,
} from '../utils/storage';
import type { BestBySize, DailyOfficial } from '../utils/storage';
import { playBump, playGameEnd, playMerge, playNewBest, playSlide, playSuccess, playTap } from '../utils/sound';
import styles from './GameView.module.css';

type Mode = 'classic' | 'daily';

const SIZES: BoardSize[] = [3, 4, 5];
const SLIDE_MS = 140;

function DailyCountdown(): JSX.Element {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const d = new Date(now);
  const nextUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  const diff = Math.max(0, nextUtc - now);
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return (
    <span className="nums" aria-label={`Next daily challenge in ${pad(hours)} hours, ${pad(minutes)} minutes`}>
      {pad(hours)}:{pad(minutes)}:{pad(seconds)}
    </span>
  );
}

interface GameViewProps {
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  onReturnHub: () => void;
}

export default function GameView({ theme, onThemeChange, onReturnHub }: GameViewProps) {
  // Seed the first paint from the saved classic 4×4 game (no random-board flash).
  const [initialClassicSave] = useState(() => loadClassic(4));
  const logicalRef = useRef<Tile[]>(
    initialClassicSave ? clearTileFlags(initialClassicSave.tiles) : initialTiles(4, Math.random),
  );
  const prngRef = useRef<Mulberry32>(new Mulberry32(1));
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mergeSoundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingMergeRef = useRef(0);
  const scoreRef = useRef(initialClassicSave?.score ?? 0);
  const movesRef = useRef(initialClassicSave?.moves ?? 0);
  const modeRef = useRef<Mode>('classic');
  const sizeRef = useRef<BoardSize>(4);
  const practiceRef = useRef(false);
  const lockedRef = useRef(false);
  const overRef = useRef(false);
  const reachedRef = useRef(initialClassicSave?.reached2048 ?? false);
  const beatenBestRef = useRef(false);
  const confirmOpenRef = useRef(false);
  const undoStackRef = useRef<UndoSnapshot[]>(initialClassicSave?.undoStack.slice(-10) ?? []);
  const bestBySizeRef = useRef<BestBySize>(getBestBySize());
  const boardColumnRef = useRef<HTMLElement | null>(null);

  const [mode, setMode] = useState<Mode>('classic');
  const [size, setSize] = useState<BoardSize>(4);
  const [renderTiles, setRenderTiles] = useState<Tile[]>(logicalRef.current);
  const [score, setScore] = useState(initialClassicSave?.score ?? 0);
  const [moves, setMoves] = useState(initialClassicSave?.moves ?? 0);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>(initialClassicSave?.undoStack.slice(-10) ?? []);
  const [reached2048, setReached2048] = useState(initialClassicSave?.reached2048 ?? false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [hideGameOver, setHideGameOver] = useState(false);
  const [bestBySize, setBestBySizeState] = useState<BestBySize>(bestBySizeRef.current);
  const [lastGain, setLastGain] = useState<{ value: number; nonce: number }>({ value: 0, nonce: 0 });
  const [shakeNonce, setShakeNonce] = useState(0);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [practice, setPractice] = useState(false);
  const [dailyLocked, setDailyLocked] = useState(false);
  const [dailyDate, setDailyDate] = useState<string>(todayUtcDate());
  const [dailyOfficial, setDailyOfficial] = useState<DailyOfficial | null>(() => loadDailyOfficial());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);

  modeRef.current = mode;
  sizeRef.current = size;
  practiceRef.current = practice;
  lockedRef.current = dailyLocked;
  overRef.current = gameOver;
  reachedRef.current = reached2048;
  confirmOpenRef.current = confirmNewOpen;
  undoStackRef.current = undoStack;

  const boardSize: BoardSize = mode === 'daily' ? 4 : size;
  const effectivelyFullscreen = isFullscreen || pseudoFullscreen;

  const cancelTimers = useCallback((): void => {
    if (cleanupTimerRef.current !== null) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    if (mergeSoundTimerRef.current !== null) {
      clearTimeout(mergeSoundTimerRef.current);
      mergeSoundTimerRef.current = null;
    }
    pendingMergeRef.current = 0;
  }, []);

  const flushPending = useCallback((): void => {
    if (cleanupTimerRef.current === null) return;
    clearTimeout(cleanupTimerRef.current);
    cleanupTimerRef.current = null;
    if (mergeSoundTimerRef.current !== null) {
      clearTimeout(mergeSoundTimerRef.current);
      mergeSoundTimerRef.current = null;
    }
    if (pendingMergeRef.current > 0) {
      playMerge(pendingMergeRef.current);
      pendingMergeRef.current = 0;
    }
    setRenderTiles(logicalRef.current);
  }, []);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current !== null) clearTimeout(cleanupTimerRef.current);
      if (mergeSoundTimerRef.current !== null) clearTimeout(mergeSoundTimerRef.current);
    };
  }, []);

  const lockDailyOfficial = useCallback((): void => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setDailyLocked(true);
    const today = todayUtcDate();
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const prev = loadDailyOfficial();
    const streak =
      prev && prev.date === today ? prev.streak : prev && prev.date === yesterday ? prev.streak + 1 : 1;
    const record: DailyOfficial = {
      date: today,
      score: scoreRef.current,
      highest: highestTile(logicalRef.current),
      moves: movesRef.current,
      streak,
      tiles: cloneTiles(logicalRef.current),
      prngState: prngRef.current.getState(),
    };
    storeDailyOfficial(record);
    setDailyOfficial(record);
  }, []);

  const finishGameOver = useCallback((): void => {
    overRef.current = true;
    setGameOver(true);
    setHideGameOver(false);
    playGameEnd();
    if (modeRef.current === 'daily' && !practiceRef.current) lockDailyOfficial();
  }, [lockDailyOfficial]);

  const applyLoadedGame = useCallback(
    (tiles: Tile[], nextScore: number, nextMoves: number, reached: boolean): void => {
      logicalRef.current = clearTileFlags(tiles);
      scoreRef.current = nextScore;
      movesRef.current = nextMoves;
      reachedRef.current = reached;
      setScore(nextScore);
      setMoves(nextMoves);
      setReached2048(reached);
      setShowCelebration(false);
      setLastGain({ value: 0, nonce: 0 });
      const overNow = !canMove(logicalRef.current, modeRef.current === 'daily' ? 4 : sizeRef.current);
      overRef.current = overNow;
      setGameOver(overNow);
      setHideGameOver(false);
      setRenderTiles(logicalRef.current);
      const bestNow = bestBySizeRef.current[modeRef.current === 'daily' ? 4 : sizeRef.current];
      beatenBestRef.current = nextScore >= bestNow && bestNow > 0;
    },
    [],
  );

  const loadClassicGame = useCallback(
    (s: BoardSize): void => {
      cancelTimers();
      setUndoStack([]);
      undoStackRef.current = [];
      const save = loadClassic(s);
      if (save) {
        undoStackRef.current = save.undoStack.slice(-10);
        setUndoStack(undoStackRef.current);
        applyLoadedGame(save.tiles, save.score, save.moves, save.reached2048);
      } else {
        logicalRef.current = initialTiles(s, Math.random);
        scoreRef.current = 0;
        movesRef.current = 0;
        reachedRef.current = false;
        beatenBestRef.current = false;
        setScore(0);
        setMoves(0);
        setReached2048(false);
        setShowCelebration(false);
        overRef.current = false;
        setGameOver(false);
        setLastGain({ value: 0, nonce: 0 });
        setRenderTiles(logicalRef.current);
      }
    },
    [applyLoadedGame, cancelTimers],
  );

  const loadDailyGame = useCallback((): void => {
    cancelTimers();
    setUndoStack([]);
    undoStackRef.current = [];
    practiceRef.current = false;
    setPractice(false);
    const date = todayUtcDate();
    setDailyDate(date);
    const save = loadDaily(date);
    const official = loadDailyOfficial();
    if (save) {
      prngRef.current = Mulberry32.fromState(save.prngState);
      lockedRef.current = save.officialLocked;
      setDailyLocked(save.officialLocked);
      applyLoadedGame(save.tiles, save.score, save.moves, save.reached2048);
    } else if (official && official.date === date && official.tiles) {
      // Daily save was deleted but the locked official record remains — restore the lock.
      prngRef.current = Mulberry32.fromState(official.prngState ?? 0);
      lockedRef.current = true;
      setDailyLocked(true);
      setDailyOfficial(official);
      applyLoadedGame(official.tiles, official.score, official.moves, false);
    } else {
      prngRef.current = Mulberry32.fromSeedString(date);
      lockedRef.current = false;
      setDailyLocked(false);
      logicalRef.current = initialTiles(4, () => prngRef.current.next());
      scoreRef.current = 0;
      movesRef.current = 0;
      reachedRef.current = false;
      beatenBestRef.current = false;
      setScore(0);
      setMoves(0);
      setReached2048(false);
      setShowCelebration(false);
      overRef.current = false;
      setGameOver(false);
      setLastGain({ value: 0, nonce: 0 });
      setRenderTiles(logicalRef.current);
    }
  }, [applyLoadedGame, cancelTimers]);

  const startFreshClassic = useCallback(
    (s: BoardSize): void => {
      cancelTimers();
      logicalRef.current = initialTiles(s, Math.random);
      scoreRef.current = 0;
      movesRef.current = 0;
      reachedRef.current = false;
      beatenBestRef.current = false;
      undoStackRef.current = [];
      overRef.current = false;
      setUndoStack([]);
      setScore(0);
      setMoves(0);
      setReached2048(false);
      setShowCelebration(false);
      setGameOver(false);
      setHideGameOver(false);
      setLastGain({ value: 0, nonce: 0 });
      setRenderTiles(logicalRef.current);
      playTap();
    },
    [cancelTimers],
  );

  const startFreshDailyPractice = useCallback((): void => {
    cancelTimers();
    const date = todayUtcDate();
    setDailyDate(date);
    // Practice uses its own seed so it never replays the official board's spawns.
    prngRef.current = Mulberry32.fromSeedString(`${date}:practice`);
    practiceRef.current = true;
    setPractice(true);
    logicalRef.current = initialTiles(4, () => prngRef.current.next());
    scoreRef.current = 0;
    movesRef.current = 0;
    reachedRef.current = false;
    beatenBestRef.current = false;
    overRef.current = false;
    setScore(0);
    setMoves(0);
    setReached2048(false);
    setShowCelebration(false);
    setGameOver(false);
    setHideGameOver(false);
    setLastGain({ value: 0, nonce: 0 });
    setRenderTiles(logicalRef.current);
    playTap();
  }, [cancelTimers]);

  useEffect(() => {
    if (mode === 'classic') loadClassicGame(size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, size]);

  useEffect(() => {
    if (mode === 'daily') loadDailyGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  /* ------------------------------ persistence ------------------------------ */
  useEffect(() => {
    if (mode !== 'classic') return;
    storeClassic(size, {
      tiles: cloneTiles(logicalRef.current),
      score,
      moves,
      undoStack,
      reached2048,
    });
  }, [mode, size, score, moves, undoStack, reached2048]);

  useEffect(() => {
    if (mode !== 'daily' || practice) return;
    storeDaily({
      date: dailyDate,
      tiles: cloneTiles(logicalRef.current),
      score,
      moves,
      prngState: prngRef.current.getState(),
      officialLocked: dailyLocked,
      officialScore: dailyLocked ? score : 0,
      reached2048,
    });
  }, [mode, practice, dailyDate, score, moves, dailyLocked, reached2048]);

  /* --------------------------------- moves --------------------------------- */
  const attemptDirection = useCallback(
    (direction: Direction): void => {
      if (overRef.current || confirmOpenRef.current) return;
      flushPending();
      const sizeNow: BoardSize = modeRef.current === 'daily' ? 4 : sizeRef.current;
      // A fast follow-up input may have just flushed the cleanup timer that
      // would have declared game over — check again here so it can never be skipped.
      if (!canMove(logicalRef.current, sizeNow)) {
        finishGameOver();
        return;
      }
      const prevLogical = logicalRef.current;
      const result = slideBoard(prevLogical, sizeNow, direction);
      if (!result.moved) {
        playBump();
        setShakeNonce((n) => n + 1);
        return;
      }
      const nextRandom =
        modeRef.current === 'daily' ? (): number => prngRef.current.next() : Math.random;
      const spawned = spawnTile(result.logicalTiles, sizeNow, nextRandom);
      const newLogical: Tile[] = spawned ? [...result.logicalTiles, spawned] : result.logicalTiles;
      logicalRef.current = newLogical;

      if (modeRef.current === 'classic') {
        const snapshot: UndoSnapshot = {
          tiles: cloneTiles(prevLogical),
          score: scoreRef.current,
          moves: movesRef.current,
        };
        undoStackRef.current = [...undoStackRef.current, snapshot].slice(-10);
        setUndoStack(undoStackRef.current);
      }

      const newScore = scoreRef.current + result.gained;
      scoreRef.current = newScore;
      const newMoves = movesRef.current + 1;
      movesRef.current = newMoves;
      setScore(newScore);
      setMoves(newMoves);
      setLastGain({ value: result.gained, nonce: newMoves });

      playSlide();
      const reduced = prefersReducedMotion();
      if (result.maxMergedValue > 0) {
        pendingMergeRef.current = result.maxMergedValue;
        mergeSoundTimerRef.current = setTimeout(
          () => {
            playMerge(result.maxMergedValue);
            pendingMergeRef.current = 0;
          },
          reduced ? 0 : SLIDE_MS,
        );
      }

      if (modeRef.current === 'classic') {
        const currentSize = sizeRef.current;
        const bestBefore = bestBySizeRef.current[currentSize];
        if (newScore > bestBefore) {
          const updated = setBestForSize(currentSize, newScore);
          bestBySizeRef.current = updated;
          setBestBySizeState(updated);
          if (!beatenBestRef.current && bestBefore > 0) {
            beatenBestRef.current = true;
            playNewBest();
          }
          beatenBestRef.current = true;
        }
      }

      if (!reachedRef.current && highestTile(newLogical) >= 2048) {
        reachedRef.current = true;
        setReached2048(true);
        setShowCelebration(true);
        playSuccess();
      }

      if (reduced) {
        setRenderTiles(newLogical);
        if (!canMove(newLogical, sizeNow)) finishGameOver();
      } else {
        setRenderTiles(spawned ? [...result.tiles, spawned] : result.tiles);
        cleanupTimerRef.current = setTimeout(() => {
          cleanupTimerRef.current = null;
          setRenderTiles(logicalRef.current);
          if (!canMove(logicalRef.current, sizeNow)) finishGameOver();
        }, SLIDE_MS);
      }
    },
    [finishGameOver, flushPending],
  );

  const handleUndo = useCallback((): void => {
    if (modeRef.current !== 'classic') return;
    const stack = undoStackRef.current;
    const snapshot = stack[stack.length - 1];
    if (!snapshot) return;
    cancelTimers();
    undoStackRef.current = stack.slice(0, -1);
    setUndoStack(undoStackRef.current);
    logicalRef.current = clearTileFlags(snapshot.tiles);
    scoreRef.current = snapshot.score;
    movesRef.current = snapshot.moves;
    setScore(snapshot.score);
    setMoves(snapshot.moves);
    setRenderTiles(logicalRef.current);
    overRef.current = false;
    setGameOver(false);
    setHideGameOver(false);
    setLastGain({ value: 0, nonce: 0 });
    playTap();
  }, [cancelTimers]);

  const requestNewGame = useCallback((): void => {
    if (modeRef.current === 'daily' && !practiceRef.current && !overRef.current) return;
    if (scoreRef.current > 100 && !overRef.current) {
      setConfirmNewOpen(true);
      return;
    }
    if (modeRef.current === 'daily') startFreshDailyPractice();
    else startFreshClassic(sizeRef.current);
  }, [startFreshClassic, startFreshDailyPractice]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (confirmOpenRef.current) return;
      const key = e.key.toLowerCase();
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') attemptDirection('left');
        else if (e.key === 'ArrowRight') attemptDirection('right');
        else if (e.key === 'ArrowUp') attemptDirection('up');
        else if (e.key === 'ArrowDown') attemptDirection('down');
        return;
      }
      if (key === 'w') attemptDirection('up');
      else if (key === 'a') attemptDirection('left');
      else if (key === 's') attemptDirection('down');
      else if (key === 'd') attemptDirection('right');
      else if (key === 'z') {
        if (e.ctrlKey || e.metaKey) e.preventDefault();
        handleUndo();
      } else if (key === 'r') requestNewGame();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attemptDirection, handleUndo, requestNewGame]);

  /* --------------------------- fullscreen + rollover -------------------------- */
  useEffect(() => {
    const onChange = (): void => {
      setIsFullscreen(document.fullscreenElement === boardColumnRef.current);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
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
    const target = boardColumnRef.current;
    if (target && typeof target.requestFullscreen === 'function') {
      void target.requestFullscreen().catch(() => setPseudoFullscreen(true));
      return;
    }
    setPseudoFullscreen(true);
  };

  // Roll the Daily Challenge over live at UTC midnight (no reload needed).
  const loadDailyGameRef = useRef(loadDailyGame);
  loadDailyGameRef.current = loadDailyGame;
  useEffect(() => {
    if (mode !== 'daily') return undefined;
    const interval = setInterval(() => {
      if (todayUtcDate() !== dailyDate) loadDailyGameRef.current();
    }, 1000);
    return () => clearInterval(interval);
  }, [mode, dailyDate]);

  const viewOfficialResult = (): void => {
    practiceRef.current = false;
    setPractice(false);
    loadDailyGame();
  };

  const highest = highestTile(logicalRef.current);
  const bestValue =
    mode === 'daily'
      ? dailyLocked
        ? score
        : Math.max(dailyOfficial && dailyOfficial.date === dailyDate ? dailyOfficial.score : 0, bestBySize[4])
      : bestBySize[size];
  const dailyInProgress = mode === 'daily' && !practice && !gameOver;
  const newGameDisabled = mode === 'daily' && !practice && !gameOver;

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <section
          className={`${styles.boardColumn} ${pseudoFullscreen ? styles.pseudoFullscreen : ''}`}
          aria-label="2048 board"
          ref={boardColumnRef}
        >
          {effectivelyFullscreen ? (
            <button
              type="button"
              className={styles.exitFullscreenBtn}
              aria-label="Exit fullscreen"
              aria-pressed={true}
              title="Exit fullscreen"
              onClick={toggleFullscreen}
            >
              <Minimize2 strokeWidth={1.75} size={18} aria-hidden="true" />
            </button>
          ) : null}
          <div className={styles.scores}>
            <ScorePill label="Score" value={score} popValue={lastGain.value} popNonce={lastGain.nonce} />
            <ScorePill label={mode === 'daily' ? 'Daily best' : 'Best'} value={bestValue} />
            <ScorePill label="Moves" value={moves} />
          </div>

          <div className={styles.boardPositionWrap}>
            <Board
              tiles={renderTiles}
              size={boardSize}
              theme={theme}
              shakeNonce={shakeNonce}
              onMove={attemptDirection}
              ariaLabel="2048 board. Swipe or use arrow keys to slide and merge tiles."
            />

            {showCelebration && !gameOver ? (
              <div className={styles.celebration} role="status" aria-label="2048 tile reached">
                <span className={styles.celebrationIcon} aria-hidden="true">
                  <Trophy strokeWidth={1.75} size={22} />
                </span>
                <p className={styles.celebrationTitle}>2048 reached!</p>
                <p className={styles.celebrationBody}>Endless mode — how far can this board go?</p>
                <div className={styles.celebrationActions}>
                  <GlassButton variant="primary" onClick={() => setShowCelebration(false)}>
                    Keep Going
                  </GlassButton>
                  {mode === 'classic' || practice ? (
                    <GlassButton
                      onClick={() => {
                        setShowCelebration(false);
                        if (mode === 'daily') startFreshDailyPractice();
                        else startFreshClassic(size);
                      }}
                    >
                      New Game
                    </GlassButton>
                  ) : null}
                </div>
              </div>
            ) : null}

            {gameOver && hideGameOver ? (
              <button type="button" className={styles.showResultPill} onClick={() => setHideGameOver(false)}>
                Show result
              </button>
            ) : null}

            {gameOver && !hideGameOver ? (
              <div className={styles.gameOverOverlay} role="status" aria-label={`Game over. Final score ${score}`}>
                <p className={styles.gameOverTitle}>{mode === 'daily' && !practice ? 'Daily complete' : 'Game Over'}</p>
                <p className={styles.gameOverReason}>
                  {mode === 'daily' && !practice
                    ? 'Official score locked — see you tomorrow at 00:00 UTC.'
                    : 'No moves left on this board.'}
                </p>
                <div className={styles.finalStats}>
                  <span className={`${styles.finalStat} nums`}>Score {score}</span>
                  <span className={`${styles.finalStat} nums`}>Highest {highest}</span>
                  <span className={`${styles.finalStat} nums`}>Moves {moves}</span>
                </div>
                {mode === 'daily' && !practice ? (
                  <div className={styles.gameOverActions}>
                    <GlassButton
                      variant="primary"
                      icon={<Play strokeWidth={1.75} size={16} aria-hidden="true" />}
                      onClick={startFreshDailyPractice}
                    >
                      Practice Again (Unranked)
                    </GlassButton>
                    <GlassButton onClick={() => setHideGameOver(true)}>View board</GlassButton>
                    <GlassButton onClick={onReturnHub}>Return to Hub</GlassButton>
                  </div>
                ) : (
                  <div className={styles.gameOverActions}>
                    <GlassButton
                      variant="primary"
                      icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />}
                      onClick={() =>
                        mode === 'daily' ? startFreshDailyPractice() : startFreshClassic(size)
                      }
                    >
                      Play Again
                    </GlassButton>
                    <GlassButton onClick={() => setHideGameOver(true)}>View board</GlassButton>
                    <GlassButton onClick={onReturnHub}>Return to Hub</GlassButton>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <p className={styles.hintLine}>
            Arrow keys or WASD to slide · swipe on touch · Z undo (Classic) · R new game
          </p>
        </section>

        <aside className={styles.panel} aria-label="Game controls">
          <div className={styles.segmented} role="group" aria-label="Game mode">
            <button
              type="button"
              className={`${styles.segment} ${mode === 'classic' ? styles.segmentActive : ''}`}
              aria-pressed={mode === 'classic'}
              onClick={() => setMode('classic')}
            >
              Classic
            </button>
            <button
              type="button"
              className={`${styles.segment} ${mode === 'daily' ? styles.segmentActive : ''}`}
              aria-pressed={mode === 'daily'}
              onClick={() => setMode('daily')}
            >
              Daily Challenge
            </button>
          </div>

          {mode === 'classic' ? (
            <>
              <p className={styles.panelLabel} id="size-label">Board size</p>
              <div className={styles.segmented} role="group" aria-labelledby="size-label">
                {SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`${styles.segment} ${size === s ? styles.segmentActive : ''}`}
                    aria-pressed={size === s}
                    onClick={() => setSize(s)}
                  >
                    <span className="nums">{s}×{s}</span>
                  </button>
                ))}
              </div>
              <p className={styles.panelNote}>
                Each size keeps its own saved board and Best score. Undo works here — Best never rolls back.
              </p>
            </>
          ) : (
            <div className={styles.dailyCard}>
              <p className={styles.dailyDate}>
                <CalendarDays strokeWidth={1.75} size={15} aria-hidden="true" />
                <span className="nums">{dailyDate} UTC</span>
              </p>
              {practice ? (
                <p className={styles.panelNote}>
                  Practice run (unranked) — this never touches your official daily score or streak.
                </p>
              ) : dailyLocked ? (
                <p className={styles.panelNote}>
                  Official attempt locked at <strong className="nums">{score}</strong>. Next Daily in{' '}
                  <DailyCountdown />.
                </p>
              ) : (
                <p className={styles.panelNote}>
                  One official attempt today — same seeded board worldwide. No undo in Daily.
                </p>
              )}
              {dailyOfficial && dailyOfficial.date === dailyDate ? (
                <p className={styles.streakLine}>
                  <Flame strokeWidth={1.75} size={14} aria-hidden="true" />
                  <span className="nums">{dailyOfficial.streak}-day streak</span>
                </p>
              ) : null}
              {practice ? (
                <GlassButton icon={<Eye strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={viewOfficialResult}>
                  View official result
                </GlassButton>
              ) : null}
            </div>
          )}

          <div className={styles.actions}>
            <ConfirmPopover
              open={confirmNewOpen}
              title="Start a new game?"
              body="Your current board and score will be lost. This cannot be undone."
              confirmLabel="New Game"
              onConfirm={() => {
                setConfirmNewOpen(false);
                if (modeRef.current === 'daily') startFreshDailyPractice();
                else startFreshClassic(sizeRef.current);
              }}
              onCancel={() => setConfirmNewOpen(false)}
            >
              <GlassButton
                icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />}
                disabled={newGameDisabled}
                onClick={() => setConfirmNewOpen((v) => !v)}
              >
                New Game
              </GlassButton>
            </ConfirmPopover>
            <GlassButton
              icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={handleUndo}
              disabled={mode === 'daily' || undoStack.length === 0}
            >
              Undo
            </GlassButton>
            <GlassButton
              icon={<Maximize2 strokeWidth={1.75} size={16} aria-hidden="true" />}
              onClick={toggleFullscreen}
              aria-label="Maximize board fullscreen"
              aria-pressed={effectivelyFullscreen}
            >
              Fullscreen
            </GlassButton>
            {mode === 'daily' && !practice ? (
              <GlassButton
                icon={<Play strokeWidth={1.75} size={16} aria-hidden="true" />}
                onClick={startFreshDailyPractice}
                disabled={dailyInProgress}
              >
                Practice
              </GlassButton>
            ) : null}
          </div>
          {mode === 'daily' && !practice ? (
            <p className={styles.panelNote}>No Undo in Daily — every slide counts.</p>
          ) : null}
          {dailyInProgress ? (
            <p className={styles.panelNote}>Official Daily attempt in progress — New Game unlocks when it ends.</p>
          ) : null}

          <div className={styles.themeRow}>
            <span className={styles.panelLabelInline} id="game-theme-label">Theme</span>
            <ThemePicker value={theme} onChange={onThemeChange} />
          </div>
        </aside>
      </div>
    </main>
  );
}
