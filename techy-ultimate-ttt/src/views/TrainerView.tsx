import { useCallback, useMemo, useState } from 'react';
import { ArrowRight, Check, Crosshair, RotateCcw } from 'lucide-react';
import { LESSONS, LESSON_IDS } from '../data/lessons';
import type { Lesson } from '../data/lessons';
import ClassicBoard from '../components/ClassicBoard';
import GlassButton from '../components/GlassButton';
import type { GameState } from '../engine/types';
import { applyMove, isLegalMove, opponent, satisfiesDrillGoal, stateFromLayout, winningMoves } from '../engine/ticTacToe';
import { getCompletedLessons, setCompletedLessons } from '../utils/storage';
import { playInvalid, playMiniWin, playTap, playVictory } from '../utils/sound';
import styles from './TrainerView.module.css';

function goalText(lesson: Lesson, state: GameState): string {
  const goal = lesson.goal;
  switch (goal.type) {
    case 'exact-move':
      return `Play cell ${goal.cell + 1}`;
    case 'winning-move':
      return 'Complete three in a row this move';
    case 'blocking-move': {
      const threats = winningMoves(state.cells, opponent(state.nextTurn));
      const threat = threats[0];
      return threat !== undefined ? `Block the threat at cell ${threat + 1}` : 'Block the threat';
    }
    default:
      return '';
  }
}

function goalName(lesson: Lesson): string {
  switch (lesson.goal.type) {
    case 'exact-move': return 'Exact move';
    case 'winning-move': return 'Win this move';
    case 'blocking-move': return 'Block the threat';
    default: return 'Drill';
  }
}

export default function TrainerView() {
  const [completed, setCompleted] = useState<string[]>(() => getCompletedLessons().filter((id) => LESSON_IDS.includes(id)));
  const [activeId, setActiveId] = useState<string>(LESSONS[0]?.id ?? '');
  const [drillState, setDrillState] = useState<GameState>(() => {
    const first = LESSONS[0];
    return first ? stateFromLayout(first.setup.cells, first.setup.nextTurn) : stateFromLayout('.........', 'X');
  });
  const [solved, setSolved] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorCell, setErrorCell] = useState<number | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);

  const active = useMemo(() => LESSONS.find((lesson) => lesson.id === activeId) ?? LESSONS[0], [activeId]);

  const loadLesson = useCallback((id: string) => {
    const lesson = LESSONS.find((entry) => entry.id === id);
    if (!lesson) return;
    setActiveId(id);
    setDrillState(stateFromLayout(lesson.setup.cells, lesson.setup.nextTurn));
    setSolved(false);
    setFeedback(null);
    setErrorCell(null);
    playTap();
  }, []);

  const onCell = useCallback((cell: number) => {
    if (!active || solved) return;
    if (!isLegalMove(drillState, cell)) {
      playInvalid();
      setErrorCell(cell);
      setErrorNonce((n) => n + 1);
      setFeedback('That cell is already taken — pick an empty square.');
      return;
    }
    if (!satisfiesDrillGoal(drillState, cell, active.goal)) {
      playInvalid();
      setErrorCell(cell);
      setErrorNonce((n) => n + 1);
      setFeedback(active.hint);
      return;
    }
    const next = applyMove(drillState, cell);
    if (!next) return;
    setDrillState(next);
    setFeedback(null);
    setSolved(true);
    if (next.winner !== null) playVictory();
    else playMiniWin();
    setCompleted((current) => {
      if (current.includes(active.id)) return current;
      const updated = [...current, active.id];
      setCompletedLessons(updated);
      return updated;
    });
  }, [active, solved, drillState]);

  const nextLesson = LESSONS.find((lesson) => lesson.id !== active?.id && !completed.includes(lesson.id))
    ?? LESSONS.find((lesson) => lesson.id !== active?.id);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Guide &amp; Trainer</h1>
        <p className={styles.subtitle}>
          Five deterministic drills for the classic game. Completed:{' '}
          <span className="nums">{completed.length} of {LESSONS.length}</span>.
        </p>
      </header>

      <section className={styles.lessonList} aria-label="Drills">
        {LESSONS.map((lesson, index) => {
          const isDone = completed.includes(lesson.id);
          const isActive = lesson.id === active?.id;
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
              <span className={styles.lessonSub}>{goalName(lesson)}</span>
            </button>
          );
        })}
      </section>

      {active ? (
        <section className={styles.layout}>
          <div className={styles.boardPanel}>
            <ClassicBoard state={drillState} disabledAll={solved} errorCell={errorCell} errorNonce={errorNonce} onCell={onCell} />
            <p className={styles.boardNote}>
              {drillState.winner !== null
                ? drillState.winner === 'D' ? 'Drawn board.' : `${drillState.winner} has three in a row.`
                : `${drillState.nextTurn} to move — find the goal move.`}
            </p>
          </div>

          <aside className={styles.panel} aria-label={`Drill: ${active.title}`}>
            <span className={styles.kicker}>{active.subtitle}</span>
            <h2 className={styles.panelTitle}>{active.title}</h2>
            <p className={styles.panelIntro}>{active.intro}</p>

            <div className={styles.goal}>
              <Crosshair strokeWidth={1.75} size={16} aria-hidden="true" />
              <span><strong>Goal:</strong> {goalText(active, drillState)}</span>
            </div>

            {feedback && !solved ? (
              <p className={styles.feedback} role="alert">{feedback}</p>
            ) : null}

            {solved ? (
              <div className={styles.success} role="status">
                <span className={styles.successBadge}>
                  <Check strokeWidth={1.75} size={15} aria-hidden="true" /> Drill complete
                </span>
                <p className={styles.successText}>{active.successText}</p>
                {nextLesson ? (
                  <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => loadLesson(nextLesson.id)}>
                    Next drill: {nextLesson.title}
                  </GlassButton>
                ) : null}
              </div>
            ) : null}

            <div className={styles.panelActions}>
              <GlassButton icon={<RotateCcw strokeWidth={1.75} size={15} aria-hidden="true" />} onClick={() => loadLesson(active.id)}>
                Restart drill
              </GlassButton>
            </div>
          </aside>
        </section>
      ) : null}
    </main>
  );
}
