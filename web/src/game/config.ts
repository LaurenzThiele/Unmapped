import raw from '../generated/game-config.json';

export interface GameConfig {
  launch_date: string;
  rounds: number;
  round_multipliers: number[];
  clue_order: string[];
  clue_caps: number[];
  distance: { half_km: number; full_km: number; power: number };
  share_url: string;
}

export const GAME: GameConfig = raw as GameConfig;
