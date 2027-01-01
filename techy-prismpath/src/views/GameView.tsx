import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Home, Lightbulb, Lock, RotateCcw, Star, Trophy, Undo2 } from 'lucide-react';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import PrismBoard from '../components/PrismBoard';
import { LEVELS } from '../data/levels';
import type { DailyRecord, DailyResult, Grid, Level, Mode } from '../engine/types';
import { cloneGrid, countTargets, isRotatable, orientationsOf, rotatableKeys, rotateTile, trace } from '../engine/rayTracer';
import { dailyPuzzle } from '../engine/daily';
import { todayUtcDate } from '../engine/prng';
import {
  getDailyRecord,
  getDailyStreak,
  getLastMode,
  getProgress,
  setDailyRecord,
  setDailyStreak,
  setLastMode,
  setProgress as saveProgress,
} from '../utils/storage';
import { playChime, playInvalid, playPing, playRotate, playTap, playVictory } from '../utils/sound';
import styles from './GameView.module.css';

interface GameViewProps {
  onReturnHub: () => void;
}

interface Snapshot {
  grid: Grid;
  rotations: number;
}

interface LevelsStash {
  levelId: number;
  grid: Grid;
  rotations: number;
  past: Snapshot[];
  hintsUsed: number;
  hintCycle: number;
}

type ConfirmState = { kind: 'level'; id: number } | { kind: 'reset' } | null;

