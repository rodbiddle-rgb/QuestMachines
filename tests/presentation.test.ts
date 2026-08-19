import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { buildPresentationPlan } from '../src/engine/presentation-plan.ts';
import { SeededRng } from '../src/engine/rng.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { paylineWinText, spinTotalText } from '../src/client/quest-host/win-copy.ts';
import { sortPaylinesHighestFirst } from '../src/shared/win-order.ts';
import { shouldAutoCommitFreeSpin } from '../src/client/quest-host/encounter-autoplay.ts';
import type { QuestSessionView } from '../src/shared/types.ts';

const stackedWindow: string[][] = [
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
      debug: { forceWindow: stackedWindow },
    });
    const wins = sortPaylinesHighestFirst(outcome.paylineResults);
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

  it('orders multiple winning lines highest award first and keeps Total Spin Win', () => {
    const { outcome } = evaluate({
      definition: orcAttackQuest,
      wager: { paylineBlock: 5, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: { forceWindow: stackedWindow },
    });
    const ordered = sortPaylinesHighestFirst(outcome.paylineResults);
    expect(ordered.length).toBeGreaterThan(1);
    const plan = buildPresentationPlan(outcome);
    const highlights = plan.filter((command) => command.type === 'highlightPayline');
    expect(highlights.map((command) => command.result.award)).toEqual(ordered.map((result) => result.award));
    expect(ordered[0]?.award ?? 0).toBeGreaterThanOrEqual(ordered[1]?.award ?? 0);
    expect(plan.some((command) => command.type === 'showSpinTotal')).toBe(true);
  });
});

describe('encounter auto-play director', () => {
  const base = {
    adventurerId: 'adv',
    questId: 'orc-attack',
    wager: { paylineBlock: 1, gpPerLine: gp(1) },
    gpBalance: gp(2000),
    pendingCommit: null,
    lastOutcome: null,
  };

  it('starts Free Spin 1 only after Begin Encounter leaves the session encounterReady', () => {
    const waiting: QuestSessionView = {
      ...base,
      phase: 'awaitingEncounterStart',
      encounter: {
        encounterId: 'enc',
        triggeringCommitId: 'c',
        lockedWager: base.wager,
        remaining: 15,
        completed: 0,
        awarded: 15,
        encounterWin: gp(0),
        moduleState: {},
      },
    };
    expect(shouldAutoCommitFreeSpin(waiting, false)).toBe(false);
    expect(
      shouldAutoCommitFreeSpin({ ...waiting, phase: 'encounterReady' }, false),
    ).toBe(true);
    expect(
      shouldAutoCommitFreeSpin({ ...waiting, phase: 'encounterReady' }, true),
    ).toBe(false);
  });

  it('continues while Remaining is above zero and stops when the Encounter has ended', () => {
    const playing: QuestSessionView = {
      ...base,
      phase: 'encounterReady',
      encounter: {
        encounterId: 'enc',
        triggeringCommitId: 'c',
        lockedWager: base.wager,
        remaining: 6,
        completed: 9,
        awarded: 15,
        encounterWin: gp(100),
        moduleState: { questFound: 15, questTarget: 15 },
      },
    };
    expect(shouldAutoCommitFreeSpin(playing, false)).toBe(true);
    expect(
      shouldAutoCommitFreeSpin(
        {
          ...playing,
          encounter: playing.encounter ? { ...playing.encounter, remaining: 0 } : null,
        },
        false,
      ),
    ).toBe(false);
    expect(shouldAutoCommitFreeSpin({ ...playing, phase: 'ready', encounter: null }, false)).toBe(false);
  });
});
