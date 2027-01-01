import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Crosshair, Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { LESSONS, LESSON_IDS } from '../data/lessons';
import PrismBoard from '../components/PrismBoard';
import GlassButton from '../components/GlassButton';
import type { Grid, Lesson } from '../engine/types';
import { cloneGrid, isRotatable, orientationsOf, rotatableKeys, rotateTile, trace } from '../engine/rayTracer';
import { getCompletedLessons, setCompletedLessons } from '../utils/storage';
import { playInvalid, playPing, playRotate, playTap, playVictory } from '../utils/sound';
import styles from './TrainerView.module.css';

interface Snapshot {
  grid: Grid;
  rotations: number;
}

function flipsFrom(grid: Grid, start: Record<string, number>): number {
  const current = orientationsOf(grid);
  return rotatableKeys(grid).filter((key) => current[key] !== start[key]).length;
}

export default function TrainerView() {
  const [completed, setCompleted] = useState<string[]>(() => getCompletedLessons().filter((id) => LESSON_IDS.includes(id)));
  const [activeId, setActiveId] = useState<string>(LESSONS[0]?.id ?? '');
  const [grid, setGrid] = useState<Grid>(() => {
    const first = LESSONS[0];
    return first ? cloneGrid(first.grid) : [];
  });
  const [past, setPast] = useState<Snapshot[]>([]);
  const [rotations, setRotations] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorCell, setErrorCell] = useState<[number, number] | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);
  const startRef = useRef<Record<string, number>>(LESSONS[0] ? orientationsOf(LESSONS[0].grid) : {});

  const active = useMemo<Lesson | undefined>(() => LESSONS.find((lesson) => lesson.id === activeId) ?? LESSONS[0], [activeId]);
  const traceResult = useMemo(() => trace(grid), [grid]);
  const solved = traceResult.won;

  const loadLesson = useCallback((id: string) => {
    const lesson = LESSONS.find((entry) => entry.id === id);
    if (!lesson) return;
    startRef.current = orientationsOf(lesson.grid);
    setActiveId(id);
    setGrid(cloneGrid(lesson.grid));
    setPast([]);
    setRotations(0);
    setShowHint(false);
    setFeedback(null);
    setErrorCell(null);
    playTap();
  }, []);

  const onTile = useCallback((r: number, c: number) => {
    if (!active || solved) return;
    const tile = grid[r]?.[c];
    if (!tile) return;
    if (!isRotatable(tile)) {
      playInvalid();
      setErrorCell([r, c]);
      setErrorNonce((n) => n + 1);
      return;
    }
    const beforeLit = traceResult.litTargets.size;
    const next = rotateTile(grid, r, c);
    if (next === grid) {
      playInvalid();
      setErrorCell([r, c]);
      setErrorNonce((n) => n + 1);
      return;
    }
    const rotNext = flipsFrom(next, startRef.current);
    setPast((current) => [...current, { grid, rotations }]);
    setGrid(next);
    setRotations(rotNext);
    setErrorCell(null);
    playRotate();
    const nextTrace = trace(next);
    if (nextTrace.won) {
      playVictory();
      setFeedback(null);
      setCompleted((current) => {
        if (current.includes(active.id)) return current;
        const updated = [...current, active.id];
        setCompletedLessons(updated);
        return updated;
      });
    } else if (nextTrace.litTargets.size > beforeLit) {
      playPing(nextTrace.litTargets.size);
      setFeedback(null);
    } else if (nextTrace.litTargets.size < beforeLit) {
      setFeedback('A crystal went dark — that rotation moved the beam away.');
    } else {
      setFeedback(null);
    }
  }, [active, solved, grid, rotations, traceResult.litTargets.size]);

  const undo = useCallback(() => {
    const last = past[past.length - 1];
    if (!last) return;
    setGrid(last.grid);
    setRotations(last.rotations);
    setPast(past.slice(0, -1));
    setFeedback(null);
    playTap();
  }, [past]);

  const nextLesson = LESSONS.find((lesson) => lesson.id !== active?.id && !completed.includes(lesson.id))
    ?? LESSONS.find((lesson) => lesson.id !== active?.id);

  if (!active) return null;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Optics Guide &amp; Trainer</h1>
        <p className={styles.subtitle}>
          Four short drills in real optics. Completed:{' '}
          <span className="nums">{completed.length} of {LESSONS.length}</span>.
        </p>
      </header>

      <section className={styles.lessonList} aria-label="Drills">
        {LESSONS.map((lesson, index) => {
          const isDone = completed.includes(lesson.id);
          const isActive = lesson.id === active.id;
          return (
            <button
              key={lesson.id}
              type="button"
              className={`${styles.lessonCard} ${isActive ? styles.lessonActive : ''}`}
              onClick={() => loadLesson(lesson.id)}
              aria-current={isActive ? 'true' : undefined}
            >
              <span className={styles.lessonTop}>
                <span className={styles.lessonNum} aria-hidden="true">{index + 1}</span>
                {isDone ? (
                  <span className={styles.check} aria-label="Completed">
                    <Check strokeWidth={1.75} size={15} aria-hidden="true" />
                  </span>
                ) : null}
              </span>
              <span className={styles.lessonTitle}>{lesson.title}</span>
              <span className={styles.lessonSub}>{lesson.subtitle}</span>
            </button>
          );
        })}
      </section>

      <section className={styles.layout}>
        <div className={styles.boardPanel}>
          <PrismBoard
            grid={grid}
            segments={traceResult.segments}
            litTargets={traceResult.litTargets}
            hintCell={null}
            errorCell={errorCell}
            errorNonce={errorNonce}
            solved={solved}
            onTile={onTile}
          />
          <p className={styles.boardNote}>
            Targets lit: <span className="nums">{traceResult.litTargets.size}</span> · Rotations:{' '}
            <span className="nums">{rotations}</span> · Par <span className="nums">{active.par}</span>
          </p>
        </div>

        <aside className={styles.panel} aria-label={`Drill: ${active.title}`}>
          <span className={styles.kicker}>{active.subtitle}</span>
          <h2 className={styles.panelTitle}>{active.title}</h2>
          <p className={styles.panelIntro}>{active.intro}</p>

          <div className={styles.goal}>
            <Crosshair strokeWidth={1.75} size={16} aria-hidden="true" />
            <span><strong>Goal:</strong> light every crystal in at most par rotations.</span>
          </div>

          {!solved && !showHint ? (
            <GlassButton icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => { setShowHint(true); playTap(); }}>
              Show hint
            </GlassButton>
          ) : null}
          {!solved && showHint ? (
            <p className={styles.hintText}><strong>Hint:</strong> {active.hint}</p>
          ) : null}

          {feedback && !solved ? (
            <p className={styles.feedback} role="alert">{feedback}</p>
          ) : null}

          {solved ? (
            <div className={styles.success} role="status">
              <span className={styles.successBadge}>
                <Check strokeWidth={1.75} size={15} aria-hidden="true" /> Drill complete
              </span>
              <p className={styles.successText}>{active.successText}</p>
              {rotations > active.par ? (
                <p className={styles.successText}>
                  Solved in <span className="nums">{rotations}</span> rotations — par is{' '}
                  <span className="nums">{active.par}</span>. Restart to chase it cleanly.
                </p>
              ) : null}
              {nextLesson ? (
                <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => loadLesson(nextLesson.id)}>
                  Next drill: {nextLesson.title}
                </GlassButton>
              ) : null}
            </div>
          ) : null}

          <div className={styles.panelActions}>
            <GlassButton icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />} disabled={past.length === 0} onClick={undo}>
              Undo
            </GlassButton>
            <GlassButton icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => loadLesson(active.id)}>
              Restart drill
            </GlassButton>
          </div>
        </aside>
      </section>
    </main>
  );
}
