import { findBestMove } from './search';
import type { AiMove, Difficulty } from './search';

export interface AiRequest {
  requestId: number;
  fen: string;
  level: Difficulty;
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
  const { requestId, fen, level } = event.data;
  let move: AiMove | null = null;
  try {
    move = findBestMove(fen, level);
  } catch {
    move = null;
  }
  scope.postMessage({ requestId, move });
};
