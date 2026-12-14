import {
  simulateSpatialMatch,
  type SimMatchEvent,
  type SimMatchResult,
  type SimPlayerInput,
  type SimSideInput,
} from "@/lib/manager/match-sim";

export type SidePlayer = SimPlayerInput;
export type Side = SimSideInput;

/**
 * One line of the chronicle. Stored as data (not as text) so the page can tell it in the language
 * of the reader. `p` is the player's surname, `a` the assisting player's.
 */
export type MatchEvent = SimMatchEvent;

export type MatchResult = SimMatchResult;

/**
 * Plays a match on a 120×90m virtual pitch with 22 autonomous player agents, 20-zone tactical
 * pass matrices, distance-based shooting, shot-type goalkeeper saves, dynamic stamina fatigue,
 * and probabilistic skill duels. The same seed and sides always give the same match.
 */
export function simulateMatch(seed: string, home: Side, away: Side): MatchResult {
  return simulateSpatialMatch(seed, home, away);
}
