/** Fixed game settings. Puzzle #1 is the launch date (local calendar). */
export const GAME = {
  launch_date: '2026-12-16',
  rounds: 5,
  /** difficulty of each daily round, easy to hard */
  ramp: [1, 1, 2, 2, 3] as const,
  /** guesses allowed per round */
  tries: 2,
  /** points for a right answer on the first or second guess, or none */
  points: { first: 2, second: 1, wrong: 0 },
  share_url: 'laurenzthiele.github.io/Unmapped',
  /** a day's trip holds at most this many clues of one type */
  max_per_type: 2,
  /** and at most this many that look like signs (script and sign clues) */
  max_signs: 3,
  /** show the dev tools (skip to the next trip) on every build; turn off for launch */
  dev_tools: true,
};

export const MAX_DAY_SCORE = GAME.rounds * GAME.points.first;
