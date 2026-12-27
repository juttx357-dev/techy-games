import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Home, RotateCcw, Undo2, Users } from 'lucide-react';
import GlassButton from '../components/GlassButton';
import ScorePill from '../components/ScorePill';
import ClassicBoard from '../components/ClassicBoard';
import ConfirmPopover from '../components/ConfirmPopover';
import type { AiDifficulty, GameSettings, GameState, HumanSideChoice, MatchScores, Mode, MoveRef, Player } from '../engine/types';
import { applyMove, createInitialState, isLegalMove } from '../engine/ticTacToe';
import { findAiMove, robotDelayMs } from '../engine/ai';
import type { AiMove } from '../engine/ai';
import type { AiResponse } from '../engine/ai.worker';
import {
  getDifficulty,
  getHumanChoice,
  getLastMode,
  getSavedGame,
  getScores,
  setDifficulty as saveDifficulty,
  setHumanChoice as saveHumanChoice,
  setLastMode as saveLastMode,
  setSavedGame,
  setScores as saveScores,
} from '../utils/storage';
import { playInvalid, playPlace, playTap, playVictory } from '../utils/sound';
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
  if (choice === 'random') return Math.random() < 0.5 ? 'X' : 'O';
  return choice;
}

function settingsFromPrefs(modeOverride?: Mode): GameSettings {
  const mode = modeOverride ?? getLastMode();
  const humanChoice = getHumanChoice();
  return {
    mode,
    difficulty: getDifficulty(),
    humanChoice,
    humanSide: mode === 'ai' ? resolveSide(humanChoice) : 'X',
  };
}

interface PendingRequest {
  id: number;
  startedAt: number;
  difficulty: AiDifficulty;
}

