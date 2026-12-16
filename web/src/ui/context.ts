import type { Store } from '../state/storage';

export interface Ctx {
  store: Store;
  /** Today's daily puzzle number (local calendar). */
  today: number;
  applySettings(): void;
  navigate(hash: string): void;
}
