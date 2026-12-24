import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Color, PieceSymbol, Square } from 'chess.js';
import {
  BookOpen, Check, ChevronLeft, ChevronRight, Lightbulb, Maximize2, Minimize2, RotateCcw,
} from 'lucide-react';
import Board from '../components/Board';
import type { LegalTarget } from '../components/Board';
import GlassButton from '../components/GlassButton';
import PromotionModal from '../components/PromotionModal';
import { LESSONS, LEVEL_TITLES } from '../data/lessons';
import type { Lesson } from '../data/lessons';
import {
  applyDrillMove, generateDrillMoves,
} from '../engine/trainerMoves';
import type { DrillBoard, DrillMove } from '../engine/trainerMoves';
import { playCapture, playMove, playSoftError, playSuccess, playTap } from '../utils/sound';
import { addCompletedLessonId, getCompletedLessonIds } from '../utils/storage';
import type { BoardThemeId } from '../utils/storage';
import styles from './TrainerView.module.css';

function piecesFromChess(chess: Chess): DrillBoard {
  const out: DrillBoard = {};
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) out[cell.square] = { type: cell.type, color: cell.color };
    }
  }
  return out;
}

function findKing(chess: Chess, color: Color): string | null {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === color) return cell.square;
    }
  }
  return null;
}

interface LessonPlayerProps {
  lesson: Lesson;
  theme: BoardThemeId;
  completed: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  onReset: () => void;
  onMarkComplete: (id: string) => void;
}

