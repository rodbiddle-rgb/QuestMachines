import { gp } from '../../shared/gp.ts';
import type { ExtraAward, GoldenEggModifierConfig, ModifierPlacement } from '../../shared/types.ts';
import type { ExtraAwardPolicy, EvaluationContext, ModifierPolicy, WindowContext } from '../../engine/policies.ts';
import type { Rng } from '../../engine/rng.ts';

function eggConfig(ctx: { config: { modifiers?: { id: string }[] } }): GoldenEggModifierConfig {
  const found = ctx.config.modifiers?.find((row): row is GoldenEggModifierConfig => row.id === 'golden_egg');
  if (!found) {
    throw new Error('Golden Egg policy attached to a Quest without golden_egg modifier config');
  }
  return found;
}

export const goldenEggModifierPolicy: ModifierPolicy = {
  id: 'golden_egg',
  apply(ctx: WindowContext, rng: Rng): ModifierPlacement[] {
    const modifier = eggConfig(ctx);
    if (rng.nextInt(10_000) >= modifier.probabilityPerTenThousand) {
      return [];
    }
    const row = rng.nextInt(ctx.config.layout.rowCount);
    return [{ id: 'golden_egg', reelIndex: modifier.reelIndex, row }];
  },
};

export const goldenEggBonusPolicy: ExtraAwardPolicy = {
  id: 'golden_egg_bonus',
  evaluate(ctx: EvaluationContext): ExtraAward[] {
    if (ctx.mode === 'caperTemporary') {
      return [];
    }
    const modifier = eggConfig(ctx);
    const egg = ctx.modifiers.find((placement) => placement.id === 'golden_egg');
    if (!egg) {
      return [];
    }
    const awards: ExtraAward[] = [];
    for (const line of ctx.paylineResults) {
      if (!modifier.qualifyingDirections.includes(line.direction)) {
        continue;
      }
      if (line.matchCount < modifier.qualifyingMinMatch) {
        continue;
      }
      const completing = line.cells[line.cells.length - 1];
      if (!completing || completing.reel !== egg.reelIndex || completing.row !== egg.row) {
        continue;
      }
      awards.push({
        kind: 'golden_egg',
        amount: gp(line.award * modifier.qualifyingPaylineMultiplier),
        paylineId: line.paylineId,
        direction: line.direction,
        note: `Golden Egg ${modifier.qualifyingPaylineMultiplier}× on line ${line.paylineId}`,
      });
    }
    return awards;
  },
};
