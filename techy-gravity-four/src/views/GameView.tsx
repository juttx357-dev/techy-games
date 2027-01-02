import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Bot, ChevronUp, Eye, Home, RotateCcw, Undo2, Users } from 'lucide-react';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import GravityBoard from '../components/GravityBoard';
import type { LandedEvent } from '../components/GravityBoard';
import ConfirmPopover from '../components/ConfirmPopover';
import type { AiDifficulty, GameSettings, GameState, HumanSideChoice, MatchScores, Mode, Move, Player, Variant } from '../engine/types';
import { applyMove, createInitialState } from '../engine/gravityFour';
import { findAiMove } from '../engine/ai';
import type { AiMove } from '../engine/ai';
import type { AiResponse } from '../engine/ai.worker';
import {
  getDifficulty,
  getHumanChoice,
  getLastMode,
  getLastVariant,
  getSavedGame,
  getScores,
  setDifficulty as saveDifficulty,
  setHumanChoice as saveHumanChoice,
  setLastMode as saveLastMode,
  setLastVariant as saveLastVariant,
  setSavedGame,
  setScores as saveScores,
} from '../utils/storage';
import { playDrop, playInvalid, playPop, playTap, playVictory } from '../utils/sound';
import styles from './GameView.module.css';

interface GameViewProps {
  onReturnHub: () => void;
}

const DIFFICULTIES: Array<{ id: AiDifficulty; label: string }> = [
  { id: 1, label: 'Beginner' },
  { id: 2, label: 'Casual' },
  { id: 3, label: 'Club' },
  { id: 4, label: 'Master' },
];

function resolveSide(choice: HumanSideChoice): Player {
  if (choice === 'random') return Math.random() < 0.5 ? 1 : 2;
  return choice;
}

function settingsFromPrefs(variantOverride?: Variant, modeOverride?: Mode): GameSettings {
  const variant = variantOverride ?? getLastVariant();
  const mode = modeOverride ?? getLastMode();
  const humanChoice = getHumanChoice();
  return {
    variant,
    mode,
    difficulty: getDifficulty(),
    humanChoice,
    humanSide: mode === 'ai' ? resolveSide(humanChoice) : 1,
  };
}

