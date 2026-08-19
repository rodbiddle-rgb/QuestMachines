import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { newId } from '../src/shared/ids.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';

describe('playthroughs through GameService', () => {
  it('plays ORC ATTACK Encounter choice and Free Spin', async () => {
    const service = new LocalGameService({
      persistence: new MemoryPersistence(),
      seededSeed: 3,
      developerMode: true,
    });
    const adventurer = await service.createAdventurer('OrcTester');
    await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 5, gpPerLine: gp(1) });
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceEncounter' });
    const spin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 5, gpPerLine: gp(1) },
    });
    expect(spin.outcome.encounterTriggered).toBe(true);
    await service.acknowledge({ adventurerId: adventurer.id, questId: 'orc-attack', commitId: spin.commitId });
    const choosing = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(choosing.phase).toBe('awaitingEncounterChoice');
    await expect(service.beginEncounterPlay(adventurer.id, 'orc-attack')).rejects.toThrow(
      /Encounter play cannot begin yet/,
    );
    const ready = await service.chooseEncounterOption({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      choiceId: '15',
    });
    expect(ready.phase).toBe('awaitingEncounterStart');
    expect(ready.encounter?.remaining).toBe(15);
    await expect(
      service.commitSpin({
        requestId: newId('req'),
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        intent: 'freeSpin',
        wager: { paylineBlock: 5, gpPerLine: gp(1) },
      }),
    ).rejects.toThrow(/Cannot free-spin/);
    const started = await service.beginEncounterPlay(adventurer.id, 'orc-attack');
    expect(started.phase).toBe('encounterReady');
    expect(started.pendingCommit).toBeNull();
    const free = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'freeSpin',
      wager: { paylineBlock: 5, gpPerLine: gp(1) },
    });
    expect(free.intent).toBe('freeSpin');
    expect(free.totalWager).toBe(0);
    expect(free.encounter?.remaining).toBe(14);
    await service.acknowledge({ adventurerId: adventurer.id, questId: 'orc-attack', commitId: free.commitId });
    const after = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(after.phase).toBe('encounterReady');
    const freeTwo = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'freeSpin',
      wager: { paylineBlock: 5, gpPerLine: gp(1) },
    });
    expect(freeTwo.encounter?.remaining).toBe(13);
    await service.acknowledge({ adventurerId: adventurer.id, questId: 'orc-attack', commitId: freeTwo.commitId });
  });

  it('adds retriggered Free Spins to Remaining without a new Begin Encounter', async () => {
    const service = new LocalGameService({
      persistence: new MemoryPersistence(),
      seededSeed: 3,
      developerMode: true,
    });
    const adventurer = await service.createAdventurer('Retrigger');
    await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 1, gpPerLine: gp(1) });
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceEncounter' });
    const spin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    await service.acknowledge({ adventurerId: adventurer.id, questId: 'orc-attack', commitId: spin.commitId });
    await service.chooseEncounterOption({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      choiceId: '15',
    });
    await service.beginEncounterPlay(adventurer.id, 'orc-attack');
    const hiding: string[][] = [
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['hiding_place', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
      ['rogue', 'rogue', 'rogue'],
    ];
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceWindow', window: hiding });
    const retrigger = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'freeSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(retrigger.outcome.scatter.retriggered).toBe(true);
    expect(retrigger.encounter?.remaining).toBe(29);
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      commitId: retrigger.commitId,
    });
    const resumed = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(resumed.phase).toBe('encounterReady');
    const next = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'freeSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(next.encounter?.remaining).toBe(28);
    expect(typeof resumed.encounter?.moduleState['questTarget']).toBe('number');
  });

  it('plays GOOSE WISH Caper from a forced Golden-Egg Goose', async () => {
    const service = new LocalGameService({
      persistence: new MemoryPersistence(),
      seededSeed: 8,
      developerMode: true,
    });
    const adventurer = await service.createAdventurer('GooseTester');
    await service.setWager(adventurer.id, 'goose-wish', { paylineBlock: 10, gpPerLine: gp(1) });
    await service.applyDeveloperCommand(adventurer.id, 'goose-wish', { type: 'forceEncounter' });
    const trigger = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      intent: 'baseSpin',
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
    });
    await service.acknowledge({ adventurerId: adventurer.id, questId: 'goose-wish', commitId: trigger.commitId });
    const intro = await service.enterQuest(adventurer.id, 'goose-wish');
    expect(intro.phase).toBe('awaitingEncounterStart');
    await expect(
      service.commitSpin({
        requestId: newId('req'),
        adventurerId: adventurer.id,
        questId: 'goose-wish',
        intent: 'freeSpin',
        wager: { paylineBlock: 10, gpPerLine: gp(1) },
      }),
    ).rejects.toThrow(/Cannot free-spin/);
    const ready = await service.beginEncounterPlay(adventurer.id, 'goose-wish');
    expect(ready.phase).toBe('encounterReady');
    await service.applyDeveloperCommand(adventurer.id, 'goose-wish', { type: 'forceGoldenEggGoose' });
    const free = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      intent: 'freeSpin',
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
    });
    expect(free.outcome.caperSteps).toHaveLength(15);
    expect(free.outcome.caperSteps.some((step) => !step.skipped)).toBe(true);
    expect(free.outcome.extraAwards.every((award) => award.kind !== 'golden_egg' || free.outcome.evaluationMode !== 'caperTemporary')).toBe(
      true,
    );
  });
});
