import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { evaluatePaylines, sumAwards } from '../src/engine/paylines.ts';
import { SeededRng } from '../src/engine/rng.ts';
import { gooseWishQuest } from '../src/quests/goose-wish/index.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { newId } from '../src/shared/ids.ts';
import type { CardId } from '../src/shared/ids.ts';
import type { EncounterState } from '../src/shared/types.ts';
import { buildPresentationPlan } from '../src/engine/presentation-plan.ts';

const wager = { paylineBlock: 10, gpPerLine: gp(1) };

function encounterStub(): EncounterState {
  return {
    encounterId: 'enc_caper',
    triggeringCommitId: 'cmt_caper',
    lockedWager: wager,
    remaining: 9,
    completed: 0,
    awarded: 15,
    encounterWin: gp(0),
    moduleState: {},
  };
}

/**
 * Top row is a 3-Rogue. Bottom row is a 3-Tower. Reel 5 middle is Goose+Egg.
 * Caper of an unrelated middle Card must still pay those whole-screen lines.
 */
const caperWindow: CardId[][] = [
  ['rogue', 'cleric', 'tower'],
  ['rogue', 'cleric', 'tower'],
  ['rogue', 'ring', 'tower'],
  ['wizard', 'ring', 'feather'],
  ['wizard', 'goose', 'feather'],
];

describe('Goose Caper whole-screen payouts', () => {
  it('evaluates the entire temporary window and pays pre-existing lines again', () => {
    const original = evaluatePaylines(caperWindow, gooseWishQuest.config, wager);
    const topRogue = original.find((row) => row.paylineId === 2 && row.direction === 'L2R');
    expect(topRogue?.cardId).toBe('rogue');
    expect(topRogue?.matchCount).toBe(3);
    expect(topRogue?.award).toBe(4);

    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager,
      intent: 'freeSpin',
      encounter: encounterStub(),
      rng: new SeededRng(1),
      debug: {
        forceWindow: caperWindow,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 1 },
      },
    });

    const liveSteps = outcome.caperSteps.filter((step) => !step.skipped);
    expect(liveSteps.length).toBeGreaterThan(0);
    for (const step of liveSteps) {
      const independent = evaluatePaylines(step.window, gooseWishQuest.config, wager);
      expect(step.paylineResults).toEqual(independent);
      expect(step.stepAward).toBe(sumAwards(independent));
      expect(step.paylineResults.length).toBeGreaterThan(1);
    }

    const unrelated = liveSteps.find((step) => step.reelIndex === 3 && step.row === 1);
    expect(unrelated).toBeTruthy();
    const repeated = unrelated?.paylineResults.find((row) => row.paylineId === 2 && row.direction === 'L2R');
    expect(repeated?.award).toBe(4);
    expect(repeated?.cardId).toBe('rogue');
  });

  it('pays the newly evaluated amount when Goose improves a line', () => {
    const improved: CardId[][] = [
      ['rogue', 'cleric', 'tower'],
      ['rogue', 'cleric', 'tower'],
      ['rogue', 'ring', 'tower'],
      ['rogue', 'ring', 'feather'],
      ['fighter', 'goose', 'feather'],
    ];
    const before = evaluatePaylines(improved, gooseWishQuest.config, wager);
    const originalTop = before.find((row) => row.paylineId === 2 && row.direction === 'L2R');
    expect(originalTop?.matchCount).toBe(4);
    expect(originalTop?.award).toBe(12);

    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager,
      intent: 'freeSpin',
      encounter: encounterStub(),
      rng: new SeededRng(1),
      debug: {
        forceWindow: improved,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 1 },
      },
    });
    const step = outcome.caperSteps.find((row) => row.reelIndex === 4 && row.row === 0);
    expect(step?.skipped).toBe(false);
    const upgraded = step?.paylineResults.find((row) => row.paylineId === 2 && row.direction === 'L2R');
    expect(upgraded?.matchCount).toBe(5);
    expect(upgraded?.award).toBe(25);
    expect(upgraded?.award).toBeGreaterThan(originalTop?.award ?? 0);
  });

  it('includes Caper start/total presentation commands without changing settlement', () => {
    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager,
      intent: 'freeSpin',
      encounter: encounterStub(),
      rng: new SeededRng(1),
      debug: {
        forceWindow: caperWindow,
        forceModifier: { id: 'golden_egg', reelIndex: 4, row: 1 },
      },
    });
    const plan = buildPresentationPlan(outcome);
    expect(plan.some((command) => command.type === 'showCaperStart')).toBe(true);
    expect(plan.filter((command) => command.type === 'caperStep')).toHaveLength(outcome.caperSteps.length);
    const total = plan.find((command) => command.type === 'showCaperTotal');
    const caperAward = outcome.caperSteps.reduce((sum, step) => gp(sum + step.stepAward), gp(0));
    expect(total).toEqual({ type: 'showCaperTotal', amount: caperAward });
  });
});

describe('Caper and Encounter settlement stay on commit', () => {
  it('does not duplicate Caper or Encounter credit on acknowledge or refresh', async () => {
    const persistence = new MemoryPersistence();
    const service = new LocalGameService({
      persistence,
      developerMode: true,
      seededSeed: 8,
    });
    const adventurer = await service.createAdventurer('CaperAck');
    await service.setWager(adventurer.id, 'goose-wish', { paylineBlock: 10, gpPerLine: gp(1) });
    await service.applyDeveloperCommand(adventurer.id, 'goose-wish', { type: 'forceEncounter' });
    const trigger = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      intent: 'baseSpin',
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
    });
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      commitId: trigger.commitId,
    });
    await service.beginEncounterPlay(adventurer.id, 'goose-wish');
    await service.applyDeveloperCommand(adventurer.id, 'goose-wish', { type: 'forceGoldenEggGoose' });
    const gpBefore = (await service.getTreasury(adventurer.id)).gpBalance;
    const free = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      intent: 'freeSpin',
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
    });
    expect(free.outcome.caperSteps.some((step) => !step.skipped)).toBe(true);
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(gpBefore);
    const presenting = await service.enterQuest(adventurer.id, 'goose-wish');
    expect(presenting.phase).toBe('presenting');
    expect(presenting.gpBalance).toBe(gpBefore);
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      commitId: free.commitId,
    });
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(gpBefore);
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      commitId: free.commitId,
    });
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(gpBefore);
    const restored = await service.enterQuest(adventurer.id, 'goose-wish');
    expect(restored.gpBalance).toBe(gpBefore);
    expect(restored.encounter?.encounterWin).toBe(free.encounterWinAfter);
  });
});