export default function GameView({ onReturnHub }: GameViewProps) {
  const [initial] = useState(() => {
    const scores = getScores();
    const saved = getSavedGame();
    if (saved && Array.isArray(saved.state?.cells) && saved.state.cells.length === 9 && saved.settings) {
      return {
        settings: saved.settings,
        state: saved.state,
        past: Array.isArray(saved.past) ? saved.past : [],
        moves: Array.isArray(saved.moves) ? saved.moves : [],
        scores,
        gameId: typeof saved.gameId === 'number' ? saved.gameId : 1,
      };
    }
    return {
      settings: settingsFromPrefs(),
      state: createInitialState(),
      past: [] as GameState[],
      moves: [] as MoveRef[],
      scores,
      gameId: 1,
    };
  });

  const [settings, setSettingsState] = useState<GameSettings>(initial.settings);
  const [state, setState] = useState<GameState>(initial.state);
  const [past, setPast] = useState<GameState[]>(initial.past);
  const [moves, setMoves] = useState<MoveRef[]>(initial.moves);
  const [scores, setScoresState] = useState<MatchScores>(initial.scores);
  const [gameId, setGameId] = useState<number>(initial.gameId);
  const [thinking, setThinking] = useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [showLog, setShowLog] = useState<boolean>(false);
  const [errorCell, setErrorCell] = useState<number | null>(null);
  const [errorNonce, setErrorNonce] = useState<number>(0);

  const stateRef = useRef<GameState>(initial.state);
  const scoresRef = useRef<MatchScores>(initial.scores);
  const settingsRef = useRef<GameSettings>(initial.settings);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<number>(0);
  const pendingRef = useRef<PendingRequest | null>(null);
  const delayTimerRef = useRef<number | null>(null);

  const setGameState = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const applyScores = useCallback((next: MatchScores) => {
    scoresRef.current = next;
    setScoresState(next);
    saveScores(next);
  }, []);

  const commitResolvedMove = useCallback((next: GameState, move: MoveRef) => {
    const prev = stateRef.current;
    setPast((current) => [...current, prev]);
    setMoves((current) => [...current, move]);
    setGameState(next);
    setErrorCell(null);

    if (next.winner === 'X' || next.winner === 'O') {
      playVictory();
      const mode = settingsRef.current.mode;
      const board = scoresRef.current[mode];
      applyScores({ ...scoresRef.current, [mode]: { ...board, [next.winner]: board[next.winner] + 1 } });
    } else if (next.winner === 'D') {
      playTap();
      const mode = settingsRef.current.mode;
      const board = scoresRef.current[mode];
      applyScores({ ...scoresRef.current, [mode]: { ...board, D: board.D + 1 } });
    } else {
      playPlace(move.player);
    }
  }, [applyScores, setGameState]);

  const applyAiMove = useCallback((move: AiMove) => {
    const current = stateRef.current;
    if (current.winner !== null) return;
    const next = applyMove(current, move.cell);
    if (!next) return;
    commitResolvedMove(next, { cell: move.cell, player: current.nextTurn });
  }, [commitResolvedMove]);

  const scheduleApply = useCallback((move: AiMove | null, id: number) => {
    const pending = pendingRef.current;
    const startedAt = pending && pending.id === id ? pending.startedAt : performance.now();
    const difficulty = pending && pending.id === id ? pending.difficulty : settingsRef.current.difficulty;
    const targetMs = robotDelayMs(difficulty);
    const elapsed = performance.now() - startedAt;
    const waitMs = Math.max(0, targetMs - elapsed);
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    delayTimerRef.current = window.setTimeout(() => {
      delayTimerRef.current = null;
      if (requestIdRef.current !== id) return;
      pendingRef.current = null;
      setThinking(false);
      if (move) applyAiMove(move);
    }, waitMs);
  }, [applyAiMove]);

  const cancelAi = useCallback(() => {
    requestIdRef.current += 1;
    pendingRef.current = null;
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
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
        scheduleApply(event.data.move, event.data.requestId);
      };
      worker.onerror = () => {
        if (workerRef.current === worker) workerRef.current = null;
      };
      workerRef.current = worker;
      return worker;
    } catch {
      return null;
    }
  }, [scheduleApply]);

  const requestAiFor = useCallback((snapshot: GameState, difficulty: AiDifficulty) => {
    const id = requestIdRef.current + 1;
    requestIdRef.current = id;
    pendingRef.current = { id, startedAt: performance.now(), difficulty };
    setThinking(true);
    const worker = ensureWorker();
    if (worker) {
      worker.postMessage({ requestId: id, state: snapshot, difficulty });
      return;
    }
    window.setTimeout(() => {
      if (requestIdRef.current !== id) return;
      let move: AiMove | null = null;
      try {
        move = findAiMove(snapshot, difficulty);
      } catch {
        move = null;
      }
      scheduleApply(move, id);
    }, 40);
  }, [ensureWorker, scheduleApply]);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      pendingRef.current = null;
      if (delayTimerRef.current !== null) window.clearTimeout(delayTimerRef.current);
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

  const persistPrefs = useCallback((next: GameSettings) => {
    saveLastMode(next.mode);
    saveDifficulty(next.difficulty);
    saveHumanChoice(next.humanChoice);
  }, []);

  const startFresh = useCallback((nextSettings: GameSettings) => {
    cancelAi();
    settingsRef.current = nextSettings;
    setSettingsState(nextSettings);
    persistPrefs(nextSettings);
    setGameState(createInitialState());
    setPast([]);
    setMoves([]);
    setGameId((id) => id + 1);
    setConfirmOpen(false);
    setErrorCell(null);
    playTap();
  }, [cancelAi, persistPrefs, setGameState]);

  const changeMode = useCallback((mode: Mode) => {
    if (mode === settingsRef.current.mode) return;
    const current = settingsRef.current;
    startFresh({
      ...current,
      mode,
      humanSide: mode === 'ai' ? resolveSide(current.humanChoice) : 'X',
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

  const onCell = useCallback((cell: number) => {
    const current = stateRef.current;
    const currentSettings = settingsRef.current;
    if (current.winner !== null) return;
    if (currentSettings.mode === 'ai' && current.nextTurn !== currentSettings.humanSide) return;
    if (!isLegalMove(current, cell)) {
      playInvalid();
      setErrorCell(cell);
      setErrorNonce((n) => n + 1);
      return;
    }
    const next = applyMove(current, cell);
    if (!next) return;
    commitResolvedMove(next, { cell, player: current.nextTurn });
  }, [commitResolvedMove]);

  const undo = useCallback(() => {
    if (thinking) return;
    const currentSettings = settingsRef.current;
    const pops = currentSettings.mode === 'ai' ? 2 : 1;
    if (past.length < pops) return;
    cancelAi();
    const current = stateRef.current;
    if (current.winner !== null) {
      const mode = currentSettings.mode;
      const board = scoresRef.current[mode];
      const key = current.winner;
      const decremented = key === 'D' ? { ...board, D: Math.max(0, board.D - 1) } : { ...board, [key]: Math.max(0, board[key] - 1) };
      applyScores({ ...scoresRef.current, [mode]: decremented });
    }
    const restored = past[past.length - pops] as GameState;
    setGameState(restored);
    setPast(past.slice(0, past.length - pops));
    setMoves(moves.slice(0, moves.length - pops));
    setErrorCell(null);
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
    startFresh({
      ...current,
      humanSide: current.mode === 'ai' ? resolveSide(current.humanChoice) : 'X',
    });
  }, [startFresh]);

  const humanTurn = settings.mode === 'pvp' || state.nextTurn === settings.humanSide;
  const boardDisabled = thinking || state.winner !== null || !humanTurn;
  const undoDisabled = thinking || (settings.mode === 'ai' ? past.length < 2 : past.length === 0);
  const modeScores = scores[settings.mode];

  const turnText = state.winner !== null
    ? state.winner === 'D'
      ? 'Drawn game'
      : `${state.winner} wins`
    : thinking
      ? 'Robot is thinking…'
      : settings.mode === 'ai'
        ? state.nextTurn === settings.humanSide
          ? `Your turn — you are ${settings.humanSide}`
          : `Robot (${state.nextTurn}) to move`
        : `${state.nextTurn}’s turn`;

  return (
    <main className={styles.page}>
      <section className={styles.layout}>
        <div className={styles.boardPanel}>
          <div className={styles.turnRow} aria-live="polite">
            <span className={styles.turnPill}>{turnText}</span>
            {thinking ? <span className={styles.thinkingPill}>Thinking…</span> : null}
          </div>

          <div className={styles.boardStage}>
            <ClassicBoard state={state} disabledAll={boardDisabled} errorCell={errorCell} errorNonce={errorNonce} onCell={onCell} />
            {state.winner !== null ? (
              <div className={styles.gameOver} role="status">
                <span className={styles.gameOverBadge}>
                  {state.winner === 'D' ? 'Drawn' : `${state.winner} wins`}
                </span>
                <p className={styles.gameOverTitle}>
                  {state.winner === 'D'
                    ? 'Board full — honours even.'
                    : state.winningLine
                      ? `Winning line: ${state.winningLine.map((c) => c + 1).join(' · ')}`
                      : 'Three in a row.'}
                </p>
                <div className={styles.gameOverActions}>
                  <GlassButton variant="primary" onClick={rematch}>Rematch</GlassButton>
                  <GlassButton icon={<Home strokeWidth={1.75} size={16} aria-hidden="true" />} onClick={onReturnHub}>
                    Return to Hub
                  </GlassButton>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <aside className={styles.sidePanel} aria-label="Game controls and scores">
          <div className={styles.group}>
            <span className={styles.groupLabel}>Mode</span>
            <div className={styles.segmented} role="group" aria-label="Game mode">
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
                <div className={styles.segmented} role="group" aria-label="Your mark">
                  {(['X', 'O', 'random'] as HumanSideChoice[]).map((choice) => (
                    <GlassButton
                      key={choice}
                      variant={settings.humanChoice === choice ? 'primary' : 'secondary'}
                      aria-pressed={settings.humanChoice === choice}
                      onClick={() => changeHumanChoice(choice)}
                    >
                      {choice === 'random' ? 'Random' : choice}
                    </GlassButton>
                  ))}
                </div>
                <span className={styles.sideNote}>
                  You are <strong>{settings.humanSide}</strong>
                  {settings.humanChoice === 'random' ? ' (rolled this game)' : ''}
                </span>
              </div>
            </>
          ) : null}

          <div className={styles.group}>
            <span className={styles.groupLabel}>{settings.mode === 'pvp' ? 'PvP scoreboard' : 'Vs Robot scoreboard'}</span>
            <div className={styles.pills}>
              <ScorePill label="X Wins" value={modeScores.X} />
              <ScorePill label="O Wins" value={modeScores.O} />
              <ScorePill label="Draws" value={modeScores.D} />
            </div>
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

          <div className={styles.logBox}>
            <button
              type="button"
              className={styles.logToggle}
              aria-expanded={showLog}
              onClick={() => { setShowLog((v) => !v); playTap(); }}
            >
              <span>Move log · <span className="nums">{moves.length}</span></span>
              {showLog ? <ChevronUp strokeWidth={1.75} size={16} aria-hidden="true" /> : <ChevronDown strokeWidth={1.75} size={16} aria-hidden="true" />}
            </button>
            {showLog ? (
              moves.length === 0 ? (
                <p className={styles.logEmpty}>No moves yet. X opens anywhere.</p>
              ) : (
                <ol className={styles.logList}>
                  {moves.map((move, i) => (
                    <li key={i} className="nums">
                      {i + 1}. {move.player} → cell {move.cell + 1}
                    </li>
                  ))}
                </ol>
              )
            ) : null}
          </div>
        </aside>
      </section>
    </main>
  );
}
