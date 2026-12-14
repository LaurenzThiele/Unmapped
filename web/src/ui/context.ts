import type { PuzzleIndex } from '../game/puzzle';
import type { Store } from '../state/storage';

export interface Ctx {
  store: Store;
  /** Today's daily puzzle number (local calendar). */
  today: number;
  index: PuzzleIndex;
  applySettings(): void;
  navigate(hash: string): void;
}
