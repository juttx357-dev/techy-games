import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import Board from '../components/Board';
import GlassButton from '../components/GlassButton';
import { LESSONS } from '../data/lessons';
import type { Lesson } from '../data/lessons';
import { canMove, gridValues, highestTile, slideBoard } from '../engine/game2048';
import type { Direction, ThemeId, Tile } from '../engine/types';
import { playBump, playMerge, playSlide, playSuccess, playTap } from '../utils/sound';
import { addCompletedLessonId, getCompletedLessonIds } from '../utils/storage';
import styles from './TrainerView.module.css';

function tilesFromPosition(position: number[]): Tile[] {
  const tiles: Tile[] = [];
  let id = 1;
  position.forEach((value, idx) => {
    if (value > 0) {
      tiles.push({ id: id++, row: Math.floor(idx / 4), col: idx % 4, value, isNew: false, justMerged: false });
    }
  });
  return tiles;
}

function evaluateWin(prev: Tile[], next: Tile[], movesMade: number, lesson: Lesson): { won: boolean; message?: string } {
  const wc = lesson.winCondition;
  const grid = gridValues(next, 4);
  switch (wc.type) {
    case 'reach-value': {
      if (highestTile(next) < wc.target) return { won: false };
      if (wc.maxMoves !== undefined && movesMade > wc.maxMoves) {
        return {
          won: false,
          message: `You reached ${wc.target} in ${movesMade} moves — this drill asks for ${wc.maxMoves} or fewer. Reset and tighten the chain.`,
        };
      }
      return { won: true };
    }
    case 'survive-moves': {
      if (movesMade < wc.moves) return { won: false };
      const max = highestTile(next);
      const anchored = next.some((t) => t.value === max && t.row === 3 && t.col === 3);
      return anchored
        ? { won: true }
        : { won: false, message: 'The big tile slipped out of the corner — Reset and keep it locked bottom-right.' };
    }
    case 'row-descending': {
      const row = grid[wc.row] as number[];
      const won = row.length === wc.values.length && row.every((v, i) => v === wc.values[i]);
      return { won };
    }
    case 'fill-row-then-merge': {
      const prevRow = gridValues(prev, 4)[wc.row] as number[];
      const prevFull = prevRow.every((v) => v > 0);
      const nextRow = grid[wc.row] as number[];
      return { won: prevFull && nextRow.some((v) => v >= wc.target) };
    }
  }
}

interface LessonPlayerProps {
  lesson: Lesson;
  theme: ThemeId;
  completed: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onReset: () => void;
  onMarkComplete: (id: string) => void;
}

