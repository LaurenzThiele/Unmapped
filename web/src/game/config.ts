/** Fixed game settings. Puzzle #1 is the launch date (local calendar). */
export const GAME = {
  launch_date: '2026-12-16',
  rounds: 5,
  /** difficulty of each daily round, easy to hard */
  ramp: [1, 1, 2, 2, 3] as const,
  points: { correct: 2, hint: 1, wrong: 0 },
  share_url: 'laurenzthiele.github.io/Unmapped',
};

export const MAX_DAY_SCORE = GAME.rounds * GAME.points.correct;
