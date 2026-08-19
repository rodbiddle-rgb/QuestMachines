import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { newId } from '../src/shared/ids.ts';
import { evaluate } from '../src/engine/evaluate.ts';
import { SeededRng } from '../src/engine/rng.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { GameServiceError } from '../src/shared/types.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { gooseWishQuest } from '../src/quests/goose-wish/index.ts';

describe('Quest-driven modifiers', () => {
  it('never generates a Modifier on ORC ATTACK, including debug overrides', () => {
    const placement = { id: 'golden_egg', reelIndex: 4, row: 1 };
    const forced = evaluate({
      definition: orcAttackQuest,
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(7),
      debug: { forceModifier: placement, forceGoldenEggGoose: true },
    });
    expect(forced.outcome.modifiers).toEqual([]);

    for (let seed = 1; seed <= 40; seed += 1) {
      const { outcome } = evaluate({
        definition: orcAttackQuest,
        wager: { paylineBlock: 1, gpPerLine: gp(1) },
        intent: 'baseSpin',
        encounter: null,
        rng: new SeededRng(seed),
      });
      expect(outcome.modifiers).toEqual([]);
    }
  });

  it('still allows Golden Egg on GOOSE WISH when the Quest config permits it', () => {
    const { outcome } = evaluate({
      definition: gooseWishQuest,
      wager: { paylineBlock: 10, gpPerLine: gp(1) },
      intent: 'baseSpin',
      encounter: null,
      rng: new SeededRng(1),
      debug: { forceModifier: { id: 'golden_egg', reelIndex: 4, row: 1 } },
    });
    expect(outcome.modifiers).toEqual([{ id: 'golden_egg', reelIndex: 4, row: 1 }]);
  });
});

describe('Developer Arm Encounter', () => {
  it('forces the next Spin then is consumed', async () => {
    const service = new LocalGameService({
      persistence: new MemoryPersistence(),
      developerMode: true,
      seededSeed: 2,
    });
    const adventurer = await service.createAdventurer('Force');
    await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 1, gpPerLine: gp(1) });
    const armed = await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceEncounter' });
    expect(armed.armedDebug?.forceEncounter).toBe(true);

    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(committed.outcome.encounterTriggered).toBe(true);
    const after = await service.inspect(adventurer.id, 'orc-attack');
    expect(after.armedDebug).toBeNull();

    await expect(
      service.applyDeveloperCommand(adventurer.id, 'orc-attack', {
        type: 'forceModifier',
        placement: { id: 'golden_egg', reelIndex: 4, row: 1 },
      }),
    ).rejects.toBeInstanceOf(GameServiceError);
  });
});
