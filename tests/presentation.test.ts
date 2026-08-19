import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { buildPresentationPlan } from '../src/engine/presentation-plan.ts';
import { SeededRng } from '../src/engine/rng.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { paylineWinText, spinTotalText } from '../src/client/quest-host/win-copy.ts';

const fiveRoguesMiddle: string[][] = [
  ['grunt', 'rogue', 'fighter'],
  ['grunt', 'rogue', 'fighter'],
  ['grunt', 'rogue', 'fighter'],
  ['grunt', 'rogue', 'fighter'],
  ['grunt', 'rogue', 'fighter'],
];

describe('win presentation plan', () => {
  it('lists each winning payline then Total Spin Win', () => {
    const { outcome } = evaluate({
      definition: orcAttackQuest,
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: { forceWindow: fiveRoguesMiddle },
    });
    const wins = outcome.paylineResults.filter((result) => result.award > 0);
    expect(wins.length).toBeGreaterThan(0);
    expect(outcome.spinAward).toBeGreaterThan(0);

    const plan = buildPresentationPlan(outcome);
    const highlights = plan.filter((command) => command.type === 'highlightPayline');
    expect(highlights).toHaveLength(wins.length);
    expect(highlights.map((command) => command.result.paylineId)).toEqual(wins.map((result) => result.paylineId));
    const total = plan.find((command) => command.type === 'showSpinTotal');
    expect(total).toEqual({ type: 'showSpinTotal', amount: outcome.spinAward });
    const totalIndex = plan.findIndex((command) => command.type === 'showSpinTotal');
    const lastHighlight = plan.map((command) => command.type).lastIndexOf('highlightPayline');
    expect(totalIndex).toBeGreaterThan(lastHighlight);

    const firstWin = wins[0];
    if (!firstWin) {
      throw new Error('expected a payline win');
    }
    expect(paylineWinText(firstWin, 'Rogue')).toMatch(/Line 1/);
    expect(paylineWinText(firstWin, 'Rogue')).toMatch(/\+.*GP/);
    expect(spinTotalText(outcome.spinAward)).toBe(`Total Spin Win ${outcome.spinAward} GP`);
  });
});
