import type { PaylineResult } from './types.ts';

/** Highest award first, then payline id, then direction. */
export function sortPaylinesHighestFirst(results: readonly PaylineResult[]): PaylineResult[] {
  return results
    .filter((result) => result.award > 0)
    .slice()
    .sort((a, b) => {
      if (a.award !== b.award) {
        return b.award - a.award;
      }
      if (a.paylineId !== b.paylineId) {
        return a.paylineId - b.paylineId;
      }
      return a.direction.localeCompare(b.direction);
    });
}
