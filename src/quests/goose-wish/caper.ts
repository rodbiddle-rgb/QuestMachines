import { gp } from '../../shared/gp.ts';
import type { CardId } from '../../shared/ids.ts';
import type { CaperStep } from '../../shared/types.ts';
import { evaluatePaylines, sumAwards } from '../../engine/paylines.ts';
import type { FreeSpinStaticContext, SubEncounterPolicy } from '../../engine/policies.ts';

function eggOnWild(ctx: FreeSpinStaticContext): boolean {
  const egg = ctx.modifiers.find((placement) => placement.id === 'golden_egg');
  if (!egg) {
    return false;
  }
  const column = ctx.window[egg.reelIndex];
  const card = column?.[egg.row];
  return card === ctx.config.wild.cardId;
}

function cloneWindow(window: CardId[][]): CardId[][] {
  return window.map((column) => [...column]);
}

/**
 * Theatrical Caper: traverse Reel 5 → Reel 1, top to bottom.
 * Each eligible cell is a separate ordinary payline evaluation of a temporary window.
 * No RNG, wager, scatter, Egg bonus, or Free Spin consumption.
 */
export const gooseCaperPolicy: SubEncounterPolicy = {
  id: 'goose-caper',
  shouldTrigger(ctx) {
    return ctx.inEncounter && eggOnWild(ctx);
  },
  resolve(ctx: FreeSpinStaticContext): CaperStep[] {
    const steps: CaperStep[] = [];
    const reelCount = ctx.config.layout.reelCount;
    const rowCount = ctx.config.layout.rowCount;
    const wildId = ctx.config.wild.cardId;
    const scatterId = ctx.config.scatter.cardId;

    for (let reel = reelCount - 1; reel >= 0; reel -= 1) {
      for (let row = 0; row < rowCount; row += 1) {
        const column = ctx.window[reel];
        const card = column?.[row];
        if (card === undefined) {
          throw new Error(`Caper missing cell r${reel} row ${row}`);
        }
        if (card === wildId) {
          steps.push({
            reelIndex: reel,
            row,
            skipped: true,
            skipReason: 'goose',
            window: cloneWindow(ctx.window),
            paylineResults: [],
            stepAward: gp(0),
          });
          continue;
        }
        if (card === scatterId) {
          steps.push({
            reelIndex: reel,
            row,
            skipped: true,
            skipReason: 'wish',
            window: cloneWindow(ctx.window),
            paylineResults: [],
            stepAward: gp(0),
          });
          continue;
        }

        const mutated = cloneWindow(ctx.window);
        const mutatedColumn = mutated[reel];
        if (!mutatedColumn) {
          throw new Error('Caper mutation lost a reel');
        }
        mutatedColumn[row] = wildId;
        const paylineResults = evaluatePaylines(mutated, ctx.config, ctx.wager);
        steps.push({
          reelIndex: reel,
          row,
          skipped: false,
          window: mutated,
          paylineResults,
          stepAward: sumAwards(paylineResults),
        });
      }
    }
    return steps;
  },
};