function LessonPlayer({
  lesson, theme, completed, hasPrevious, hasNext, onPrevious, onNext, onReset, onMarkComplete,
}: LessonPlayerProps) {
  const logicalRef = useRef<Tile[]>(tilesFromPosition(lesson.position));
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mergeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [renderTiles, setRenderTiles] = useState<Tile[]>(logicalRef.current);
  const [movesMade, setMovesMade] = useState(0);
  const movesRef = useRef(0);
  const doneRef = useRef(false);
  const stuckRef = useRef(false);
  const [done, setDone] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [shakeNonce, setShakeNonce] = useState(0);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current !== null) clearTimeout(cleanupTimerRef.current);
      if (mergeTimerRef.current !== null) clearTimeout(mergeTimerRef.current);
    };
  }, []);

  const registerWrong = (message: string): void => {
    setWrongAttempts((n) => n + 1);
    setShakeNonce((n) => n + 1);
    setFeedback(message);
    playBump();
  };

  const attempt = (direction: Direction): void => {
    if (doneRef.current || stuckRef.current) return;
    const wc = lesson.winCondition;
    const forbidden: Direction[] =
      wc.type === 'reach-value' || wc.type === 'survive-moves' ? (wc.forbiddenDirs ?? []) : [];
    if (forbidden.includes(direction)) {
      registerWrong(`“${direction}” is forbidden in this drill — it breaks the pattern. Try another direction.`);
      return;
    }
    const prevLogical = logicalRef.current;
    const result = slideBoard(prevLogical, 4, direction);
    if (!result.moved) {
      registerWrong('That slide changes nothing — try a different direction.');
      return;
    }
    if (cleanupTimerRef.current !== null) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    logicalRef.current = result.logicalTiles;
    const nextMoves = movesRef.current + 1;
    movesRef.current = nextMoves;
    setMovesMade(nextMoves);
    setRenderTiles(result.tiles);
    playSlide();
    if (mergeTimerRef.current !== null) {
      clearTimeout(mergeTimerRef.current);
      mergeTimerRef.current = null;
    }
    if (result.maxMergedValue > 0) {
      mergeTimerRef.current = setTimeout(() => playMerge(result.maxMergedValue), 140);
    }
    cleanupTimerRef.current = setTimeout(() => {
      cleanupTimerRef.current = null;
      setRenderTiles(logicalRef.current);
    }, 140);

    const outcome = evaluateWin(prevLogical, result.logicalTiles, nextMoves, lesson);
    if (outcome.won) {
      doneRef.current = true;
      setDone(true);
      setFeedback('Exactly right — that’s the pattern. Beautifully done.');
      playSuccess();
      onMarkComplete(lesson.id);
      return;
    }
    if (!canMove(result.logicalTiles, 4)) {
      stuckRef.current = true;
      setStuck(true);
      setFeedback('No moves left — this drill is stuck. Reset Lesson and try a different merge order.');
      return;
    }
    if (outcome.message) {
      // Terminal failure (too many moves / anchor slipped): lock the drill
      // so the learner resets instead of continuing from a lost position.
      stuckRef.current = true;
      setStuck(true);
      setWrongAttempts((n) => n + 1);
      playBump();
      setFeedback(outcome.message);
      return;
    }
    if (wc.type === 'survive-moves') {
      setFeedback(`${nextMoves} of ${wc.moves} moves — the big tile is still locked in the corner. Keep going.`);
    } else if (wc.type === 'fill-row-then-merge') {
      const row = gridValues(result.logicalTiles, 4)[wc.row] as number[];
      setFeedback(
        row.every((v) => v > 0)
          ? 'Bottom row full. Now slide sideways to merge.'
          : 'Good — now fill the last gap in the bottom row.',
      );
    } else {
      setFeedback('');
    }
  };

  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const key = e.key.toLowerCase();
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') attemptRef.current('left');
        else if (e.key === 'ArrowRight') attemptRef.current('right');
        else if (e.key === 'ArrowUp') attemptRef.current('up');
        else if (e.key === 'ArrowDown') attemptRef.current('down');
        return;
      }
      if (key === 'w') attemptRef.current('up');
      else if (key === 'a') attemptRef.current('left');
      else if (key === 's') attemptRef.current('down');
      else if (key === 'd') attemptRef.current('right');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showHint = wrongAttempts >= 2 || hintShown;

  return (
    <div className={styles.twoColumn}>
      <div className={styles.boardSide}>
        <Board
          tiles={renderTiles}
          size={4}
          theme={theme}
          shakeNonce={shakeNonce}
          onMove={attempt}
          ariaLabel={`Trainer board. ${lesson.instruction}`}
        />
        <p className={styles.moveCounter} aria-live="polite">
          <span className="nums">{movesMade}</span> moves made{stuck ? ' · stuck — Reset Lesson to retry' : ''}
        </p>
      </div>

      <section className={styles.card} aria-label="Lesson card">
        <p className={styles.kicker}>
          Level {lesson.levelNumber}
          {completed && !done ? ' · Completed' : ''}
        </p>
        <h2 className={styles.lessonTitle}>{lesson.title}</h2>
        <p className={styles.summary}>{lesson.summary}</p>
        <p className={styles.instruction}>{lesson.instruction}</p>

        {feedback ? (
          <p className={`${styles.feedback} ${done ? styles.feedbackGood : ''}`} aria-live="polite">
            {done ? <Check strokeWidth={1.75} size={16} aria-hidden="true" /> : null}
            {feedback}
          </p>
        ) : null}

        {showHint ? (
          <p className={styles.hintBox}>
            <Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />
            <span>{lesson.hint}</span>
          </p>
        ) : null}

        <div className={styles.actions}>
          <GlassButton icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={onReset}>
            Reset Lesson
          </GlassButton>
          <GlassButton
            icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />}
            onClick={() => {
              setHintShown(true);
              playTap();
            }}
          >
            Show Hint
          </GlassButton>
        </div>
        <div className={styles.navActions}>
          <GlassButton icon={<ChevronLeft strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={onPrevious} disabled={!hasPrevious}>
            Previous
          </GlassButton>
          <GlassButton
            variant="primary"
            onClick={onNext}
            disabled={!hasNext}
            icon={<ChevronRight strokeWidth={1.75} size={16} aria-hidden="true" />}
          >
            Next Level
          </GlassButton>
        </div>
      </section>
    </div>
  );
}