function formatCountdown(): string {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const diff = Math.max(0, next - now.getTime());
  const total = Math.floor(diff / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

function DailyCountdown({ dateLabel, onNewDay }: { dateLabel: string; onNewDay: () => void }) {
  const [text, setText] = useState<string>(() => formatCountdown());
  const callbackRef = useRef(onNewDay);
  callbackRef.current = onNewDay;
  useEffect(() => {
    const id = window.setInterval(() => {
      setText(formatCountdown());
      if (todayUtcDate() !== dateLabel) callbackRef.current();
    }, 1000);
    return () => window.clearInterval(id);
  }, [dateLabel]);
  return <span className="nums">{text}</span>;
}

function loadDailyRecord(): DailyRecord {
  const today = todayUtcDate();
  const stored = getDailyRecord();
  if (stored && stored.date === today && Array.isArray(stored.grid)) return stored;
  const puzzle = dailyPuzzle(today);
  const record: DailyRecord = {
    date: today,
    grid: cloneGrid(puzzle.grid),
    solution: puzzle.solution,
    par: puzzle.par,
    templateId: puzzle.templateId,
    rotations: 0,
    hintsUsed: 0,
    result: null,
  };
  setDailyRecord(record);
  return record;
}

function flipsFrom(grid: Grid, start: Record<string, number>): number {
  const current = orientationsOf(grid);
  return rotatableKeys(grid).filter((key) => current[key] !== start[key]).length;
}

export default function GameView({ onReturnHub }: GameViewProps) {
  const [initial] = useState(() => {
    const progress = getProgress();
    const mode = getLastMode();
    const levelId = Math.min(12, Math.max(1, progress.unlocked));
    const level = LEVELS.find((entry) => entry.id === levelId) ?? (LEVELS[0] as Level);
    const dailyRecord = loadDailyRecord();
    return { progress, mode, levelId, level, dailyRecord };
  });

  const [mode, setMode] = useState<Mode>(initial.mode);
  const [progress, setProgressState] = useState(initial.progress);
  const [currentLevelId, setCurrentLevelId] = useState<number>(initial.levelId);
  const [grid, setGrid] = useState<Grid>(() =>
    initial.mode === 'daily' ? initial.dailyRecord.grid : cloneGrid(initial.level.grid),
  );
  const [rotations, setRotations] = useState<number>(() => (initial.mode === 'daily' ? initial.dailyRecord.rotations : 0));
  const [past, setPast] = useState<Snapshot[]>([]);
  const [hintsUsed, setHintsUsed] = useState<number>(() => (initial.mode === 'daily' ? initial.dailyRecord.hintsUsed : 0));
  const [hintCycle, setHintCycle] = useState<number>(0);
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [errorCell, setErrorCell] = useState<[number, number] | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [overlayDismissed, setOverlayDismissed] = useState<boolean>(false);
  const [dailyDate, setDailyDate] = useState<string>(initial.dailyRecord.date);
  const [dailySolution, setDailySolution] = useState<Record<string, number>>(initial.dailyRecord.solution);
  const [dailyPar, setDailyPar] = useState<number>(initial.dailyRecord.par);
  const [dailyTemplateId, setDailyTemplateId] = useState<number>(initial.dailyRecord.templateId);
  const [dailyResult, setDailyResult] = useState<DailyResult | null>(() => (initial.mode === 'daily' ? initial.dailyRecord.result : null));
  const [dailyStreak, setDailyStreakState] = useState(() => getDailyStreak());

  const levelsStashRef = useRef<LevelsStash | null>(null);
  const attemptStartRef = useRef<Record<string, number>>(
    initial.mode === 'daily'
      ? orientationsOf(dailyPuzzle(initial.dailyRecord.date).grid)
      : orientationsOf(initial.level.grid),
  );

  const currentLevel = useMemo(
    () => LEVELS.find((entry) => entry.id === currentLevelId) ?? (LEVELS[0] as Level),
    [currentLevelId],
  );
  const traceResult = useMemo(() => trace(grid), [grid]);
  const totalTargets = useMemo(() => countTargets(grid), [grid]);
  const activePar = mode === 'daily' ? dailyPar : currentLevel.par;
  const activeSolution = mode === 'daily' ? dailySolution : currentLevel.solution;
  const solved = mode === 'daily' ? dailyResult !== null || traceResult.won : traceResult.won;
  const perfect = rotations <= activePar && hintsUsed === 0;

  useEffect(() => {
    if (!solved) {
      setOverlayDismissed(false);
      return undefined;
    }
    setOverlayDismissed(true);
    const timer = window.setTimeout(() => setOverlayDismissed(false), 650);
    return () => window.clearTimeout(timer);
  }, [solved]);

  useEffect(() => {
    if (mode !== 'daily') return;
    setDailyRecord({
      date: dailyDate,
      grid,
      solution: dailySolution,
      par: dailyPar,
      templateId: dailyTemplateId,
      rotations,
      hintsUsed,
      result: dailyResult,
    });
  }, [mode, grid, rotations, hintsUsed, dailyResult, dailyDate, dailySolution, dailyPar, dailyTemplateId]);

  const loadLevel = useCallback((id: number) => {
    const level = LEVELS.find((entry) => entry.id === id);
    if (!level) return;
    attemptStartRef.current = orientationsOf(level.grid);
    setCurrentLevelId(id);
    setGrid(cloneGrid(level.grid));
    setRotations(0);
    setPast([]);
    setHintsUsed(0);
    setHintCycle(0);
    setHintCell(null);
    setErrorCell(null);
    setMessage(null);
    setConfirm(null);
  }, []);

  const applyDailyRecord = useCallback((record: DailyRecord) => {
    attemptStartRef.current = orientationsOf(dailyPuzzle(record.date).grid);
    setDailyDate(record.date);
    setDailySolution(record.solution);
    setDailyPar(record.par);
    setDailyTemplateId(record.templateId);
    setDailyResult(record.result);
    setGrid(record.grid);
    setRotations(record.rotations);
    setPast([]);
    setHintsUsed(record.hintsUsed);
    setHintCycle(0);
    setHintCell(null);
    setErrorCell(null);
    setMessage(null);
    setConfirm(null);
  }, []);

  const handleSolve = useCallback((rotationsAtSolve: number) => {
    playVictory();
    if (mode === 'daily') {
      if (dailyResult !== null) return;
      const result: DailyResult = {
        rotations: rotationsAtSolve,
        par: dailyPar,
        hintsUsed,
        noHint: hintsUsed === 0,
      };
      setDailyResult(result);
      const streak = getDailyStreak();
      if (hintsUsed === 0) {
        if (streak.lastDate !== dailyDate) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          const count = streak.lastDate === yesterday ? streak.count + 1 : 1;
          const nextStreak = { count, lastDate: dailyDate };
          setDailyStreakState(nextStreak);
          setDailyStreak(nextStreak);
        }
      } else {
        // A hinted win does not count toward the streak, but does not wipe it either.
        const nextStreak = { count: streak.count, lastDate: dailyDate };
        setDailyStreakState(nextStreak);
        setDailyStreak(nextStreak);
      }
      return;
    }
    const id = currentLevelId;
    const existing = progress.completed[String(id)];
    const previousBest = existing?.best ?? Number.POSITIVE_INFINITY;
    const best = Math.min(previousBest, rotationsAtSolve);
    let star = existing?.star ?? false;
    if (rotationsAtSolve < previousBest) {
      star = rotationsAtSolve <= currentLevel.par && hintsUsed === 0;
    } else if (rotationsAtSolve === previousBest && rotationsAtSolve <= currentLevel.par && hintsUsed === 0) {
      star = true;
    }
    const nextProgress = {
      completed: { ...progress.completed, [String(id)]: { best, star } },
      unlocked: Math.max(progress.unlocked, Math.min(12, id + 1)),
    };
    setProgressState(nextProgress);
    saveProgress(nextProgress);
  }, [mode, dailyResult, dailyPar, hintsUsed, dailyDate, progress, currentLevelId, currentLevel.par]);

  const onTile = useCallback((r: number, c: number) => {
    if (solved) return;
    const tile = grid[r]?.[c];
    if (!tile) return;
    if (!isRotatable(tile)) {
      playInvalid();
      setErrorCell([r, c]);
      setErrorNonce((n) => n + 1);
      return;
    }
    const beforeLit = traceResult.litTargets.size;
    const nextGrid = rotateTile(grid, r, c);
    if (nextGrid === grid) {
      playInvalid();
      setErrorCell([r, c]);
      setErrorNonce((n) => n + 1);
      return;
    }
    const rotNext = flipsFrom(nextGrid, attemptStartRef.current);
    setPast((current) => [...current, { grid, rotations }]);
    setGrid(nextGrid);
    setRotations(rotNext);
    setHintCell(null);
    setErrorCell(null);
    setMessage(null);
    setConfirm(null);
    playRotate();
    const nextTrace = trace(nextGrid);
    if (nextTrace.won) {
      handleSolve(rotNext);
    } else if (nextTrace.litTargets.size > beforeLit) {
      playPing(nextTrace.litTargets.size);
    }
  }, [solved, grid, rotations, traceResult.litTargets.size, handleSolve]);

  const undo = useCallback(() => {
    const last = past[past.length - 1];
    if (!last) return;
    setGrid(last.grid);
    setRotations(last.rotations);
    setPast(past.slice(0, -1));
    setHintCell(null);
    setErrorCell(null);
    playTap();
  }, [past]);

  const executeReset = useCallback(() => {
    setConfirm(null);
    if (mode === 'daily') {
      if (dailyResult !== null) return;
      const puzzle = dailyPuzzle(dailyDate);
      attemptStartRef.current = orientationsOf(puzzle.grid);
      setGrid(cloneGrid(puzzle.grid));
      setDailySolution(puzzle.solution);
      setDailyPar(puzzle.par);
      setDailyTemplateId(puzzle.templateId);
      setRotations(0);
      setPast([]);
      setHintsUsed(0);
      setHintCycle(0);
      setHintCell(null);
      setMessage(null);
      playTap();
      return;
    }
    loadLevel(currentLevelId);
    playTap();
  }, [mode, dailyResult, dailyDate, currentLevelId, loadLevel]);

  const requestReset = useCallback(() => {
    if (rotations > 0 && !solved) {
      setConfirm({ kind: 'reset' });
      return;
    }
    executeReset();
  }, [rotations, solved, executeReset]);

  const useHint = useCallback(() => {
    if (solved) return;
    const orientations = orientationsOf(grid);
    const misrotated = rotatableKeys(grid).filter(
      (key) => activeSolution[key] !== undefined && orientations[key] !== activeSolution[key],
    );
    if (misrotated.length === 0) {
      setMessage('Every tile matches the known solution — try a different combination.');
      return;
    }
    const key = misrotated[hintCycle % misrotated.length] as string;
    const [r, c] = key.split(',').map(Number) as [number, number];
    setHintCell([r, c]);
    setHintCycle((n) => n + 1);
    setHintsUsed((n) => n + 1);
    setMessage(`Hint: rotate the pulsing tile at row ${r + 1}, column ${c + 1}.`);
    playChime();
  }, [solved, grid, activeSolution, hintCycle]);

  const switchMode = useCallback((nextMode: Mode) => {
    if (nextMode === mode) return;
    playTap();
    setLastMode(nextMode);
    setMessage(null);
    setHintCell(null);
    setErrorCell(null);
    setConfirm(null);
    if (nextMode === 'daily') {
      levelsStashRef.current = { levelId: currentLevelId, grid, rotations, past, hintsUsed, hintCycle };
      applyDailyRecord(loadDailyRecord());
    } else {
      setDailyRecord({
        date: dailyDate,
        grid,
        solution: dailySolution,
        par: dailyPar,
        templateId: dailyTemplateId,
        rotations,
        hintsUsed,
        result: dailyResult,
      });
      const stash = levelsStashRef.current;
      if (stash) {
        const stashLevel = LEVELS.find((entry) => entry.id === stash.levelId);
        attemptStartRef.current = orientationsOf(stashLevel ? stashLevel.grid : stash.grid);
        setCurrentLevelId(stash.levelId);
        setGrid(stash.grid);
        setRotations(stash.rotations);
        setPast(stash.past);
        setHintsUsed(stash.hintsUsed);
        setHintCycle(stash.hintCycle);
      } else {
        loadLevel(currentLevelId);
      }
    }
    setMode(nextMode);
  }, [mode, currentLevelId, grid, rotations, past, hintsUsed, hintCycle, dailyDate, dailySolution, dailyPar, dailyTemplateId, dailyResult, applyDailyRecord, loadLevel]);

  const handleDailyRollover = useCallback(() => {
    if (mode !== 'daily') return;
    applyDailyRecord(loadDailyRecord());
  }, [mode, applyDailyRecord]);

  const actionsRef = useRef({ requestReset, undo, useHint });
  actionsRef.current = { requestReset, undo, useHint };
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'r') actionsRef.current.requestReset();
      else if (key === 'u') actionsRef.current.undo();
      else if (key === 'h') actionsRef.current.useHint();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onLevelChip = useCallback((id: number) => {
    if (id === currentLevelId) return;
    if (rotations > 0 && !solved) {
      setConfirm({ kind: 'level', id });
      return;
    }
    loadLevel(id);
    playTap();
  }, [currentLevelId, rotations, solved, loadLevel]);

  const executeConfirm = useCallback(() => {
    if (!confirm) return;
    if (confirm.kind === 'level') {
      loadLevel(confirm.id);
    } else {
      executeReset();
    }
    setConfirm(null);
    playTap();
  }, [confirm, loadLevel, executeReset]);

  const undoDisabled = past.length === 0 || (mode === 'daily' && dailyResult !== null);
  const levelRecord = progress.completed[String(currentLevelId)];
  const litCount = traceResult.litTargets.size;

  return (
    <main className={styles.page}>
      <section className={styles.controlsCard} aria-label="Mode">
        <div className={styles.segmented} role="group" aria-label="Play mode">
          <GlassButton variant={mode === 'levels' ? 'primary' : 'secondary'} aria-pressed={mode === 'levels'} onClick={() => switchMode('levels')}>
            Levels
          </GlassButton>
          <GlassButton variant={mode === 'daily' ? 'primary' : 'secondary'} aria-pressed={mode === 'daily'} onClick={() => switchMode('daily')}>
            Daily Prism
          </GlassButton>
        </div>
        {mode === 'daily' ? (
          <p className={styles.dailyMeta}>
            Daily Prism · <span className="nums">{dailyDate}</span> · resets in{' '}
            <DailyCountdown dateLabel={dailyDate} onNewDay={handleDailyRollover} /> UTC · streak{' '}
            <span className="nums">{dailyStreak.count}</span>
          </p>
        ) : (
          <p className={styles.dailyMeta}>
            Level <span className="nums">{currentLevelId}</span> · {currentLevel.name} · {currentLevel.tier}
          </p>
        )}
      </section>

      {mode === 'levels' ? (
        <section className={styles.levelBar} aria-label="Level select">
          {LEVELS.map((level) => {
            const record = progress.completed[String(level.id)];
            const locked = level.id > progress.unlocked;
            const isCurrent = level.id === currentLevelId;
            return (
              <button
                key={level.id}
                type="button"
                className={`${styles.levelChip} ${isCurrent ? styles.levelCurrent : ''} ${locked ? styles.levelLocked : ''}`}
                disabled={locked}
                aria-label={locked ? `Level ${level.id} locked` : `Level ${level.id}: ${level.name}${record?.star ? ', perfect par star' : record ? ', completed' : ''}`}
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => onLevelChip(level.id)}
              >
                <span className="nums">{level.id}</span>
                {locked ? (
                  <Lock strokeWidth={1.75} size={12} aria-hidden="true" />
                ) : record?.star ? (
                  <Star strokeWidth={1.75} size={12} className={styles.starIcon} aria-hidden="true" />
                ) : record ? (
                  <Check strokeWidth={1.75} size={12} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </section>
      ) : null}

      <section className={styles.pills} aria-label="Attempts status">
        <ScorePill label="Rotations" value={rotations} />
        <ScorePill label="Par" value={activePar} />
        <ScorePill label="Targets Lit" value={`${litCount}/${totalTargets}`} />
        <ScorePill
          label={mode === 'daily' ? 'Daily Streak' : 'Best'}
          value={mode === 'daily' ? dailyStreak.count : levelRecord ? levelRecord.best : '—'}
        />
      </section>

      <section className={styles.panel} aria-label="Current puzzle">
        <div className={styles.panelHead}>
          <h2 className={styles.panelTitle}>
            {mode === 'daily' ? 'Daily Prism' : `Level ${currentLevelId} · ${currentLevel.name}`}
          </h2>
          <p className={styles.instruction}>
            Tap a frosted mirror or splitter to rotate it 90°. Guide every beam into its matching crystal.
          </p>
          <div className={styles.headActions}>
            <GlassButton icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />} disabled={undoDisabled} onClick={undo}>
              Undo
            </GlassButton>
            <GlassButton icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={requestReset}>
              Reset
            </GlassButton>
            <GlassButton icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />} disabled={solved} onClick={useHint}>
              Hint{hintsUsed > 0 ? ` (${hintsUsed})` : ''}
            </GlassButton>
          </div>
        </div>

        {message ? (
          <p className={styles.message} role="status">{message}</p>
        ) : null}

        {confirm ? (
          <div className={styles.confirmBar} role="alertdialog" aria-label="Confirm discard">
            <span>
              {confirm.kind === 'level'
                ? `Leave Level ${currentLevelId} and discard this attempt?`
                : 'Reset this attempt and lose your rotations?'}
            </span>
            <GlassButton variant="danger" onClick={executeConfirm}>
              {confirm.kind === 'level' ? 'Discard attempt' : 'Reset puzzle'}
            </GlassButton>
            <GlassButton onClick={() => setConfirm(null)}>Keep going</GlassButton>
          </div>
        ) : null}

        <div className={styles.boardStage}>
          <PrismBoard
            grid={grid}
            segments={traceResult.segments}
            litTargets={traceResult.litTargets}
            hintCell={hintCell}
            errorCell={errorCell}
            errorNonce={errorNonce}
            solved={solved}
            onTile={onTile}
          />
          {solved && !overlayDismissed ? (
            <div className={styles.gameOver} role="status">
              <span className={styles.gameOverBadge}>
                <Trophy strokeWidth={1.75} size={15} aria-hidden="true" />
                {perfect ? 'Perfect Par' : hintsUsed > 0 ? 'Solved with Hint' : 'Solved'}
              </span>
              <p className={styles.gameOverTitle}>
                <span className="nums">{rotations}</span> rotations · Par <span className="nums">{activePar}</span>
              </p>
              <p className={styles.gameOverText}>
                {perfect
                  ? 'At or under par with no hint — flawless optics.'
                  : hintsUsed > 0
                    ? `Solved with ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'} — ${mode === 'daily' ? 'streak not counted today' : 'no Perfect Par star this run'}.`
                    : 'Every crystal is lit. Shave rotations toward par for the star.'}
                {mode === 'daily' ? ` Current streak: ${dailyStreak.count}.` : ''}
              </p>
              <div className={styles.gameOverActions}>
                {mode === 'daily' ? (
                  <GlassButton variant="primary" onClick={() => switchMode('levels')}>
                    Play Level Select
                  </GlassButton>
                ) : (
                  <>
                    {currentLevelId < 12 ? (
                      <GlassButton variant="primary" onClick={() => loadLevel(currentLevelId + 1)}>
                        Next Level
                      </GlassButton>
                    ) : null}
                    <GlassButton onClick={() => loadLevel(currentLevelId)}>Replay</GlassButton>
                  </>
                )}
                <GlassButton icon={<Eye strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => setOverlayDismissed(true)}>
                  View board
                </GlassButton>
                <GlassButton icon={<Home strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={onReturnHub}>
                  Return to Hub
                </GlassButton>
              </div>
            </div>
          ) : null}
        </div>

        {solved && overlayDismissed ? (
          <GlassButton icon={<Trophy strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => setOverlayDismissed(false)}>
            Show result
          </GlassButton>
        ) : null}

        <p className={styles.footNote}>
          {mode === 'daily' && dailyResult !== null
            ? <>Official attempt locked for today.</>
            : <>Dotted pivots rotate freely; pinned pieces are fixed scenery. Keys: R reset · U undo · H hint.</>}
        </p>
      </section>
    </main>
  );
}
