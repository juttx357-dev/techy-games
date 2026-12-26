import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Flag,
  Infinity as InfinityIcon,
  Lightbulb,
  Undo2,
} from 'lucide-react';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import Ladder from '../components/Ladder';
import Keyboard from '../components/Keyboard';
import type { ActiveRun, Difficulty, GeneratedLevel, Mode } from '../engine/types';
import {
  bfsDistances,
  canonicalPair,
  dailyLevel,
  generateLevel,
  hintNext,
  isWord,
  shortestPath,
  validateStep,
} from '../engine/wordGraph';
import { Mulberry32, todayUtcDate } from '../engine/prng';
import type { DailyRecord, DailyResult, Progress } from '../utils/storage';
import {
  getDaily,
  getEndlessRun,
  getLastDifficulty,
  getLastMode,
  getProgress,
  setDaily,
  setEndlessRun,
  setLastDifficulty,
  setLastMode,
  setProgress as saveProgress,
} from '../utils/storage';
import { playClick, playInvalid, playLock, playSolve, playTap } from '../utils/sound';
import styles from './GameView.module.css';

const EMPTY_TILES: string[] = ['', '', '', ''];

interface GameViewProps {
  onReturnHub: () => void;
}

function freshRun(level: GeneratedLevel): ActiveRun {
  return {
    start: level.start,
    target: level.target,
    par: level.par,
    ladder: [level.start],
    tiles: [...EMPTY_TILES],
    cursor: 0,
    hintsUsed: 0,
    status: 'playing',
    revealedPath: null,
  };
}

function randomRng(): Mulberry32 {
  return new Mulberry32((Math.random() * 4294967296) >>> 0);
}

function addUnique(list: string[], value: string): string[] {
  return list.includes(value) ? list : [...list, value];
}

function loadOrCreateDailyRecord(): DailyRecord {
  const today = todayUtcDate();
  const stored = getDaily();
  if (stored && stored.date === today && stored.run) return stored;
  const record: DailyRecord = { date: today, run: freshRun(dailyLevel(today)), result: null };
  setDaily(record);
  return record;
}

function validStoredRun(run: ActiveRun | null): run is ActiveRun {
  return Boolean(run && isWord(run.start) && isWord(run.target) && Array.isArray(run.ladder) && run.ladder.length > 0);
}

function generateEndless(progress: Progress, difficulty: Difficulty): GeneratedLevel | null {
  return generateLevel({
    difficulty,
    rng: randomRng(),
    excludePairs: new Set(progress.playedByDifficulty[difficulty]),
  });
}