export default function TrainerView({ theme }: { theme: ThemeId }) {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(() => getCompletedLessonIds());
  const [resetNonce, setResetNonce] = useState(0);

  const lesson = LESSONS[lessonIndex] ?? (LESSONS[0] as Lesson);

  const jumpToLevel = (levelNumber: number): void => {
    const idx = LESSONS.findIndex((l) => l.levelNumber === levelNumber);
    if (idx >= 0) {
      setLessonIndex(idx);
      setResetNonce((n) => n + 1);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <span className={styles.eyebrow}>
          <BookOpen strokeWidth={1.75} size={15} aria-hidden="true" /> Strategy Guide &amp; Trainer
        </span>
        <h1 className={styles.pageTitle}>Learn the patterns that win.</h1>
        <p className={styles.pageSub}>
          {completedIds.length} of {LESSONS.length} drills complete. Trainer boards never spawn new
          tiles — every drill is a fixed puzzle about direction, order and discipline.
        </p>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={LESSONS.length}
          aria-valuenow={completedIds.length}
          aria-label="Trainer progress"
        >
          <span
            className={styles.progressFill}
            style={{ width: `${LESSONS.length === 0 ? 0 : (completedIds.length / LESSONS.length) * 100}%` }}
          />
        </div>
      </div>

      <div className={styles.levelGrid} role="group" aria-label="Choose a level">
        {LESSONS.map((l, idx) => (
          <button
            key={l.id}
            type="button"
            className={`${styles.levelBtn} ${lesson.levelNumber === l.levelNumber ? styles.levelActive : ''}`}
            aria-pressed={lesson.levelNumber === l.levelNumber}
            aria-label={`Level ${l.levelNumber}: ${l.title}${completedIds.includes(l.id) ? ', completed' : ''}`}
            onClick={() => jumpToLevel(l.levelNumber)}
          >
            <span className={styles.levelNumber}>
              {completedIds.includes(l.id) ? (
                <Check strokeWidth={1.75} size={15} aria-hidden="true" className={styles.levelCheck} />
              ) : (
                idx + 1
              )}
            </span>
            <span className={styles.levelName}>{l.title}</span>
          </button>
        ))}
      </div>

      <LessonPlayer
        key={`${lesson.id}-${resetNonce}`}
        lesson={lesson}
        theme={theme}
        completed={completedIds.includes(lesson.id)}
        hasPrevious={lessonIndex > 0}
        hasNext={lessonIndex < LESSONS.length - 1}
        onPrevious={() => setLessonIndex((i) => Math.max(0, i - 1))}
        onNext={() => setLessonIndex((i) => Math.min(LESSONS.length - 1, i + 1))}
        onReset={() => setResetNonce((n) => n + 1)}
        onMarkComplete={(id) => setCompletedIds(addCompletedLessonId(id))}
      />
    </main>
  );
}
