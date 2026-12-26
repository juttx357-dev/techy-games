import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { LESSONS } from '../data/lessons';
import Ladder from '../components/Ladder';
import Keyboard from '../components/Keyboard';
import GlassButton from '../components/GlassButton';
import { validateStep } from '../engine/wordGraph';
import { getCompletedLessons, setCompletedLessons } from '../utils/storage';
import { playClick, playInvalid, playLock, playSolve, playTap } from '../utils/sound';
import styles from './TrainerView.module.css';

const EMPTY_TILES: string[] = ['', '', '', ''];

export default function TrainerView() {
  const [completed, setCompleted] = useState<string[]>(() => getCompletedLessons());
  const [activeId, setActiveId] = useState<string>(LESSONS[0]?.id ?? '');
  const [ladder, setLadder] = useState<string[]>([LESSONS[0]?.start ?? 'COLD']);
  const [tiles, setTiles] = useState<string[]>(EMPTY_TILES);
  const [cursor, setCursor] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);
  const [done, setDone] = useState<boolean>(false);
  const inputRef = useRef<HTMLDivElement | null>(null);

  const active = useMemo(() => LESSONS.find((lesson) => lesson.id === activeId) ?? LESSONS[0], [activeId]);

  const loadLesson = useCallback((id: string) => {
    const lesson = LESSONS.find((entry) => entry.id === id);
    if (!lesson) return;
    setActiveId(id);
    setLadder([lesson.start]);
    setTiles(EMPTY_TILES);
    setCursor(0);
    setError(null);
    setErrorNonce(0);
    setDone(false);
    playTap();
  }, []);

  useEffect(() => {
    if (active) setLadder((current) => (current[0] === active.start && current.length >= 1 ? current : [active.start]));
  }, [active]);

  const submit = useCallback(() => {
    if (!active || done) return;
    const candidate = tiles.join('');
    if (candidate.length < 4 || tiles.some((t) => t === '')) {
      setError('Fill all 4 tiles');
      setErrorNonce((n) => n + 1);
      playInvalid();
      return;
    }
    const previous = ladder[ladder.length - 1] as string;
    const problem = validateStep(previous, candidate, new Set(ladder));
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
    const nextLadder = [...ladder, candidate];
    setLadder(nextLadder);
    setTiles(EMPTY_TILES);
    setCursor(0);
    setError(null);
    if (candidate === active.target) {
      setDone(true);
      playSolve();
      setCompleted((current) => {
        if (current.includes(active.id)) return current;
        const next = [...current, active.id];
        setCompletedLessons(next);
        return next;
      });
    } else {
      playLock(nextLadder.length / (active.par + 1));
    }
  }, [active, done, ladder, tiles]);

  const typeLetter = useCallback((letter: string) => {
    if (done) return;
    playClick();
    setTiles((current) => {
      const next = [...current];
      next[cursor] = letter;
      return next;
    });
    setCursor((current) => Math.min(3, current + 1));
  }, [cursor, done]);

  const backspace = useCallback(() => {
    if (done) return;
    playTap();
    setTiles((current) => {
      const next = [...current];
      if (next[cursor]) {
        next[cursor] = '';
        return next;
      }
      if (cursor > 0) {
        next[cursor - 1] = '';
        setCursor(cursor - 1);
      }
      return next;
    });
  }, [cursor, done]);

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

  const nextLesson = LESSONS.find((lesson) => lesson.id !== active?.id && !completed.includes(lesson.id))
    ?? LESSONS.find((lesson) => lesson.id !== active?.id);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Guide &amp; Trainer</h1>
        <p className={styles.subtitle}>
          Four tiny ladders teach the whole game. Read the steps, then morph it yourself.
          Completed: <span className="nums">{completed.length} of {LESSONS.length}</span>.
        </p>
      </header>

      <section className={styles.lessonList} aria-label="Lessons">
        {LESSONS.map((lesson) => {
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
                <span className={styles.lessonTitle}>{lesson.title}</span>
                {isDone ? (
                  <span className={styles.check} aria-label="Completed">
                    <Check strokeWidth={1.75} size={15} aria-hidden="true" />
                  </span>
                ) : null}
              </span>
              <span className={styles.lessonWords}>
                {lesson.start} → {lesson.target}
                <span className={styles.par}>Par <span className="nums">{lesson.par}</span></span>
              </span>
            </button>
          );
        })}
      </section>

      {active ? (
        <section className={styles.panel} aria-label={`Lesson: ${active.title}`}>
          <h2 className={styles.panelTitle}>{active.title}</h2>
          <p className={styles.panelIntro}>{active.intro}</p>

          <div className={styles.path} aria-label={`Solution: ${active.solutionPath.join(' to ')}`}>
            {active.solutionPath.map((word, i) => (
              <span key={`${word}-${i}`} className={styles.pathStep}>
                {i > 0 ? <span className={styles.pathArrow} aria-hidden="true">→</span> : null}
                <span className={`${styles.pathWord} ${i > 0 && i < active.solutionPath.length - 1 ? styles.pathMid : ''}`}>{word}</span>
              </span>
            ))}
          </div>

          <ol className={styles.steps}>
            {active.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>

          <div className={styles.practice} ref={inputRef}>
            <div className={styles.practiceHead}>
              <h3 className={styles.practiceTitle}>Now morph it yourself</h3>
              <GlassButton icon={<RotateCcw strokeWidth={1.75} size={15} aria-hidden="true" />} onClick={() => loadLesson(active.id)}>
                Restart lesson
              </GlassButton>
            </div>
            <p className={styles.practiceHint}>
              <span className="nums">{active.start}</span> → <span className="nums">{active.target}</span> in <span className="nums">{active.par}</span> steps.
              Select a tile, type, then press Enter.
            </p>

            <Ladder
              ladder={ladder}
              tiles={tiles}
              cursor={cursor}
              errorNonce={errorNonce}
              disabled={done}
              onTile={(index) => { setCursor(index); playTap(); }}
            />

            {error ? (
              <p className={styles.error} role="alert">{error}</p>
            ) : null}

            {done ? (
              <div className={styles.success} role="status">
                <span className={styles.successBadge}>
                  <Check strokeWidth={1.75} size={15} aria-hidden="true" /> Lesson complete
                </span>
                <span>You morphed {active.start} into {active.target}. Nicely done.</span>
                {nextLesson ? (
                  <GlassButton variant="primary" icon={<ArrowRight strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => loadLesson(nextLesson.id)}>
                    Next lesson: {nextLesson.title}
                  </GlassButton>
                ) : null}
              </div>
            ) : (
              <div className={styles.practiceControls}>
                <GlassButton variant="primary" onClick={submit}>Submit rung</GlassButton>
              </div>
            )}

            <Keyboard disabled={done} onLetter={typeLetter} onBackspace={backspace} onEnter={submit} />
          </div>
        </section>
      ) : null}
    </main>
  );
}