function formatCountdown(): string {
  const now = new Date();
  const nextUtcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const remainingMs = Math.max(0, nextUtcMidnight - now.getTime());
  const totalSeconds = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

const DIFFICULTIES: Array<{ id: Difficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

export default function GameView({ onReturnHub }: GameViewProps) {
  const [initial] = useState(() => {
    const progress = getProgress();
    const difficulty = getLastDifficulty();
    const dailyRecord = loadOrCreateDailyRecord();
    const storedEndless = getEndlessRun();
    let endlessRun: ActiveRun;
    if (validStoredRun(storedEndless)) {
      endlessRun = storedEndless;
    } else {
      const level = generateEndless(progress, difficulty) ?? dailyLevel(todayUtcDate());
      endlessRun = freshRun(level);
    }
    const mode = getLastMode();
    const run = mode === 'daily' ? (dailyRecord.run ?? freshRun(dailyLevel(dailyRecord.date))) : endlessRun;
    return { progress, difficulty, dailyRecord, endlessRun, mode, run };
  });

  const [mode, setMode] = useState<Mode>(initial.mode);
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty);
  const [progress, setProgressState] = useState<Progress>(initial.progress);
  const [run, setRun] = useState<ActiveRun>(initial.run);
  const [dailyDate, setDailyDate] = useState<string>(initial.dailyRecord.date);
  const [dailyResult, setDailyResult] = useState<DailyResult | null>(initial.dailyRecord.result);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [countdown, setCountdown] = useState<string>(() => formatCountdown());

  const steps = Math.max(0, run.ladder.length - 1);
  const exactPar = steps <= run.par && run.hintsUsed === 0;
  const playing = run.status === 'playing';

  useEffect(() => {
    const timer = window.setInterval(() => setCountdown(formatCountdown()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (mode === 'endless') {
      setEndlessRun(run);
    } else {
      setDaily({ date: dailyDate, run, result: dailyResult });
    }
  }, [mode, run, dailyDate, dailyResult]);

  const persistProgress = useCallback((next: Progress) => {
    setProgressState(next);
    saveProgress(next);
  }, []);

  const markPlayed = useCallback((pair: string, playedDifficulty: Difficulty, base: Progress): Progress => {
    return {
      ...base,
      playedPairs: addUnique(base.playedPairs, pair),
      playedByDifficulty: {
        ...base.playedByDifficulty,
        [playedDifficulty]: addUnique(base.playedByDifficulty[playedDifficulty], pair),
      },
    };
  }, []);

  const recordDifficulty: Difficulty = mode === 'daily' ? 'medium' : difficulty;

  const commitStep = useCallback((candidate: string, byHint: boolean) => {
    if (run.status !== 'playing') return;
    const hintsUsed = run.hintsUsed + (byHint ? 1 : 0);
    const nextLadder = [...run.ladder, candidate];
    const nextSteps = nextLadder.length - 1;
    const base: ActiveRun = {
      ...run,
      ladder: nextLadder,
      tiles: [...EMPTY_TILES],
      cursor: 0,
      hintsUsed,
      status: 'playing',
    };

    if (candidate !== run.target) {
      const distToTarget = bfsDistances(run.target).get(candidate) ?? 0;
      const ratio = run.par > 0 ? Math.max(0, Math.min(1, 1 - distToTarget / run.par)) : 1;
      playLock(ratio);
      setRun(base);
      setError(null);
      setCopied(false);
      return;
    }

    const solvedRun: ActiveRun = { ...base, status: 'solved' };
    setRun(solvedRun);
    setError(null);
    setCopied(false);
    playSolve();

    const isExact = nextSteps <= run.par && hintsUsed === 0;
    const newStreak = isExact ? currentStreak + 1 : 0;
    setCurrentStreak(newStreak);
    const pair = canonicalPair(run.start, run.target);
    const withPlayed = markPlayed(pair, recordDifficulty, progress);
    persistProgress({
      ...withPlayed,
      solvedCount: progress.solvedCount + 1,
      bestParStreak: Math.max(progress.bestParStreak, newStreak),
    });

    if (mode === 'daily') {
      setDailyResult({ outcome: 'solved', steps: nextSteps, hintsUsed, exactPar: isExact });
    }
    setNotice(isExact ? 'Exact Par — flawless ladder.' : hintsUsed > 0 ? 'Solved with Hint' : null);
  }, [run, currentStreak, progress, recordDifficulty, mode, markPlayed, persistProgress]);

  const submit = useCallback(() => {
    if (run.status !== 'playing') return;
    const candidate = run.tiles.join('');
    if (run.tiles.some((t) => t === '')) {
      setError('Fill all 4 tiles');
      setErrorNonce((n) => n + 1);
      playInvalid();
      return;
    }
    const previous = run.ladder[run.ladder.length - 1] as string;
    const problem = validateStep(previous, candidate, new Set(run.ladder));
    if (problem) {
      const message = problem === 'duplicate'
        ? 'Already used in this ladder'
        : problem === 'not-word'
          ? 'Not in word list'
          : 'Change exactly 1 letter';
      setError(message);
      setErrorNonce((n) => n + 1);
      playInvalid();
      return;
    }
    commitStep(candidate, false);
  }, [run, commitStep]);

  const typeLetter = useCallback((letter: string) => {
    if (run.status !== 'playing') return;
    playClick();
    setRun((current) => {
      if (current.status !== 'playing') return current;
      const tiles = [...current.tiles];
      tiles[current.cursor] = letter;
      return { ...current, tiles, cursor: Math.min(3, current.cursor + 1) };
    });
    setError(null);
  }, [run.status]);

  const backspace = useCallback(() => {
    if (run.status !== 'playing') return;
    playTap();
    setRun((current) => {
      if (current.status !== 'playing') return current;
      const tiles = [...current.tiles];
      if (tiles[current.cursor]) {
        tiles[current.cursor] = '';
        return { ...current, tiles };
      }
      if (current.cursor > 0) {
        tiles[current.cursor - 1] = '';
        return { ...current, tiles, cursor: current.cursor - 1 };
      }
      return current;
    });
  }, [run.status]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[a-zA-Z]$/.test(event.key)) {
        typeLetter(event.key.toUpperCase());
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        backspace();
      } else if (event.key === 'Enter') {
        submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typeLetter, backspace, submit]);

  const undo = useCallback(() => {
    if (run.status !== 'playing' || run.ladder.length <= 1) return;
    playTap();
    setRun((current) => ({
      ...current,
      ladder: current.ladder.slice(0, -1),
      tiles: [...EMPTY_TILES],
      cursor: 0,
    }));
    setError(null);
  }, [run.status, run.ladder.length]);

  const hint = useCallback(() => {
    if (run.status !== 'playing') return;
    const current = run.ladder[run.ladder.length - 1] as string;
    const next = hintNext(current, run.target, new Set(run.ladder));
    if (!next) {
      setNotice('No hint available from here.');
      playInvalid();
      return;
    }
    setNotice('Solved with Hint rules apply — Exact Par badge disabled.');
    commitStep(next, true);
  }, [run, commitStep]);

  const giveUp = useCallback(() => {
    if (run.status !== 'playing') return;
    const path = run.revealedPath ?? shortestPath(run.start, run.target) ?? [...run.ladder];
    setRun({ ...run, status: 'gaveup', revealedPath: path, tiles: [...EMPTY_TILES], cursor: 0 });
    setError(null);
    setCopied(false);
    setCurrentStreak(0);
    playTap();
    const pair = canonicalPair(run.start, run.target);
    persistProgress(markPlayed(pair, recordDifficulty, progress));
    if (mode === 'daily') {
      setDailyResult({ outcome: 'gaveup', steps: Math.max(0, run.ladder.length - 1), hintsUsed: run.hintsUsed, exactPar: false });
    }
    setNotice('Path revealed. The pair is marked played so it will not repeat.');
  }, [run, recordDifficulty, progress, mode, markPlayed, persistProgress]);

  const startNextEndless = useCallback((targetDifficulty: Difficulty, baseProgress: Progress, showExhaustionNotice: boolean) => {
    let working = baseProgress;
    let level = generateLevel({
      difficulty: targetDifficulty,
      rng: randomRng(),
      excludePairs: new Set(working.playedByDifficulty[targetDifficulty]),
    });
    if (!level) {
      working = {
        ...working,
        playedByDifficulty: { ...working.playedByDifficulty, [targetDifficulty]: [] },
      };
      persistProgress(working);
      if (showExhaustionNotice) setNotice('All unique pairs played — shuffling fresh set');
      level = generateLevel({ difficulty: targetDifficulty, rng: randomRng(), excludePairs: new Set<string>() });
    }
    if (!level) level = dailyLevel(todayUtcDate());
    setRun(freshRun(level));
    setError(null);
    setCopied(false);
    return working;
  }, [persistProgress]);

  const nextNewLevel = useCallback(() => {
    playTap();
    let base = progress;
    if (run.status === 'playing') {
      base = markPlayed(canonicalPair(run.start, run.target), difficulty, progress);
      persistProgress(base);
    }
    setNotice(null);
    startNextEndless(difficulty, base, true);
  }, [progress, run, difficulty, markPlayed, persistProgress, startNextEndless]);

  const changeDifficulty = useCallback((next: Difficulty) => {
    if (next === difficulty || mode !== 'endless') return;
    playTap();
    setDifficulty(next);
    setLastDifficulty(next);
    let base = progress;
    if (run.status === 'playing') {
      base = markPlayed(canonicalPair(run.start, run.target), difficulty, progress);
      persistProgress(base);
    }
    setNotice(null);
    startNextEndless(next, base, true);
  }, [difficulty, mode, progress, run, markPlayed, persistProgress, startNextEndless]);

  const switchMode = useCallback((nextMode: Mode) => {
    if (nextMode === mode) return;
    playTap();
    setLastMode(nextMode);
    setError(null);
    setNotice(null);
    setCopied(false);
    setErrorNonce(0);
    if (nextMode === 'daily') {
      const record = loadOrCreateDailyRecord();
      setDailyDate(record.date);
      setDailyResult(record.result);
      setRun(record.run ?? freshRun(dailyLevel(record.date)));
    } else {
      const stored = getEndlessRun();
      if (validStoredRun(stored)) {
        setRun(stored);
      } else {
        const level = generateEndless(progress, difficulty) ?? dailyLevel(todayUtcDate());
        setRun(freshRun(level));
      }
    }
    setMode(nextMode);
  }, [mode, progress, difficulty]);

  const shareText = useMemo(() => {
    const suffix = run.status === 'solved' && exactPar ? ' · Exact Par' : '';
    if (mode === 'daily') {
      const outcome = run.status === 'gaveup' ? ' · Revealed' : '';
      return `Techy WordMorph Daily #${dailyDate} · ${steps}/${run.par} Par${suffix}${outcome}`;
    }
    return `Techy WordMorph · ${run.start}→${run.target} · ${steps}/${run.par} Par${suffix}`;
  }, [mode, dailyDate, steps, run.par, run.start, run.target, run.status, exactPar]);

  const copyShare = useCallback(() => {
    const done = () => {
      setCopied(true);
      playTap();
    };
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareText).then(done).catch(() => setNotice('Copy failed — select the share text manually.'));
      } else {
        setNotice('Copy failed — select the share text manually.');
      }
    } catch {
      setNotice('Copy failed — select the share text manually.');
    }
  }, [shareText]);

  const badgeLabel = run.status === 'solved'
    ? exactPar ? 'Exact Par' : run.hintsUsed > 0 ? 'Solved with Hint' : 'Solved'
    : null;

  const showDailyLocked = mode === 'daily' && dailyResult !== null && run.status !== 'playing';

  return (
    <main className={styles.page}>
      <section className={styles.controlsCard} aria-label="Mode and difficulty">
        <div className={styles.segmented} role="group" aria-label="Play mode">
          <GlassButton
            variant={mode === 'endless' ? 'primary' : 'secondary'}
            icon={<InfinityIcon strokeWidth={1.75} size={16} aria-hidden="true" />}
            aria-pressed={mode === 'endless'}
            onClick={() => switchMode('endless')}
          >
            Endless
          </GlassButton>
          <GlassButton
            variant={mode === 'daily' ? 'primary' : 'secondary'}
            icon={<CalendarDays strokeWidth={1.75} size={16} aria-hidden="true" />}
            aria-pressed={mode === 'daily'}
            onClick={() => switchMode('daily')}
          >
            Daily Morph
          </GlassButton>
        </div>

        {mode === 'endless' ? (
          <div className={styles.segmented} role="group" aria-label="Difficulty">
            {DIFFICULTIES.map((entry) => (
              <GlassButton
                key={entry.id}
                variant={difficulty === entry.id ? 'primary' : 'secondary'}
                aria-pressed={difficulty === entry.id}
                onClick={() => changeDifficulty(entry.id)}
              >
                {entry.label}
              </GlassButton>
            ))}
          </div>
        ) : (
          <p className={styles.dailyMeta}>
            Daily Morph · <span className="nums">{dailyDate}</span> · new puzzle in{' '}
            <span className="nums">{countdown}</span> (UTC)
          </p>
        )}

        <GlassButton variant="ghost" onClick={onReturnHub}>Back to Hub</GlassButton>
      </section>

      <section className={styles.pills} aria-label="Score">
        <ScorePill label="Solved" value={progress.solvedCount} />
        <ScorePill label="Best Par Streak" value={progress.bestParStreak} />
        <ScorePill label="Steps" value={steps} />
        <ScorePill label="Par" value={run.par} />
      </section>

      <section className={styles.panel} aria-label="Current ladder">
        <div className={styles.targetRow}>
          <div className={styles.wordPair}>
            <span className={styles.bigWord}>{run.start}</span>
            <span className={styles.arrow} aria-hidden="true">→</span>
            <span className={`${styles.bigWord} ${styles.targetWord}`}>{run.target}</span>
          </div>
          <span className={styles.parBadge}>
            Par <span className="nums">{run.par}</span>
          </span>
        </div>
        <p className={styles.instruction}>
          Morph <strong>{run.start}</strong> into <strong>{run.target}</strong> — change exactly one letter per rung,
          every rung must be a real word, and no rung may repeat.
        </p>

        <Ladder
          ladder={run.ladder}
          tiles={run.tiles}
          cursor={run.cursor}
          errorNonce={errorNonce}
          disabled={!playing}
          onTile={(index) => {
            if (!playing) return;
            playTap();
            setRun((current) => ({ ...current, cursor: index }));
          }}
        />

        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        {notice ? <p className={styles.notice} role="status">{notice}</p> : null}

        {playing ? (
          <div className={styles.actions}>
            <GlassButton icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />} disabled={run.ladder.length <= 1} onClick={undo}>
              Undo Step
            </GlassButton>
            <GlassButton icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={hint}>
              Hint
            </GlassButton>
            <GlassButton variant="danger" icon={<Flag strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={giveUp}>
              Give Up / Reveal Path
            </GlassButton>
            <GlassButton variant="primary" onClick={submit}>Submit Rung</GlassButton>
          </div>
        ) : null}

        {run.status === 'solved' ? (
          <div className={styles.victory} role="status">
            <span className={styles.badge}>{badgeLabel}</span>
            <p className={styles.victoryTitle}>
              {run.start} → {run.target} morphed in <span className="nums">{steps}</span> steps (Par <span className="nums">{run.par}</span>)
            </p>
            <p className={styles.victoryText}>
              {exactPar
                ? 'Exact Par: solved at or under par with no hints. Your streak grows.'
                : run.hintsUsed > 0
                  ? 'Solved with Hint — the Exact Par badge needs a clean run.'
                  : 'Solved. Beat par next time for an Exact Par badge.'}
            </p>
            <p className={styles.shareText} aria-label="Share text preview">{shareText}</p>
            <div className={styles.victoryActions}>
              <GlassButton
                icon={copied ? <Check strokeWidth={1.75} size={16} aria-hidden="true" /> : <Copy strokeWidth={1.75} size={16} aria-hidden="true" />}
                onClick={copyShare}
              >
                {copied ? 'Copied' : 'Copy Share Text'}
              </GlassButton>
              {mode === 'endless' ? (
                <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={nextNewLevel}>
                  Next New Level
                </GlassButton>
              ) : (
                <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => switchMode('endless')}>
                  Play New Endless Level
                </GlassButton>
              )}
            </div>
          </div>
        ) : null}

        {run.status === 'gaveup' ? (
          <div className={styles.reveal} role="status">
            <span className={styles.revealBadge}>Path Revealed</span>
            <p className={styles.victoryTitle}>Shortest path: {(run.revealedPath ?? []).join(' → ')}</p>
            <p className={styles.victoryText}>Par was <span className="nums">{run.par}</span>. This pair is marked played so it will not repeat.</p>
            <div className={styles.victoryActions}>
              {mode === 'endless' ? (
                <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={nextNewLevel}>
                  Next New Level
                </GlassButton>
              ) : (
                <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => switchMode('endless')}>
                  Play New Endless Level
                </GlassButton>
              )}
            </div>
          </div>
        ) : null}

        {showDailyLocked && run.status === 'playing' ? (
          <p className={styles.notice} role="status">Today’s Daily Morph is locked. New puzzle in <span className="nums">{countdown}</span> UTC.</p>
        ) : null}
      </section>

      <Keyboard disabled={!playing} onLetter={typeLetter} onBackspace={backspace} onEnter={submit} />
      <p className={styles.physicalHint}>Physical keyboard works too — type letters, Backspace, and Enter to lock a rung.</p>
    </main>
  );
}
