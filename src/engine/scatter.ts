import type { CardId } from '../shared/ids.ts';
import type { QuestConfig, ScatterResult } from '../shared/types.ts';
import { gp } from '../shared/gp.ts';

export function countVisible(window: CardId[][], cardId: CardId): number {
  let count = 0;
  for (const column of window) {
    for (const cell of column) {
      if (cell === cardId) {
        count += 1;
      }
    }
  }
  return count;
}

export function evaluateScatter(
  window: CardId[][],
  config: QuestConfig,
  options: { inEncounter: boolean; forceTrigger: boolean },
): ScatterResult {
  const { scatter } = config;
  const count = countVisible(window, scatter.cardId);
  const naturallyTriggered = count >= scatter.triggerAt;
  const triggered = naturallyTriggered || options.forceTrigger;
  const retriggered = options.inEncounter && triggered;
  const awarded = triggered
    ? options.inEncounter
      ? scatter.retrigger.additionalFreeSpins
      : scatter.awardFreeSpins
    : 0;
  return {
    cardId: scatter.cardId,
    count,
    triggered,
    retriggered,
    freeSpinsAwarded: awarded,
  };
}

/** Scatter never pays GP in the initial Quests. */
export function scatterPay(_result: ScatterResult): ReturnType<typeof gp> {
  return gp(0);
}
