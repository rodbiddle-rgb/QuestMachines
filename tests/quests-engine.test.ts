import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { SeededRng } from '../src/engine/rng.ts';
import { canChangeWager, phaseAfterAcknowledge } from '../src/engine/state-machine.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { gooseWishQuest } from '../src/quests/goose-wish/index.ts';
import { gooseCaperPolicy } from '../src/quests/goose-wish/caper.ts';
import type { EncounterState } from '../src/shared/types.ts';
import type { CardId } from '../src/shared/ids.ts';

const wager = { paylineBlock: 20, gpPerLine: gp(1) };

function encounterStub(): EncounterState {
  return {
    encounterId: 'enc_test',
    triggeringCommitId: 'cmt_test',
    lockedWager: wager,
    remaining: 9,
    completed: 0,
    awarded: 15,
    encounterWin: gp(0),
    moduleState: { survivorQuest: { target: 15, found: 0, completed: false } },
  };
}

describe('scatter and retrigger', () => {
  it('does not trigger on 1–2 Hiding Places', () => {
    const window: CardId[][] = [
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
    ];
    const { outcome } = evaluate({
      definition: orcAttackQuest,
      wager,
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: { forceWindow: window },
    });
    expect(outcome.scatter.count).toBe(2);
    expect(outcome.encounterTriggered).toBe(false);
  });

  it('triggers Encounter on 3+ and does not extra-pay 4/5', () => {
    const window: CardId[][] = [
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
    ];
    const { outcome } = evaluate({
      definition: orcAttackQuest,
      wager,
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: { forceWindow: window },
    });
    expect(outcome.scatter.count).toBe(4);
    expect(outcome.encounterTriggered).toBe(true);
    expect(outcome.scatter.freeSpinsAwarded).toBe(15);
  });

  it('adds 15 remaining on retrigger without double-consuming (8 + 15 = 23)', () => {
    const window: CardId[][] = [
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
    ];
    const { encounter } = evaluate({
      definition: orcAttackQuest,
      wager,
      intent: 'freeSpin',
      encounter: encounterStub(),
      rng: new SeededRng(1),
      debug: { forceWindow: window },
    });
    expect(encounter?.remaining).toBe(23);
    expect(encounter?.completed).toBe(1);
    expect(encounter?.awarded).toBe(30);
  });
});

describe('state machine helpers', () => {
  it('locks wager outside Ready', () => {
    expect(canChangeWager('ready')).toBe(true);
    expect(canChangeWager('encounterReady')).toBe(false);
    expect(canChangeWager('presenting')).toBe(false);
  });

  it('returns to EncounterReady after a Free Spin that has remaining', () => {
    expect(
      phaseAfterAcknowledge({
        intent: 'freeSpin',
        encounterTriggered: false,
        needsChoice: false,
        encounterEnded: false,
      }),
    ).toBe('encounterReady');
  });

  it('waits for Begin Encounter after a triggering base Spin', () => {
    expect(
      phaseAfterAcknowledge({
        intent: 'baseSpin',
        encounterTriggered: true,
        needsChoice: false,
        encounterEnded: false,
      }),
    ).toBe('awaitingEncounterStart');
    expect(
      phaseAfterAcknowledge({
        intent: 'baseSpin',
        encounterTriggered: true,
        needsChoice: true,
        encounterEnded: false,
      }),
    ).toBe('awaitingEncounterChoice');
  });
});

describe('Caper', () => {
  it('traverses R5→R1 and skips Goose/Wish without RNG or Egg awards', () => {
    const window: CardId[][] = [
      ['rogue', 'fighter', 'wish'],
      ['rogue', 'goose', 'rogue'],
      ['wizard', 'wizard', 'wizard'],
      ['cleric', 'cleric', 'cleric'],
      ['goose', 'ring', 'tower'],
    ];
    const ctxEncounter: EncounterState = {
      encounterId: 'e',
      triggeringCommitId: 'c',
      lockedWager: { paylineBlock: 10, gpPerLine: gp(1) },
      remaining: 8,
      completed: 1,
      awarded: 15,
      encounterWin: gp(0),
      moduleState: {},
    };
    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
      intent: 'freeSpin',
      encounter: ctxEncounter,
      rng: new SeededRng(99),
      debug: {
        forceWindow: window,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 0 },
      },
    });
    expect(outcome.caperSteps).toHaveLength(15);
    expect(outcome.caperSteps[0]?.reelIndex).toBe(4);
    expect(outcome.caperSteps[0]?.row).toBe(0);
    expect(outcome.caperSteps[0]?.skipped).toBe(true);
    const wishSkip = outcome.caperSteps.find((step) => step.reelIndex === 0 && step.row === 2);
    expect(wishSkip?.skipped).toBe(true);
    expect(outcome.extraAwards.every((award) => award.kind !== 'golden_egg' || outcome.evaluationMode !== 'caperTemporary')).toBe(
      true,
    );
    const evaluatedSteps = outcome.caperSteps.filter((step) => !step.skipped);
    expect(evaluatedSteps.length).toBeGreaterThan(0);
    for (const step of evaluatedSteps) {
      expect(step.window[step.reelIndex]?.[step.row]).toBe('goose');
    }
  });

  it('does not trigger Caper in the base game', () => {
    const window: CardId[][] = [
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['goose', 'goose', 'goose'],
    ];
    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: {
        forceWindow: window,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 0 },
      },
    });
    expect(outcome.caperSteps).toHaveLength(0);
  });

  it('exposes shouldTrigger only when Egg sits on a Goose during Encounter', () => {
    expect(
      gooseCaperPolicy.shouldTrigger({
        config: gooseWishQuest.config,
        window: [
          ['rogue', 'rogue', 'rogue'],
          ['rogue', 'rogue', 'rogue'],
          ['rogue', 'rogue', 'rogue'],
          ['rogue', 'rogue', 'rogue'],
          ['goose', 'ring', 'ring'],
        ],
        mode: 'freeSpinStatic',
        wager: { paylineBlock: 10, gpPerLine: gp(1) },
        modifiers: [{ id: 'golden_egg', reelIndex: 4, row: 0 }],
        paylineResults: [],
        inEncounter: true,
        encounter: encounterStub(),
      }),
    ).toBe(true);
  });
});

describe('Golden Egg', () => {
  it('pays per qualifying L→R 5-oak and ignores R→L', () => {
    const window: CardId[][] = [
      ['apprentice', 'apprentice', 'apprentice'],
      ['apprentice', 'apprentice', 'apprentice'],
      ['apprentice', 'apprentice', 'apprentice'],
      ['apprentice', 'apprentice', 'apprentice'],
      ['apprentice', 'apprentice', 'apprentice'],
    ];
    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: {
        forceWindow: window,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 1 },
      },
    });
    const line = outcome.paylineResults.find((row) => row.direction === 'L2R' && row.paylineId === 1);
    expect(line?.award).toBe(1200);
    const egg = outcome.extraAwards.filter((award) => award.kind === 'golden_egg');
    expect(egg).toHaveLength(1);
    expect(egg[0]?.amount).toBe(2400);
    expect(egg[0]?.direction).toBe('L2R');
  });
});