export default function GameView({ onReturnHub }: GameViewProps) {
  const [initial] = useState(() => {
    const scores = getScores();
    const saved = getSavedGame();
    if (saved && Array.isArray(saved.state?.grid) && saved.state.grid.length === 6 && saved.settings) {
      return {
        settings: saved.settings,
        state: saved.state,
        past: Array.isArray(saved.past) ? saved.past : [],
        moves: Array.isArray(saved.moves) ? saved.moves : [],
        scores,
        gameId: typeof saved.gameId === 'number' ? saved.gameId : 1,
      };
    }
    const settings = settingsFromPrefs();
    return {
      settings,
      state: createInitialState(settings.variant),
      past: [] as GameState[],
      moves: [] as Move[],
      scores,
      gameId: 1,
    };
  });

  const [settings, setSettingsState] = useState<GameSettings>(initial.settings);
  const [state, setState] = useState<GameState>(initial.state);
  const [past, setPast] = useState<GameState[]>(initial.past);
  const [moves, setMoves] = useState<Move[]>(initial.moves);
  const [scores, setScoresState] = useState<MatchScores>(initial.scores);
  const [gameId, setGameId] = useState<number>(initial.gameId);
  const [thinking, setThinking] = useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [overlayDismissed, setOverlayDismissed] = useState<boolean>(false);
  const [actionMode, setActionMode] = useState<'drop' | 'pop'>('drop');
  const [keyboardCol, setKeyboardCol] = useState<number>(3);
  const [shakeCol, setShakeCol] = useState<number | null>(null);

  const stateRef = useRef<GameState>(initial.state);
  const scoresRef = useRef<MatchScores>(initial.scores);
  const settingsRef = useRef<GameSettings>(initial.settings);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);
  const bufferedRef = useRef<Move | null>(null);
  const animatingRef = useRef<boolean>(false);

  const setGameState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const applyScores = useCallback((next: MatchScores) => {
    scoresRef.current = next;
    setScoresState(next);
    saveScores(next);
  }, []);

  const commitMove = useCallback((next: GameState, move: Move) => {
    const prev = stateRef.current;
    setPast((current) => [...current, prev]);
    setMoves((current) => [...current, move]);
    setGameState(next);
    setShakeCol(null);

    if (next.winner !== null) {
      if (next.winner === 1 || next.winner === 2) playVictory();
      const currentSettings = settingsRef.current;
      const byMode = scoresRef.current[currentSettings.mode];
      const byVariant = byMode[currentSettings.variant];
      const key = next.winner === 'D' ? 'D' : next.winner === 1 ? 'p1' : 'p2';
      applyScores({
        ...scoresRef.current,
        [currentSettings.mode]: {
          ...byMode,
          [currentSettings.variant]: { ...byVariant, [key]: byVariant[key] + 1 },
        },
      });
    }
  }, [applyScores, setGameState]);

  const applyAiMove = useCallback((move: AiMove) => {
    const current = stateRef.current;
    if (current.winner !== null) return;
    const asMove: Move = move.kind === 'pop' ? { kind: 'pop', col: move.col } : { kind: 'drop', col: move.col };
    const next = applyMove(current, asMove);
    if (!next) return;
    commitMove(next, asMove);
  }, [commitMove]);

  const cancelAi = useCallback(() => {
    requestIdRef.current += 1;
    setThinking(false);
    if (workerRef.current) {
      try {
        workerRef.current.terminate();
      } catch {
        // worker already gone
      }
      workerRef.current = null;
    }
  }, []);

  const ensureWorker = useCallback((): Worker | null => {
    if (workerRef.current) return workerRef.current;
    try {
      const worker = new Worker(new URL('../engine/ai.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<AiResponse>) => {
        if (event.data.requestId !== requestIdRef.current) return;
        setThinking(false);
        if (event.data.move) applyAiMove(event.data.move);
      };
      worker.onerror = () => {
        if (workerRef.current === worker) workerRef.current = null;
      };
      workerRef.current = worker;
      return worker;
    } catch {
      return null;
    }
  }, [applyAiMove]);

  const requestAiFor = useCallback((snapshot: GameState, difficulty: AiDifficulty) => {
    const id = requestIdRef.current + 1;
    requestIdRef.current = id;
    setThinking(true);
    const worker = ensureWorker();
    if (worker) {
      worker.postMessage({ requestId: id, state: snapshot, difficulty });
      return;
    }
    window.setTimeout(() => {
      if (requestIdRef.current !== id) return;
      setThinking(false);
      const move = findAiMove(snapshot, difficulty);
      if (move) applyAiMove(move);
    }, 40);
  }, [applyAiMove, ensureWorker]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (workerRef.current) {
        try {
          workerRef.current.terminate();
        } catch {
          // already gone
        }
        workerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    setSavedGame({ settings, state, past, moves, gameId });
  }, [settings, state, past, moves, gameId]);

  useEffect(() => {
    if (settings.mode !== 'ai') return;
    if (state.winner !== null) return;
    if (state.nextTurn === settings.humanSide) return;
    requestAiFor(state, settings.difficulty);
  }, [state, settings.mode, settings.humanSide, settings.difficulty, requestAiFor]);

  useEffect(() => {
    if (!state.lastMove) { setOverlayDismissed(false); return; }
    if (state.winner === null) { setOverlayDismissed(false); return; }
    setOverlayDismissed(true);
    const timer = window.setTimeout(() => setOverlayDismissed(false), 650);
    return () => window.clearTimeout(timer);
  }, [state.winner !== null, state.lastMove]);

  const persistPrefs = useCallback((next: GameSettings) => {
    saveLastVariant(next.variant);
    saveLastMode(next.mode);
    saveDifficulty(next.difficulty);
    saveHumanChoice(next.humanChoice);
  }, []);

  const startFresh = useCallback((nextSettings: GameSettings) => {
    cancelAi();
    settingsRef.current = nextSettings;
    setSettingsState(nextSettings);
    persistPrefs(nextSettings);
    setGameState(createInitialState(nextSettings.variant));
    setPast([]);
    setMoves([]);
    setGameId((id) => id + 1);
    setConfirmOpen(false);
    setOverlayDismissed(false);
    bufferedRef.current = null;
    animatingRef.current = false;
    setShakeCol(null);
    setActionMode('drop');
    playTap();
  }, [cancelAi, persistPrefs, setGameState]);

  const changeVariant = useCallback((variant: Variant) => {
    if (variant === settingsRef.current.variant) return;
    startFresh({ ...settingsRef.current, variant });
  }, [startFresh]);

  const changeMode = useCallback((mode: Mode) => {
    const current = settingsRef.current;
    if (mode === current.mode) return;
    startFresh({
      ...current,
      mode,
      humanSide: mode === 'ai' ? resolveSide(current.humanChoice) : 1,
    });
  }, [startFresh]);

  const changeHumanChoice = useCallback((choice: HumanSideChoice) => {
    const current = settingsRef.current;
    if (choice === current.humanChoice && current.mode === 'ai') return;
    startFresh({ ...current, humanChoice: choice, humanSide: resolveSide(choice) });
  }, [startFresh]);

  const changeDifficulty = useCallback((difficulty: AiDifficulty) => {
    const current = settingsRef.current;
    if (difficulty === current.difficulty) return;
    cancelAi();
    const next = { ...current, difficulty };
    settingsRef.current = next;
    setSettingsState(next);
    persistPrefs(next);
    playTap();
  }, [cancelAi, persistPrefs]);

  const handleLanded = useCallback((event: LandedEvent) => {
    if (event.kind === 'drop') playDrop(event.depth);
    else playPop();
    animatingRef.current = false;
    const buffered = bufferedRef.current;
    if (buffered) {
      bufferedRef.current = null;
      const current = stateRef.current;
      const currentSettings = settingsRef.current;
      if (current.winner === null && !(currentSettings.mode === 'ai' && current.nextTurn !== currentSettings.humanSide)) {
        const next = applyMove(current, buffered);
        if (next) commitMove(next, buffered);
      }
    }
  }, [commitMove]);

  const attemptMove = useCallback((move: Move): boolean => {
    const current = stateRef.current;
    const currentSettings = settingsRef.current;
    if (current.winner !== null) return false;
    if (currentSettings.mode === 'ai' && current.nextTurn !== currentSettings.humanSide) return false;
    if (thinking) return false;
    if (animatingRef.current) {
      bufferedRef.current = move;
      return true;
    }
    const next = applyMove(current, move);
    if (!next) {
      playInvalid();
      setShakeCol(move.col);
      window.setTimeout(() => setShakeCol((prev) => (prev === move.col ? null : prev)), 340);
      return false;
    }
    animatingRef.current = move.kind === 'drop';
    commitMove(next, move);
    return true;
  }, [thinking, commitMove]);

  const onDropCol = useCallback((col: number) => {
    attemptMove({ kind: 'drop', col });
  }, [attemptMove]);

  const onPopCol = useCallback((col: number) => {
    attemptMove({ kind: 'pop', col });
  }, [attemptMove]);

  const undo = useCallback(() => {
    if (thinking) return;
    const currentSettings = settingsRef.current;
    const pops = currentSettings.mode === 'ai' ? 2 : 1;
    if (past.length < pops) return;
    if (stateRef.current.winner !== null) return;
    cancelAi();
    bufferedRef.current = null;
    const restored = past[past.length - pops] as GameState;
    setGameState(restored);
    setPast(past.slice(0, past.length - pops));
    setMoves(moves.slice(0, moves.length - pops));
    setShakeCol(null);
    playTap();
  }, [thinking, past, moves, cancelAi, applyScores, setGameState]);

  const requestNewGame = useCallback(() => {
    if (moves.length > 2 && stateRef.current.winner === null) {
      setConfirmOpen(true);
      return;
    }
    startFresh(settingsRef.current);
  }, [moves.length, startFresh]);

  const rematch = useCallback(() => {
    const current = settingsRef.current;
    startFresh(current);
  }, [startFresh]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const currentSettings = settingsRef.current;
      const currentState = stateRef.current;
      if (currentState.winner !== null) {
        if (event.key.toLowerCase() === 'r') rematch();
        return;
      }
      if (currentSettings.mode === 'ai' && currentState.nextTurn !== currentSettings.humanSide) return;
      if (/^[1-7]$/.test(event.key)) {
        const col = Number(event.key) - 1;
        setKeyboardCol(col);
        attemptMove({ kind: actionMode, col });
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setKeyboardCol((c) => Math.max(0, c - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setKeyboardCol((c) => Math.min(6, c + 1));
      } else if (event.key === 'Enter' || event.key === ' ') {
        const target = document.activeElement as HTMLElement | null;
        if (target && target.tagName === 'BUTTON' && (target.getAttribute('aria-label') ?? '').includes('Column')) return;
        event.preventDefault();
        attemptMove({ kind: actionMode, col: keyboardCol });
      } else if (event.key.toLowerCase() === 'z') {
        undo();
      } else if (event.key.toLowerCase() === 'r') {
        requestNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actionMode, keyboardCol, attemptMove, undo, requestNewGame, rematch]);

  const humanTurn = settings.mode === 'pvp' || state.nextTurn === settings.humanSide;
  const boardDisabled = thinking || state.winner !== null || !humanTurn;
  const undoDisabled = thinking || state.winner !== null || (settings.mode === 'ai' ? past.length < 2 : past.length === 0);
  const modeScores = scores[settings.mode][settings.variant];

  const turnText = state.winner !== null
    ? state.winner === 'D'
      ? state.drawReason === 'repetition' ? 'Drawn — 3-fold repetition' : 'Drawn — board full'
      : `Player ${state.winner} wins`
    : thinking
      ? 'Robot is thinking…'
      : settings.mode === 'ai'
        ? state.nextTurn === settings.humanSide
          ? `Your turn — you are Player ${settings.humanSide}`
          : `Robot (Player ${state.nextTurn}) to move`
        : `Player ${state.nextTurn}’s turn`;

  return (
    <main className={styles.page}>
      <section className={styles.layout}>
        <div className={styles.boardPanel}>
          <div className={styles.turnRow} aria-live="polite">
            <span className={styles.turnPill}>{turnText}</span>
            {thinking ? <span className={styles.thinkingPill}>Thinking…</span> : null}
            <span className={styles.variantPill}>{settings.variant === 'classic' ? 'Classic' : 'Pop Out'}</span>
          </div>

          <div className={styles.boardStage}>
            <GravityBoard
              state={state}
              disabledAll={boardDisabled}
              showGhost={humanTurn && !thinking}
              onDrop={onDropCol}
              onPop={onPopCol}
              onLanded={handleLanded}
            />
            {state.winner !== null && !overlayDismissed ? (
              <div className={styles.gameOver} role="status">
                <span className={styles.gameOverBadge}>
                  {state.winner === 'D' ? 'Drawn' : `Player ${state.winner} wins`}
                </span>
                <p className={styles.gameOverTitle}>
                  {state.winner === 'D'
                    ? state.drawReason === 'repetition'
                      ? 'The same position occurred three times.'
                      : state.mode === 'popout'
                        ? 'Board full with no four — honours even.'
                        : 'Every cell is filled — honours even.'
                    : state.winningLine
                      ? `Winning four: ${state.winningLine.map(([, c]) => `C${c + 1}`).join(' · ')}`
                      : 'Four in a row.'}
                </p>
                <div className={styles.gameOverActions}>
                  <GlassButton variant="primary" onClick={rematch}>Rematch</GlassButton>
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

          <p className={styles.stageHint} aria-hidden="true">
            {shakeCol !== null ? `Column ${shakeCol + 1} is ${state.mode === 'popout' && actionMode === 'pop' ? 'not yours to pop' : 'full'}.` : ''}
          </p>
          {state.winner !== null && overlayDismissed ? (
            <GlassButton icon={<Eye strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={() => setOverlayDismissed(false)}>
              Show result
            </GlassButton>
          ) : null}
        </div>

        <aside className={styles.sidePanel} aria-label="Game controls and scores">
          <div className={styles.group}>
            <span className={styles.groupLabel}>Variant</span>
            <div className={styles.segmented} role="group" aria-label="Game variant">
              <GlassButton variant={settings.variant === 'classic' ? 'primary' : 'secondary'} aria-pressed={settings.variant === 'classic'} onClick={() => changeVariant('classic')}>
                Classic
              </GlassButton>
              <GlassButton variant={settings.variant === 'popout' ? 'primary' : 'secondary'} aria-pressed={settings.variant === 'popout'} onClick={() => changeVariant('popout')}>
                Pop Out
              </GlassButton>
            </div>
          </div>

          <div className={styles.group}>
            <span className={styles.groupLabel}>Opponent</span>
            <div className={styles.segmented} role="group" aria-label="Opponent">
              <GlassButton
                variant={settings.mode === 'pvp' ? 'primary' : 'secondary'}
                icon={<Users strokeWidth={1.75} size={16} aria-hidden="true" />}
                aria-pressed={settings.mode === 'pvp'}
                onClick={() => changeMode('pvp')}
              >
                Local PvP
              </GlassButton>
              <GlassButton
                variant={settings.mode === 'ai' ? 'primary' : 'secondary'}
                icon={<Bot strokeWidth={1.75} size={16} aria-hidden="true" />}
                aria-pressed={settings.mode === 'ai'}
                onClick={() => changeMode('ai')}
              >
                Vs Robot
              </GlassButton>
            </div>
          </div>

          {settings.mode === 'ai' ? (
            <>
              <div className={styles.group}>
                <span className={styles.groupLabel}>Robot level</span>
                <div className={styles.segmentedWrap} role="group" aria-label="Robot difficulty">
                  {DIFFICULTIES.map((entry) => (
                    <GlassButton
                      key={entry.id}
                      variant={settings.difficulty === entry.id ? 'primary' : 'secondary'}
                      aria-pressed={settings.difficulty === entry.id}
                      onClick={() => changeDifficulty(entry.id)}
                    >
                      {entry.label}
                    </GlassButton>
                  ))}
                </div>
              </div>
              <div className={styles.group}>
                <span className={styles.groupLabel}>Play as</span>
                <div className={styles.segmented} role="group" aria-label="Your player">
                  {([1, 2, 'random'] as HumanSideChoice[]).map((choice) => (
                    <GlassButton
                      key={String(choice)}
                      variant={settings.humanChoice === choice ? 'primary' : 'secondary'}
                      aria-pressed={settings.humanChoice === choice}
                      onClick={() => changeHumanChoice(choice)}
                    >
                      {choice === 'random' ? 'Random' : `P${choice}`}
                    </GlassButton>
                  ))}
                </div>
                <span className={styles.sideNote}>
                  You are <strong>Player {settings.humanSide}</strong>
                  {settings.humanChoice === 'random' ? ' (rolled this game)' : ''}
                </span>
              </div>
            </>
          ) : null}

          {settings.variant === 'popout' ? (
            <div className={styles.group}>
              <span className={styles.groupLabel}>Tap mode</span>
              <div className={styles.segmented} role="group" aria-label="Drop or Pop Out tap mode">
                <GlassButton
                  variant={actionMode === 'drop' ? 'primary' : 'secondary'}
                  icon={<ArrowDownToLine strokeWidth={1.75} size={16} aria-hidden="true" />}
                  aria-pressed={actionMode === 'drop'}
                  onClick={() => { setActionMode('drop'); playTap(); }}
                >
                  Drop
                </GlassButton>
                <GlassButton
                  variant={actionMode === 'pop' ? 'primary' : 'secondary'}
                  icon={<ChevronUp strokeWidth={1.75} size={16} aria-hidden="true" />}
                  aria-pressed={actionMode === 'pop'}
                  onClick={() => { setActionMode('pop'); playTap(); }}
                >
                  Pop Out
                </GlassButton>
              </div>
              <span className={styles.sideNote}>Or use the chevron under your bottom disc in a column.</span>
            </div>
          ) : null}

          <div className={styles.group}>
            <span className={styles.groupLabel}>
              {settings.mode === 'pvp' ? 'PvP' : 'Vs Robot'} · {settings.variant === 'classic' ? 'Classic' : 'Pop Out'} scoreboard
            </span>
            <div className={styles.pills}>
              <ScorePill label="P1 Wins" value={modeScores.p1} />
              <ScorePill label="P2 Wins" value={modeScores.p2} />
              <ScorePill label="Draws" value={modeScores.D} />
            </div>
            <span className={styles.sideNote}>
              Moves: <span className="nums">{moves.length}</span>
            </span>
          </div>

          <div className={styles.actions}>
            <ConfirmPopover
              open={confirmOpen}
              title="Start a new game?"
              body="The current game is still in progress and will be cleared."
              confirmLabel="New game"
              onConfirm={() => startFresh(settingsRef.current)}
              onCancel={() => setConfirmOpen(false)}
            >
              <GlassButton icon={<RotateCcw strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={requestNewGame}>
                New Game
              </GlassButton>
            </ConfirmPopover>
            <GlassButton icon={<Undo2 strokeWidth={1.75} size={16} aria-hidden="true" />} disabled={undoDisabled} onClick={undo}>
              Undo{settings.mode === 'ai' ? ' (×2)' : ''}
            </GlassButton>
          </div>

          <p className={styles.keyboardHint}>
            Keyboard: <span className="nums">1–7</span> drop · <span className="nums">←→</span> + <span className="nums">Enter</span> drop · Z undo · R restart
          </p>
        </aside>
      </section>
    </main>
  );
}
