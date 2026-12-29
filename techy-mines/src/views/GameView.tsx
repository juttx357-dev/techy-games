import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Flag, Home, Lightbulb, MousePointerClick, RefreshCw, Trophy } from 'lucide-react';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import Board from '../components/Board';
import type { Board as BoardModel } from '../engine/mines';
import { chord, countFlags, createEmptyBoard, indexOf, isWon, remainingMines, reveal, revealAllMines, toggleFlag } from '../engine/mines';
import { DIFFICULTIES, DAILY_FIRST, dailyBoard, generateBoard } from '../engine/generator';
import { getHintForPlayer } from '../engine/solver';
import { Mulberry32, todayUtcDate } from '../engine/prng';
import type { BestTimes, DailyResult, DifficultyId, GameStatus, Mode } from '../engine/types';
import {
  getBestTimes,
  getDailyRecord,
  getDailyStreak,
  getLastDifficulty,
  getLastMode,
  setBestTimes,
  setDailyRecord,
  setDailyStreak,
  setLastDifficulty,
  setLastMode,
} from '../utils/storage';
import type { DailyRecord } from '../utils/storage';
import { playCascade, playChime, playFlag, playMineHit, playReveal, playTap, playVictory } from '../utils/sound';
import styles from './GameView.module.css';

interface GameViewProps {
  onReturnHub: () => void;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatCountdown(): string {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const diff = Math.max(0, next - now.getTime());
  const total = Math.floor(diff / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

function buildDailyRecord(): DailyRecord {
  const today = todayUtcDate();
  const stored = getDailyRecord();
  if (stored && stored.date === today && stored.board && stored.board.cells?.length === 144) return stored;
  const generated = dailyBoard(today);
  const opened = reveal(generated, DAILY_FIRST.r, DAILY_FIRST.c);
  const board = opened ? opened.board : generated;
  const record: DailyRecord = {
    date: today,
    board,
    status: 'ready',
    elapsedSeconds: 0,
    hintsUsed: 0,
    result: null,
  };
  setDailyRecord(record);
  return record;
}

interface ClassicStash {
  board: BoardModel;
  status: GameStatus;
  hintsUsed: number;
  baseMs: number;
  difficulty: DifficultyId;
}

export default function GameView({ onReturnHub }: GameViewProps) {
  const [initialDaily] = useState<DailyRecord>(() => buildDailyRecord());
  const [mode, setMode] = useState<Mode>(() => getLastMode());
  const [difficulty, setDifficulty] = useState<DifficultyId>(() => getLastDifficulty());
  const [bestTimes, setBestTimesState] = useState<BestTimes>(() => getBestTimes());
  const [dailyStreak, setDailyStreakState] = useState(() => getDailyStreak());

  const [board, setBoard] = useState<BoardModel>(() => {
    const initialMode = getLastMode();
    if (initialMode === 'daily') return initialDaily.board;
    return createEmptyBoard(DIFFICULTIES[getLastDifficulty()].width, DIFFICULTIES[getLastDifficulty()].height, DIFFICULTIES[getLastDifficulty()].mines);
  });
  const [status, setStatus] = useState<GameStatus>(() => (getLastMode() === 'daily' ? initialDaily.status : 'ready'));
  const [hintsUsed, setHintsUsed] = useState<number>(() => (getLastMode() === 'daily' ? initialDaily.hintsUsed : 0));
  const [dailyDate, setDailyDate] = useState<string>(initialDaily.date);
  const [dailyResult, setDailyResult] = useState<DailyResult | null>(() => (getLastMode() === 'daily' ? initialDaily.result : null));
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => (getLastMode() === 'daily' ? initialDaily.elapsedSeconds : 0));
  const [message, setMessage] = useState<string | null>(null);
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [touchMode, setTouchMode] = useState<'reveal' | 'flag'>('reveal');
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [countdown, setCountdown] = useState<string>(() => formatCountdown());

  const baseMsRef = useRef<number>(getLastMode() === 'daily' ? initialDaily.elapsedSeconds * 1000 : 0);
  const segmentStartRef = useRef<number | null>(null);
  const statusRef = useRef<GameStatus>(getLastMode() === 'daily' ? initialDaily.status : 'ready');
  const classicStashRef = useRef<ClassicStash | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (mode === 'daily' && status === 'playing' && segmentStartRef.current === null) {
      segmentStartRef.current = Date.now();
    }
  }, [mode, status]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatCountdown());
      if (statusRef.current === 'playing' && segmentStartRef.current !== null) {
        const sec = Math.floor((baseMsRef.current + (Date.now() - segmentStartRef.current)) / 1000);
        setElapsedSeconds((prev) => (prev === sec ? prev : sec));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const stopTimer = useCallback((): number => {
    if (segmentStartRef.current !== null) {
      baseMsRef.current += Date.now() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    const seconds = Math.floor(baseMsRef.current / 1000);
    setElapsedSeconds(seconds);
    return seconds;
  }, []);

  const saveDailyNow = useCallback((override?: Partial<DailyRecord>) => {
    if (segmentStartRef.current !== null) {
      baseMsRef.current += Date.now() - segmentStartRef.current;
      segmentStartRef.current = null;
    }
    const seconds = Math.floor(baseMsRef.current / 1000);
    setDailyRecord({
      date: dailyDate,
      board,
      status,
      elapsedSeconds: seconds,
      hintsUsed,
      result: dailyResult,
      ...override,
    });
    return seconds;
  }, [dailyDate, board, status, hintsUsed, dailyResult]);

  useEffect(() => {
    if (mode !== 'daily') return;
    setDailyRecord({ date: dailyDate, board, status, elapsedSeconds, hintsUsed, result: dailyResult });
  }, [mode, board, status, elapsedSeconds, hintsUsed, dailyResult, dailyDate]);

  useEffect(() => {
    const onVisibility = (): void => {
      if (document.hidden) {
        if (statusRef.current === 'playing') {
          const seconds = stopTimer();
          setDailyRecord({ date: dailyDate, board, status: 'playing', elapsedSeconds: seconds, hintsUsed, result: dailyResult });
        }
      } else if (statusRef.current === 'playing' && segmentStartRef.current === null) {
        segmentStartRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [board, dailyDate, hintsUsed, dailyResult, stopTimer]);

  const startTimerIfNeeded = useCallback(() => {
    if (segmentStartRef.current === null) segmentStartRef.current = Date.now();
  }, []);

  const finishWin = useCallback((wonBoard: BoardModel) => {
    const seconds = stopTimer();
    setStatus('won');
    setBoard(wonBoard);
    playVictory();
    setIsNewBest(false);
    if (mode === 'classic') {
      if (hintsUsed === 0) {
        const current = bestTimes[difficulty];
        if (current === null || seconds < current) {
          const next = { ...bestTimes, [difficulty]: seconds };
          setBestTimesState(next);
          setBestTimes(next);
          setIsNewBest(true);
        }
      }
    } else if (dailyResult === null) {
      const result: DailyResult = { outcome: 'won', seconds, hintsUsed, noHint: hintsUsed === 0 };
      setDailyResult(result);
      if (hintsUsed === 0) {
        const streak = getDailyStreak();
        if (streak.lastDate !== dailyDate) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          const count = streak.lastDate === yesterday ? streak.count + 1 : 1;
          const nextStreak = { count, lastDate: dailyDate };
          setDailyStreakState(nextStreak);
          setDailyStreak(nextStreak);
        }
      } else {
        const nextStreak = { count: 0, lastDate: dailyDate };
        setDailyStreakState(nextStreak);
        setDailyStreak(nextStreak);
      }
    }
  }, [stopTimer, mode, hintsUsed, bestTimes, difficulty, dailyDate, dailyResult]);

  const finishLoss = useCallback((lostBoard: BoardModel) => {
    const seconds = stopTimer();
    setStatus('lost');
    setBoard(lostBoard);
    playMineHit();
    if (mode === 'daily' && dailyResult === null) {
      setDailyResult({ outcome: 'lost', seconds, hintsUsed, noHint: hintsUsed === 0 });
      const nextStreak = { count: 0, lastDate: dailyDate };
      setDailyStreakState(nextStreak);
      setDailyStreak(nextStreak);
    }
  }, [stopTimer, mode, dailyDate, dailyResult, hintsUsed]);

  const applyRevealOutcome = useCallback((outcomeBoard: BoardModel, beforeRevealed: number) => {
    const afterRevealed = outcomeBoard.cells.filter((c) => c.revealed).length;
    if (afterRevealed - beforeRevealed > 1) playCascade();
    else playReveal();
    if (isWon(outcomeBoard)) {
      finishWin(outcomeBoard);
    } else {
      setBoard(outcomeBoard);
    }
  }, [finishWin]);

  const firstClassicReveal = useCallback((r: number, c: number) => {
    const currentSpec = DIFFICULTIES[difficulty];
    let generated: BoardModel | null = null;
    for (let attempt = 0; attempt < 3 && !generated; attempt += 1) {
      const rng = new Mulberry32((Math.random() * 4294967296) >>> 0);
      generated = generateBoard(currentSpec, rng, r, c);
    }
    if (!generated) {
      setMessage('Could not prepare a zero-guess board — tap again.');
      return;
    }
    const outcome = reveal(generated, r, c);
    if (!outcome || outcome.hitMine) {
      setMessage('Could not prepare a zero-guess board — tap again.');
      return;
    }
    setStatus('playing');
    startTimerIfNeeded();
    applyRevealOutcome(outcome.board, 0);
  }, [difficulty, startTimerIfNeeded, applyRevealOutcome]);

  const doReveal = useCallback((r: number, c: number) => {
    if (status === 'ready' && mode === 'classic') {
      firstClassicReveal(r, c);
      return;
    }
    const outcome = reveal(board, r, c);
    if (!outcome) return;
    if (status === 'ready') {
      setStatus('playing');
      startTimerIfNeeded();
    }
    if (outcome.hitMine) {
      const lost = revealAllMines(outcome.board, r, c);
      finishLoss(lost);
      return;
    }
    const before = board.cells.filter((x) => x.revealed).length;
    setHintCell(null);
    applyRevealOutcome(outcome.board, before);
  }, [status, mode, board, firstClassicReveal, startTimerIfNeeded, finishLoss, applyRevealOutcome]);

  const doChord = useCallback((r: number, c: number) => {
    const outcome = chord(board, r, c);
    if (!outcome) {
      const idx = indexOf(board.width, r, c);
      const cell = board.cells[idx];
      if (cell && cell.revealed && cell.adjacent > 0) {
        setMessage(`Chord needs exactly ${cell.adjacent} flag${cell.adjacent === 1 ? '' : 's'} around this clue.`);
      }
      return;
    }
    if (status === 'ready') {
      setStatus('playing');
      startTimerIfNeeded();
    }
    if (outcome.hitMine && outcome.explodedIndex !== null) {
      const er = Math.floor(outcome.explodedIndex / board.width);
      const ec = outcome.explodedIndex % board.width;
      finishLoss(revealAllMines(outcome.board, er, ec));
      return;
    }
    const before = board.cells.filter((x) => x.revealed).length;
    setHintCell(null);
    applyRevealOutcome(outcome.board, before);
  }, [board, status, startTimerIfNeeded, finishLoss, applyRevealOutcome]);

  const doFlag = useCallback((r: number, c: number) => {
    if (status === 'won' || status === 'lost') return;
    const next = toggleFlag(board, r, c);
    if (!next) return;
    setBoard(next);
    setHintCell(null);
    if (status === 'playing') startTimerIfNeeded();
    playFlag();
  }, [board, status, startTimerIfNeeded]);

  const onCellClick = useCallback((r: number, c: number) => {
    if (status === 'won' || status === 'lost') return;
    if (touchMode === 'flag') {
      doFlag(r, c);
      return;
    }
    const cell = board.cells[indexOf(board.width, r, c)];
    if (!cell) return;
    if (cell.flagged) return;
    if (cell.revealed) {
      doChord(r, c);
    } else {
      doReveal(r, c);
    }
  }, [status, touchMode, board, doFlag, doChord, doReveal]);

  const resetTimer = useCallback(() => {
    baseMsRef.current = 0;
    segmentStartRef.current = null;
    setElapsedSeconds(0);
  }, []);

  const newClassicBoard = useCallback((nextDifficulty?: DifficultyId) => {
    const target = nextDifficulty ?? difficulty;
    const targetSpec = DIFFICULTIES[target];
    classicStashRef.current = null;
    setBoard(createEmptyBoard(targetSpec.width, targetSpec.height, targetSpec.mines));
    setStatus('ready');
    setHintsUsed(0);
    setMessage(null);
    setHintCell(null);
    setIsNewBest(false);
    resetTimer();
    playTap();
  }, [difficulty, resetTimer]);

  const restartDaily = useCallback(() => {
    const record = buildDailyRecord();
    setDailyDate(record.date);
    setBoard(record.board);
    setStatus(record.status);
    setHintsUsed(record.hintsUsed);
    setDailyResult(record.result);
    setMessage(null);
    setHintCell(null);
    setIsNewBest(false);
    baseMsRef.current = record.elapsedSeconds * 1000;
    segmentStartRef.current = null;
    setElapsedSeconds(record.elapsedSeconds);
    playTap();
  }, []);

  const switchMode = useCallback((nextMode: Mode) => {
    if (nextMode === mode) return;
    playTap();
    setLastMode(nextMode);
    setMessage(null);
    setHintCell(null);
    if (nextMode === 'daily') {
      classicStashRef.current = {
        board,
        status,
        hintsUsed,
        baseMs: baseMsRef.current + (segmentStartRef.current !== null ? Date.now() - segmentStartRef.current : 0),
        difficulty,
      };
      segmentStartRef.current = null;
      const record = buildDailyRecord();
      setDailyDate(record.date);
      setBoard(record.board);
      setStatus(record.status);
      setHintsUsed(record.hintsUsed);
      setDailyResult(record.result);
      baseMsRef.current = record.elapsedSeconds * 1000;
      setElapsedSeconds(record.elapsedSeconds);
      if (record.status === 'playing') segmentStartRef.current = Date.now();
      setMode('daily');
    } else {
      saveDailyNow();
      const stash = classicStashRef.current;
      if (stash && stash.difficulty === difficulty) {
        setBoard(stash.board);
        setStatus(stash.status);
        setHintsUsed(stash.hintsUsed);
        baseMsRef.current = stash.baseMs;
        setElapsedSeconds(Math.floor(stash.baseMs / 1000));
        segmentStartRef.current = stash.status === 'playing' ? Date.now() : null;
      } else {
        newClassicBoard();
      }
      setMode('classic');
    }
  }, [mode, board, status, hintsUsed, difficulty, saveDailyNow, newClassicBoard]);

  const changeDifficulty = useCallback((next: DifficultyId) => {
    if (next === difficulty) return;
    setDifficulty(next);
    setLastDifficulty(next);
    newClassicBoard(next);
  }, [difficulty, newClassicBoard]);

  const useHint = useCallback(() => {
    if (status === 'won' || status === 'lost') return;
    if (mode === 'classic' && status === 'ready') {
      setMessage('Reveal a tile first — hints reason from the open numbers.');
      return;
    }
    const hint = getHintForPlayer(board);
    if (!hint) {
      setMessage('No certain move from here — recheck your flags, or keep deducing.');
      return;
    }
    const nextHints = hintsUsed + 1;
    setHintsUsed(nextHints);
    setHintCell([hint.r, hint.c]);
    setMessage(hint.reason);
    playChime();
    if (hint.action === 'unflag' || hint.action === 'flag') {
      const next = toggleFlag(board, hint.r, hint.c);
      if (next) {
        setBoard(next);
        if (status === 'playing') startTimerIfNeeded();
        playFlag();
      }
      return;
    }
    if (status === 'ready') {
      setStatus('playing');
      startTimerIfNeeded();
    }
    const outcome = reveal(board, hint.r, hint.c);
    if (!outcome) return;
    if (outcome.hitMine) {
      finishLoss(revealAllMines(outcome.board, hint.r, hint.c));
      return;
    }
    const before = board.cells.filter((x) => x.revealed).length;
    applyRevealOutcome(outcome.board, before);
  }, [status, mode, board, hintsUsed, startTimerIfNeeded, finishLoss, applyRevealOutcome]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'r' || event.key === 'R') {
        if (mode === 'classic') newClassicBoard();
        else if (dailyResult === null) restartDaily();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, dailyResult, newClassicBoard, restartDaily]);

  const beforeunloadSave = useCallback(() => {
    if (mode === 'daily') saveDailyNow();
  }, [mode, saveDailyNow]);
  useEffect(() => {
    window.addEventListener('beforeunload', beforeunloadSave);
    return () => window.removeEventListener('beforeunload', beforeunloadSave);
  }, [beforeunloadSave]);

  const locked = status === 'won' || status === 'lost';
  const remaining = remainingMines(board);
  const flagsUsed = countFlags(board);
  const safeTotal = board.width * board.height - board.mineCount;
  const revealedSafe = board.cells.filter((c) => c.revealed && !c.isMine).length;
  const bestForMode = mode === 'classic' ? bestTimes[difficulty] : null;

  return (
    <main className={styles.page}>
      <section className={styles.controlsCard} aria-label="Mode and difficulty">
        <div className={styles.segmented} role="group" aria-label="Play mode">
          <GlassButton variant={mode === 'classic' ? 'primary' : 'secondary'} aria-pressed={mode === 'classic'} onClick={() => switchMode('classic')}>
            Classic
          </GlassButton>
          <GlassButton variant={mode === 'daily' ? 'primary' : 'secondary'} aria-pressed={mode === 'daily'} onClick={() => switchMode('daily')}>
            Daily Board
          </GlassButton>
        </div>

        {mode === 'classic' ? (
          <div className={styles.segmented} role="group" aria-label="Difficulty">
            {(['easy', 'medium', 'hard'] as DifficultyId[]).map((id) => (
              <GlassButton
                key={id}
                variant={difficulty === id ? 'primary' : 'secondary'}
                aria-pressed={difficulty === id}
                onClick={() => changeDifficulty(id)}
              >
                {DIFFICULTIES[id].label}
              </GlassButton>
            ))}
          </div>
        ) : (
          <p className={styles.dailyMeta}>
            Daily · <span className="nums">{dailyDate}</span> · resets in <span className="nums">{countdown}</span> UTC · streak{' '}
            <span className="nums">{dailyStreak.count}</span>
          </p>
        )}

        <div className={styles.segmented} role="group" aria-label="Tap mode">
          <GlassButton
            variant={touchMode === 'reveal' ? 'primary' : 'secondary'}
            icon={<MousePointerClick strokeWidth={1.75} size={16} aria-hidden="true" />}
            aria-pressed={touchMode === 'reveal'}
            onClick={() => { setTouchMode('reveal'); playTap(); }}
          >
            Reveal
          </GlassButton>
          <GlassButton
            variant={touchMode === 'flag' ? 'primary' : 'secondary'}
            icon={<Flag strokeWidth={1.75} size={16} aria-hidden="true" />}
            aria-pressed={touchMode === 'flag'}
            onClick={() => { setTouchMode('flag'); playTap(); }}
          >
            Flag
          </GlassButton>
        </div>
      </section>

      <section className={styles.pills} aria-label="Game status">
        <ScorePill label="Mines Left" value={remaining} />
        <ScorePill label="Time" value={formatTime(elapsedSeconds)} />
        <ScorePill label="Flags" value={`${flagsUsed}/${board.mineCount}`} />
        <ScorePill
          label={mode === 'daily' ? 'Daily Streak' : 'Best Time'}
          value={mode === 'daily' ? dailyStreak.count : bestForMode !== null ? formatTime(bestForMode) : '—'}
        />
      </section>

      <section className={styles.panel} aria-label="Current board">
        <div className={styles.panelHead}>
          <p className={styles.instruction}>
            {mode === 'daily'
              ? <>Today’s board is the same for everyone. Left-click reveals, right-click flags, click a satisfied number to chord.</>
              : <>Every board is verified zero-guess from your first click. Left-click reveals, right-click flags, click a satisfied number to chord. <span className={styles.keyHint}>R restarts.</span></>}
          </p>
          <div className={styles.headActions}>
            <GlassButton icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={useHint} disabled={locked}>
              Hint{hintsUsed > 0 ? ` (${hintsUsed})` : ''}
            </GlassButton>
            {mode === 'classic' ? (
              <GlassButton icon={<RefreshCw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => newClassicBoard()}>
                New Board
              </GlassButton>
            ) : dailyResult === null ? (
              <GlassButton icon={<RefreshCw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={restartDaily}>
                Restart Daily
              </GlassButton>
            ) : null}
          </div>
        </div>

        {message ? (
          <p className={styles.message} role="status">{message}</p>
        ) : null}

        <div className={styles.boardStage}>
          <Board board={board} locked={locked} hintCell={hintCell} onCellClick={onCellClick} onFlag={doFlag} />
          {locked ? (
            <div className={styles.gameOver} role="status">
              <span className={styles.gameOverBadge}>
                {status === 'won'
                  ? <><Trophy strokeWidth={1.75} size={15} aria-hidden="true" /> Board cleared</>
                  : <><Bomb strokeWidth={1.75} size={15} aria-hidden="true" /> Mine hit</>}
              </span>
              <p className={styles.gameOverTitle}>
                {status === 'won'
                  ? `Cleared in ${formatTime(elapsedSeconds)} — every safe tile open.`
                  : `Run ended at ${formatTime(elapsedSeconds)}.`}
              </p>
              <p className={styles.gameOverText}>
                {mode === 'daily' ? 'Daily board · ' : `${DIFFICULTIES[difficulty].label} · `}
                <span className="nums">{revealedSafe}/{safeTotal}</span> safe tiles ·{' '}
                <span className="nums">{board.mineCount}</span> mines
                {hintsUsed > 0
                  ? ` · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} used — ${mode === 'daily' ? 'streak not counted' : 'Best Time not eligible'}`
                  : ' · no hints used'}
                .
              </p>
              {status === 'won' && isNewBest ? (
                <span className={styles.newBest}>New Best Time</span>
              ) : null}
              {status === 'won' && mode === 'classic' && hintsUsed === 0 && !isNewBest && bestForMode !== null ? (
                <span className={styles.newBest}>Best {formatTime(bestForMode)}</span>
              ) : null}
              <div className={styles.gameOverActions}>
                {mode === 'daily' ? (
                  <GlassButton variant="primary" onClick={() => switchMode('classic')}>
                    Play New Classic Board
                  </GlassButton>
                ) : (
                  <GlassButton variant="primary" icon={<RefreshCw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => newClassicBoard()}>
                    New Board
                  </GlassButton>
                )}
                <GlassButton icon={<Home strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={onReturnHub}>
                  Return to Hub
                </GlassButton>
              </div>
            </div>
          ) : null}
        </div>

        <p className={styles.footNote}>
          {mode === 'daily' && dailyResult !== null
            ? <>Official attempt locked · new board in <span className="nums">{countdown}</span> UTC.</>
            : <>Timer pauses while the tab is hidden. A hint costs Best Time / streak eligibility.</>}
        </p>
      </section>
    </main>
  );
}