function LessonPlayer({
  lesson, theme, completed, hasPrevious, hasNext, nextLabel, onPrevious, onNext, onReset, onMarkComplete,
}: LessonPlayerProps) {
  const isChessJs = lesson.engine === 'chessjs';
  const chessRef = useRef<Chess | null>(null);
  if (isChessJs && chessRef.current === null && typeof lesson.position === 'string') {
    chessRef.current = new Chess(lesson.position);
  }
  const [drillBoard, setDrillBoard] = useState<DrillBoard>(() =>
    lesson.engine === 'drill' && typeof lesson.position !== 'string'
      ? { ...(lesson.position as DrillBoard) }
      : {},
  );
  const [fen, setFen] = useState<string>(() =>
    typeof lesson.position === 'string' ? lesson.position : '',
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [remaining, setRemaining] = useState<string[]>(() => {
    const o = lesson.objective;
    return o.type === 'click-square' || o.type === 'target-square' || o.type === 'capture-all'
      ? [...o.targets]
      : [];
  });
  const [done, setDone] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [shakeSquare, setShakeSquare] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<string>('');

  const trainerBoardRef = useRef<HTMLDivElement | null>(null);
  const [isTrainerFullscreen, setIsTrainerFullscreen] = useState(false);
  const [pseudoTrainerFs, setPseudoTrainerFs] = useState(false);

  useEffect(() => {
    const onChange = (): void => {
      setIsTrainerFullscreen(document.fullscreenElement === trainerBoardRef.current);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!pseudoTrainerFs) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setPseudoTrainerFs(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pseudoTrainerFs]);

  const toggleTrainerFullscreen = (): void => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (pseudoTrainerFs) {
      setPseudoTrainerFs(false);
      return;
    }
    const target = trainerBoardRef.current;
    if (target && typeof target.requestFullscreen === 'function') {
      void target.requestFullscreen().catch(() => setPseudoTrainerFs(true));
      return;
    }
    setPseudoTrainerFs(true);
  };
  const trainerFullscreenActive = isTrainerFullscreen || pseudoTrainerFs;

  const chessPieces: DrillBoard = useMemo(() => {
    if (!isChessJs) return {};
    try {
      return piecesFromChess(new Chess(fen));
    } catch {
      return {};
    }
  }, [fen, isChessJs]);

  const pieces = isChessJs ? chessPieces : drillBoard;
  const chess = chessRef.current;
  const checkSquare =
    isChessJs && chess && chess.isCheck() ? findKing(chess, chess.turn()) : null;

  const legalTargets: LegalTarget[] = useMemo(() => {
    if (!selected || done) return [];
    if (isChessJs) {
      const c = chessRef.current;
      if (!c) return [];
      return c
        .moves({ square: selected as Square, verbose: true })
        .map((m) => ({ to: m.to, isCapture: Boolean(m.captured) }));
    }
    return generateDrillMoves(drillBoard, selected).map((m) => ({
      to: m.to,
      isCapture: m.isCapture,
    }));
  }, [selected, done, isChessJs, drillBoard]);

  const canSelect = (square: string): boolean => {
    if (done || pendingPromotion) return false;
    // Click-square lessons are about tapping squares, not moving — no piece
    // selection (and no stray move dots) there.
    if (lesson.objective.type === 'click-square') return false;
    const piece = pieces[square];
    if (!piece) return false;
    if (isChessJs) {
      const c = chessRef.current;
      return Boolean(c) && piece.color === (c as Chess).turn();
    }
    return piece.color === 'w';
  };

  const registerWrong = (square: string): void => {
    setWrongAttempts((n) => n + 1);
    setShakeSquare(square);
    setShakeNonce((n) => n + 1);
    setFeedback('Not quite — the board is unchanged, so try again. The dots show exactly where this piece may go.');
    playSoftError();
  };

  const completeLesson = (): void => {
    setDone(true);
    setSelected(null);
    setFeedback('Beautifully done — that step is complete.');
    playSuccess();
    onMarkComplete(lesson.id);
  };

  const applyDrill = (from: string, to: string, isCapture: boolean, promotion?: PieceSymbol): void => {
    const next = applyDrillMove(drillBoard, from, to, promotion);
    setDrillBoard(next);
    setLastMove({ from, to });
    if (isCapture) playCapture();
    else playMove();
  };

  const applyChessMove = (from: string, to: string, promotion?: PieceSymbol): boolean => {
    const c = chessRef.current;
    if (!c) return false;
    try {
      const moved = c.move({ from: from as Square, to: to as Square, promotion });
      setFen(c.fen());
      setLastMove({ from, to });
      if (moved.captured) playCapture();
      else playMove();
      return true;
    } catch {
      return false;
    }
  };

  const attemptMove = (from: string, to: string, promotionChoice?: PieceSymbol): void => {
    // A promotionChoice arrives precisely to resolve a pending promotion, so it bypasses the guard.
    if (done || (pendingPromotion && !promotionChoice)) return;
    const objective = lesson.objective;

    if (isChessJs) {
      const c = chessRef.current;
      if (!c) return;
      const candidates = c.moves({ verbose: true }).filter((m) => m.from === from && m.to === to);
      if (candidates.length === 0) {
        registerWrong(to);
        return;
      }
      const needsPromotion = candidates.some((m) => m.isPromotion());
      if (needsPromotion && !promotionChoice) {
        setPendingPromotion({ from, to });
        return;
      }
      if (objective.type === 'exact-move') {
        if (objective.from !== from || objective.to !== to) {
          registerWrong(to);
          setPendingPromotion(null);
          return;
        }
        if (objective.promotion && promotionChoice !== objective.promotion) {
          registerWrong(to);
          setPendingPromotion(null);
          setSelected(null);
          setFeedback('That promotion loses the lesson’s point — promote to a queen and try again.');
          return;
        }
        if (applyChessMove(from, to, promotionChoice)) {
          setPendingPromotion(null);
          completeLesson();
        } else {
          registerWrong(to);
        }
        return;
      }
      if (objective.type === 'escape-check') {
        if (applyChessMove(from, to, promotionChoice)) {
          setPendingPromotion(null);
          completeLesson();
        }
        return;
      }
      // Generic fallback for target/capture objectives on a chess.js position.
      const remainingNow = remaining;
      const okTarget = remainingNow.includes(to);
      if (!okTarget) {
        registerWrong(to);
        setPendingPromotion(null);
        return;
      }
      if (applyChessMove(from, to, promotionChoice)) {
        setPendingPromotion(null);
        const nextRemaining = remainingNow.filter((s) => s !== to);
        setRemaining(nextRemaining);
        if (nextRemaining.length === 0) completeLesson();
        else setSelected(to);
      }
      return;
    }

    // Drill engine.
    const moves: DrillMove[] = generateDrillMoves(drillBoard, from);
    const found = moves.find((m) => m.to === to);
    if (!found) {
      registerWrong(to);
      return;
    }
    if (objective.type === 'target-square') {
      if (!remaining.includes(to)) {
        registerWrong(to);
        return;
      }
      applyDrill(from, to, found.isCapture);
      completeLesson();
      return;
    }
    if (objective.type === 'capture-all') {
      if (!found.isCapture || !remaining.includes(to)) {
        registerWrong(to);
        return;
      }
      applyDrill(from, to, true);
      const nextRemaining = remaining.filter((s) => s !== to);
      setRemaining(nextRemaining);
      if (nextRemaining.length === 0) {
        completeLesson();
      } else {
        setSelected(to);
        setFeedback(`Captured. ${nextRemaining.length} ${nextRemaining.length === 1 ? 'piece' : 'pieces'} left to capture.`);
        playSuccess();
      }
      return;
    }
    if (objective.type === 'exact-move') {
      if (objective.from !== from || objective.to !== to) {
        registerWrong(to);
        return;
      }
      applyDrill(from, to, found.isCapture, promotionChoice);
      completeLesson();
      return;
    }
    registerWrong(to);
  };

  const handleSquareTap = (square: string): void => {
    if (done || pendingPromotion) return;
    const objective = lesson.objective;

    if (objective.type === 'click-square') {
      if (remaining[0] === square) {
        const next = remaining.slice(1);
        setRemaining(next);
        setShakeSquare(null);
        playTap();
        if (next.length === 0) {
          completeLesson();
        } else {
          setFeedback(`That’s right. Next, tap ${next[0]}.`);
          playSuccess();
        }
      } else {
        registerWrong(square);
      }
      return;
    }

    if (selected && square !== selected) {
      const isLegal = legalTargets.some((t) => t.to === square);
      if (isLegal) {
        attemptMove(selected, square);
        return;
      }
      if (canSelect(square)) {
        setSelected(square);
        playTap();
        return;
      }
      registerWrong(square);
      return;
    }
    if (square === selected) {
      setSelected(null);
      return;
    }
    if (canSelect(square)) {
      setSelected(square);
      playTap();
    }
  };

  const showHint = wrongAttempts >= 2 || hintShown;
  const nextTarget = remaining[0];

  return (
    <div className={styles.twoColumn}>
      <div className={styles.boardSide}>
        <div
          ref={trainerBoardRef}
          className={`${styles.boardFullscreenWrap} ${pseudoTrainerFs ? styles.pseudoFullscreen : ''}`}
        >
          {trainerFullscreenActive ? (
            <button
              type="button"
              className={styles.trainerExitBtn}
              aria-label="Exit fullscreen"
              aria-pressed={true}
              title="Exit fullscreen"
              onClick={toggleTrainerFullscreen}
            >
              <Minimize2 strokeWidth={1.75} size={18} aria-hidden="true" />
            </button>
          ) : null}
        <Board
          pieces={pieces}
          orientation="w"
          theme={theme}
          selected={selected}
          legalTargets={legalTargets}
          lastMove={lastMove}
          checkSquare={checkSquare}
          highlightSquares={lesson.highlightSquares}
          shakeSquare={shakeSquare}
          shakeNonce={shakeNonce}
          interactive={!done}
          canSelectSquare={canSelect}
          onSelectSquare={(square) => {
            setSelected(square);
            playTap();
          }}
          onSquareTap={handleSquareTap}
          onDropMove={(from, to) => attemptMove(from, to)}
          ariaLabel={`Trainer board. ${lesson.instruction}`}
        />
        </div>
        {(lesson.objective.type === 'click-square' ||
          lesson.objective.type === 'capture-all' ||
          lesson.objective.type === 'target-square') &&
        !done &&
        nextTarget ? (
          <p className={styles.nextTarget} aria-live="polite">
            Next: tap <strong>{nextTarget}</strong>
            {lesson.objective.type === 'click-square' ? '' : ' with the selected piece'}
          </p>
        ) : null}
        <div className={styles.boardTools}>
          <GlassButton
            icon={<Maximize2 strokeWidth={1.75} size={16} aria-hidden="true" />}
            onClick={toggleTrainerFullscreen}
            aria-label="Maximize board fullscreen"
            aria-pressed={trainerFullscreenActive}
          >
            Fullscreen
          </GlassButton>
        </div>
      </div>

      <section className={styles.card} aria-label="Lesson card">
        <p className={styles.kicker}>
          Level {lesson.levelNumber} · {LEVEL_TITLES[lesson.levelNumber]}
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
          <GlassButton icon={<Lightbulb strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => setHintShown(true)}>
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
            {nextLabel}
          </GlassButton>
        </div>
      </section>

      {pendingPromotion ? (
        <PromotionModal
          color={(chessRef.current?.turn() ?? 'w') as Color}
          onChoose={(piece) => {
            const pending = pendingPromotion;
            setPendingPromotion(null);
            attemptMove(pending.from, pending.to, piece);
          }}
          onCancel={() => {
            setPendingPromotion(null);
            setSelected(null);
          }}
        />
      ) : null}
    </div>
  );
}

interface TrainerViewProps {
  theme: BoardThemeId;
}

export default function TrainerView({ theme }: TrainerViewProps) {
  const [lessonIndex, setLessonIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(() => getCompletedLessonIds());
  const [resetNonce, setResetNonce] = useState(0);

  const lesson = LESSONS[lessonIndex] ?? (LESSONS[0] as Lesson);

  const levelNumbers = useMemo(
    () => Array.from(new Set(LESSONS.map((l) => l.levelNumber))).sort((a, b) => a - b),
    [],
  );

  const jumpToLevel = (levelNumber: number): void => {
    const idx = LESSONS.findIndex((l) => l.levelNumber === levelNumber);
    if (idx >= 0) {
      setLessonIndex(idx);
      setResetNonce((n) => n + 1);
    }
  };

  const levelFullyDone = (levelNumber: number): boolean =>
    LESSONS.filter((l) => l.levelNumber === levelNumber).every((l) => completedIds.includes(l.id));

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <span className={styles.eyebrow}>
          <BookOpen strokeWidth={1.75} size={15} aria-hidden="true" /> Chess Academy
        </span>
        <h1 className={styles.pageTitle}>Guide &amp; Trainer</h1>
        <p className={styles.pageSub}>
          {completedIds.length} of {LESSONS.length} steps complete. Learn by moving the pieces —
          wrong taps never break the board, and a hint appears after two gentle mistakes.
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
        {levelNumbers.map((levelNumber) => (
          <button
            key={levelNumber}
            type="button"
            className={`${styles.levelBtn} ${lesson.levelNumber === levelNumber ? styles.levelActive : ''}`}
            aria-pressed={lesson.levelNumber === levelNumber}
            aria-label={`Level ${levelNumber}: ${LEVEL_TITLES[levelNumber]}${levelFullyDone(levelNumber) ? ', completed' : ''}`}
            onClick={() => jumpToLevel(levelNumber)}
          >
            <span className={styles.levelNumber}>
              {levelFullyDone(levelNumber) ? (
                <Check strokeWidth={1.75} size={15} aria-hidden="true" className={styles.levelCheck} />
              ) : (
                levelNumber
              )}
            </span>
            <span className={styles.levelName}>{LEVEL_TITLES[levelNumber]}</span>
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
        nextLabel={
          LESSONS[lessonIndex + 1] && LESSONS[lessonIndex + 1].levelNumber !== lesson.levelNumber
            ? 'Next Level'
            : 'Next Step'
        }
        onPrevious={() => setLessonIndex((i) => Math.max(0, i - 1))}
        onNext={() => setLessonIndex((i) => Math.min(LESSONS.length - 1, i + 1))}
        onReset={() => setResetNonce((n) => n + 1)}
        onMarkComplete={(id) => setCompletedIds(addCompletedLessonId(id))}
      />
    </main>
  );
}
