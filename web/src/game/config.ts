/** Fixed game settings. Puzzle #1 is the launch date (local calendar). */
export const GAME = {
  launch_date: '2026-12-16',
  /** guesses for the daily mystery country; each wrong one reveals the next clue */
  guesses: 5,
  /** a country needs this many clues to be a daily mystery */
  min_clues: 5,
  /** practice: guesses allowed per clue */
  tries: 2,
  /** practice: points for a right answer on the first or second guess, or none */
  points: { first: 2, second: 1, wrong: 0 },
  share_url: 'laurenzthiele.github.io/Unmapped',
  /** show the dev tools (skip to the next day) on every build; turn off for launch */
  dev_tools: true,
};
