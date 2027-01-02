import { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Crosshair, RotateCcw } from 'lucide-react';
import { LESSONS, LESSON_IDS } from '../data/lessons';
import type { Lesson } from '../data/lessons';
import GravityBoard from '../components/GravityBoard';
import GlassButton from '../components/GlassButton';
import type { GameState, Move } from '../engine/types';
import { applyMove, canApply, satisfiesWinCondition, stateFromLayout, winningMovesFor } from '../engine/gravityFour';
import { getCompletedLessons, setCompletedLessons } from '../utils/storage';
import { playDrop, playInvalid, playPop, playTap, playVictory } from '../utils/sound';
import styles from './TrainerView.module.css';

function goalText(lesson: Lesson, state: GameState): string {
  const goal = lesson.goal;
  switch (goal.type) {
    case 'exact-move':
      return goal.move.kind === 'drop' ? `Drop in column ${goal.move.col + 1}` : `Pop column ${goal.move.col + 1}`;
    case 'win-in-one': {
      const wins = winningMovesFor(state, state.nextTurn);
      const first = wins[0];
      return first ? `Win now: ${first.kind} column ${first.col + 1}` : 'Win this move';
    }
    case 'block-threat': {
      const foe = state.nextTurn === 1 ? 2 : 1;
      const threats = winningMovesFor(state, foe as 1 | 2);
      const first = threats.find((move) => move.kind === 'drop');
      return first ? `Block by dropping in column ${first.col + 1}` : 'Block the threat';
    }
    case 'pop-out-win':
      return 'Pop a column to complete four';
    default:
      return '';
  }
}

function goalName(lesson: Lesson): string {
  switch (lesson.goal.type) {
    case 'exact-move': return 'Exact move';
    case 'win-in-one': return 'Win in one';
    case 'block-threat': return 'Block the threat';
    case 'pop-out-win': return 'Pop Out win';
    default: return 'Drill';
  }
}

export default function TrainerView() {
  const [completed, setCompleted] = useState<string[]>(() => getCompletedLessons().filter((id) => LESSON_IDS.includes(id)));
  const [activeId, setActiveId] = useState<string>(LESSONS[0]?.id ?? '');
  const [drillState, setDrillState] = useState<GameState>(() => {
    const first = LESSONS[0];
    return first ? stateFromLayout(first.layout) : stateFromLayout({ rows: Array(6).fill('.......'), nextTurn: 1, mode: 'classic' });
  });
  const [solved, setSolved] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const animatingRef = useRef<boolean>(false);
  const bufferedRef = useRef<Move | null>(null);

  const active = useMemo<Lesson | undefined>(() => LESSONS.find((lesson) => lesson.id === activeId) ?? LESSONS[0], [activeId]);

  const loadLesson = useCallback((id: string) => {
    const lesson = LESSONS.find((entry) => entry.id === id);
    if (!lesson) return;
    setActiveId(id);
    setDrillState(stateFromLayout(lesson.layout));
    setSolved(false);
    setFeedback(null);
    animatingRef.current = false;
    bufferedRef.current = null;
    playTap();
  }, []);

  const attempt = useCallback((move: Move) => {
    if (!active || solved) return;
    if (animatingRef.current) {
      bufferedRef.current = move;
      return;
    }
    if (!canApply(drillState, move)) {
      playInvalid();
      setFeedback(move.kind === 'drop' ? 'That column is full — choose another column.' : 'You can only pop a column where your disc sits at the bottom.');
      return;
    }
    if (!satisfiesWinCondition(drillState, move, active.goal)) {
      playInvalid();
      setFeedback(active.hint);
      return;
    }
    const next = applyMove(drillState, move);
    if (!next) return;
    animatingRef.current = move.kind === 'drop';
    setDrillState(next);
    setFeedback(null);
    setSolved(true);
    playVictory();
    setCompleted((current) => {
      if (current.includes(active.id)) return current;
      const updated = [...current, active.id];
      setCompletedLessons(updated);
      return updated;
    });
  }, [active, solved, drillState]);

  const handleLanded = useCallback((event: { depth: number; kind: 'drop' | 'pop' }) => {
    if (event.kind === 'drop') playDrop(event.depth);
    else playPop();
    animatingRef.current = false;
    bufferedRef.current = null;
  }, []);

  const nextLesson = LESSONS.find((lesson) => lesson.id !== active?.id && !completed.includes(lesson.id))
    ?? LESSONS.find((lesson) => lesson.id !== active?.id);

  if (!active) return null;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Guide &amp; Trainer</h1>
        <p className={styles.subtitle}>
          Five deterministic drills for forks, blocks, and Pop Out wins. Completed:{' '}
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
              <span className={styles.lessonSub}>{goalName(lesson)}</span>
            </button>
          );
        })}
      </section>

      <section className={styles.layout}>
        <div className={styles.boardPanel}>
          <GravityBoard
            state={drillState}
            disabledAll={solved}
            showGhost={!solved}
            onDrop={(col) => attempt({ kind: 'drop', col })}
            onPop={(col) => attempt({ kind: 'pop', col })}
            onLanded={handleLanded}
          />
          <p className={styles.boardNote}>
            {drillState.winner !== null
              ? drillState.winner === 'D' ? 'Drawn board.' : `Player ${drillState.winner} has four in a row.`
              : `Player ${drillState.nextTurn} to move — ${active.variant === 'popout' ? 'drops and pops both count' : 'drop to solve the drill'}.`}
          </p>
        </div>

        <aside className={styles.panel} aria-label={`Drill: ${active.title}`}>
          <span className={styles.kicker}>{active.variant === 'popout' ? 'Pop Out variant' : 'Classic variant'}</span>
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
    </main>
  );
}
