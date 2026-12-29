import { useCallback, useMemo, useState } from 'react';
import { ArrowRight, Check, Crosshair, Flag, MousePointerClick, RotateCcw } from 'lucide-react';
import { LESSONS, LESSON_IDS } from '../data/lessons';
import type { Lesson } from '../data/lessons';
import Board from '../components/Board';
import GlassButton from '../components/GlassButton';
import type { Board as BoardModel } from '../engine/mines';
import { chord, createBoardFromLayout, drillGoalSatisfied, indexOf, reveal, toggleFlag } from '../engine/mines';
import { getCompletedLessons, setCompletedLessons } from '../utils/storage';
import { playCascade, playChime, playFlag, playMineHit, playReveal, playTap } from '../utils/sound';
import styles from './TrainerView.module.css';

function goalText(lesson: Lesson): string {
  const goal = lesson.goal;
  switch (goal.type) {
    case 'flag-all':
      return `Flag ${goal.targets.length} tile${goal.targets.length === 1 ? '' : 's'}`;
    case 'reveal-all':
      return 'Reveal the safe tile';
    case 'flag-and-reveal':
      return `Flag ${goal.flags.length} mines, reveal ${goal.reveals.length} safe tiles`;
    case 'chord-clear':
      return `Chord row ${goal.r + 1}, column ${goal.c + 1}`;
    default:
      return '';
  }
}

function freshBoard(lesson: Lesson): BoardModel {
  return createBoardFromLayout(lesson.layout);
}

export default function TrainerView() {
  const [completed, setCompleted] = useState<string[]>(() => getCompletedLessons().filter((id) => LESSON_IDS.includes(id)));
  const [activeId, setActiveId] = useState<string>(LESSONS[0]?.id ?? '');
  const [boardState, setBoardState] = useState<BoardModel>(() => {
    const first = LESSONS[0];
    return first ? freshBoard(first) : createBoardFromLayout({ width: 4, height: 4, mines: [] });
  });
  const [solved, setSolved] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [touchMode, setTouchMode] = useState<'reveal' | 'flag'>('reveal');

  const active = useMemo(() => LESSONS.find((lesson) => lesson.id === activeId) ?? LESSONS[0], [activeId]);

  const loadLesson = useCallback((id: string, feedbackText: string | null = null) => {
    const lesson = LESSONS.find((entry) => entry.id === id);
    if (!lesson) return;
    setActiveId(id);
    setBoardState(freshBoard(lesson));
    setSolved(false);
    setFeedback(feedbackText);
  }, []);

  const markSolvedIfGoal = useCallback((nextBoard: BoardModel, chordCell: [number, number] | null) => {
    if (!active) return;
    if (!drillGoalSatisfied(nextBoard, active.goal, chordCell)) return;
    setSolved(true);
    playChime();
    setCompleted((current) => {
      if (current.includes(active.id)) return current;
      const updated = [...current, active.id];
      setCompletedLessons(updated);
      return updated;
    });
  }, [active]);

  const doFlag = useCallback((r: number, c: number) => {
    if (!active || solved) return;
    const next = toggleFlag(boardState, r, c);
    if (!next) return;
    setBoardState(next);
    playFlag();
    const cell = next.cells[indexOf(next.width, r, c)];
    if (cell?.flagged && !cell.isMine) {
      setFeedback('That flag sits on a safe tile — unflag it and use the pattern in the hint.');
    } else {
      setFeedback(null);
    }
    markSolvedIfGoal(next, null);
  }, [active, solved, boardState, markSolvedIfGoal]);

  const onCellClick = useCallback((r: number, c: number) => {
    if (!active || solved) return;
    if (touchMode === 'flag') {
      doFlag(r, c);
      return;
    }
    const idx = indexOf(boardState.width, r, c);
    const cell = boardState.cells[idx];
    if (!cell || cell.flagged) return;

    if (cell.revealed) {
      const outcome = chord(boardState, r, c);
      if (!outcome) {
        setFeedback('Chord needs the right number of flags around this clue first.');
        return;
      }
      if (outcome.hitMine) {
        playMineHit();
        loadLesson(active.id, 'That chord hit a mine — drill reset. The flags must match the clue exactly.');
        return;
      }
      setBoardState(outcome.board);
      playCascade();
      setFeedback(null);
      markSolvedIfGoal(outcome.board, [r, c]);
      return;
    }

    const outcome = reveal(boardState, r, c);
    if (!outcome) return;
    if (outcome.hitMine) {
      playMineHit();
      loadLesson(active.id, 'That was a mine — drill reset. Reason from the numbers, or use the hint.');
      return;
    }
    const before = boardState.cells.filter((x) => x.revealed).length;
    const after = outcome.board.cells.filter((x) => x.revealed).length;
    setBoardState(outcome.board);
    if (after - before > 1) playCascade();
    else playReveal();
    setFeedback(null);
    markSolvedIfGoal(outcome.board, null);
  }, [active, solved, touchMode, boardState, doFlag, loadLesson, markSolvedIfGoal]);

  const nextLesson = LESSONS.find((lesson) => lesson.id !== active?.id && !completed.includes(lesson.id))
    ?? LESSONS.find((lesson) => lesson.id !== active?.id);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Pattern Guide &amp; Trainer</h1>
        <p className={styles.subtitle}>
          Five deterministic drills in real deduction. Completed:{' '}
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
              onClick={() => { loadLesson(lesson.id); playTap(); }}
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

      {active ? (
        <section className={styles.layout}>
          <div className={styles.boardPanel}>
            <Board board={boardState} locked={solved} hintCell={null} onCellClick={onCellClick} onFlag={doFlag} />
          </div>

          <aside className={styles.panel} aria-label={`Drill: ${active.title}`}>
            <span className={styles.kicker}>{active.subtitle}</span>
            <h2 className={styles.panelTitle}>{active.title}</h2>
            <p className={styles.panelIntro}>{active.intro}</p>

            <div className={styles.goal}>
              <Crosshair strokeWidth={1.75} size={16} aria-hidden="true" />
              <span><strong>Goal:</strong> {goalText(active)}</span>
            </div>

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

            {!solved ? (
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
