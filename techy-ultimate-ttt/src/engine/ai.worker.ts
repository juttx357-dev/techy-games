import { findAiMove } from './ai';
import type { AiMove } from './ai';
import type { AiDifficulty, GameState } from './types';

export interface AiRequest {
  requestId: number;
  state: GameState;
  difficulty: AiDifficulty;
}

export interface AiResponse {
  requestId: number;
  move: AiMove | null;
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<AiRequest>) => void) | null;
  postMessage: (message: AiResponse) => void;
}

const scope = self as unknown as WorkerScope;

scope.onmessage = (event: MessageEvent<AiRequest>): void => {
  const { requestId, state, difficulty } = event.data;
  let move: AiMove | null = null;
  try {
    move = findAiMove(state, difficulty);
  } catch {
    move = null;
  }
  scope.postMessage({ requestId, move });
};
