import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { GameServiceError, STARTING_GP } from '../src/shared/types.ts';
import { newId } from '../src/shared/ids.ts';

async function setup() {
  const persistence = new MemoryPersistence();
  const service = new LocalGameService({ persistence, seededSeed: 1, developerMode: true });
  const adventurer = await service.createAdventurer('Testa');
  await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 1, gpPerLine: gp(1) });
  return { service, adventurer };
}

describe('GameService settlement', () => {
  it('refuses insufficient GP without silently reducing the wager', async () => {
    const { service, adventurer } = await setup();
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'setGp', amount: gp(0) });
    await expect(
      service.commitSpin({
        requestId: newId('req'),
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        intent: 'baseSpin',
        wager: { paylineBlock: 1, gpPerLine: gp(1) },
      }),
    ).rejects.toBeInstanceOf(GameServiceError);
    const treasury = await service.getTreasury(adventurer.id);
    expect(treasury.gpBalance).toBe(0);
  });

  it('settles GP on commit and does not pay again on acknowledge', async () => {
    const { service, adventurer } = await setup();
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(committed.balanceAfter).toBe(committed.balanceBefore - 1 + committed.outcome.spinAward);
    const afterCommit = await service.getTreasury(adventurer.id);
    expect(afterCommit.gpBalance).toBe(committed.balanceAfter);
    const session = await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      commitId: committed.commitId,
    });
    expect(session.gpBalance).toBe(committed.balanceAfter);
    const again = await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      commitId: committed.commitId,
    });
    expect(again.gpBalance).toBe(committed.balanceAfter);
  });

  it('is idempotent on requestId', async () => {
    const { service, adventurer } = await setup();
    const requestId = newId('req');
    const first = await service.commitSpin({
      requestId,
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const second = await service.commitSpin({
      requestId,
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(second.commitId).toBe(first.commitId);
    expect(second.outcome.window).toEqual(first.outcome.window);
  });

  it('records Moneylender as its own ledger kind via treasury change', async () => {
    const { service, adventurer } = await setup();
    const after = await service.advanceFromMoneylender(adventurer.id, newId('req'));
    expect(after.gpBalance).toBe(STARTING_GP + 1000);
  });

  it('allows independent suspended Encounters per Quest', async () => {
    const { service, adventurer } = await setup();
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceEncounter' });
    const orcSpin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      commitId: orcSpin.commitId,
    });
    const orc = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(orc.phase).toBe('awaitingEncounterChoice');

    await service.setWager(adventurer.id, 'goose-wish', { paylineBlock: 1, gpPerLine: gp(1) });
    await service.applyDeveloperCommand(adventurer.id, 'goose-wish', { type: 'forceEncounter' });
    const gooseSpin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'goose-wish',
      commitId: gooseSpin.commitId,
    });
    const goose = await service.enterQuest(adventurer.id, 'goose-wish');
    const orcAgain = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(goose.phase).toBe('awaitingEncounterStart');
    expect(goose.encounter).not.toBeNull();
    expect(orcAgain.encounter).not.toBeNull();
    expect(goose.questId).toBe('goose-wish');
    expect(orcAgain.questId).toBe('orc-attack');
  });

  it('locks wager during Encounter', async () => {
    const { service, adventurer } = await setup();
    await service.applyDeveloperCommand(adventurer.id, 'orc-attack', { type: 'forceEncounter' });
    const spin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    await service.acknowledge({
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      commitId: spin.commitId,
    });
    const session = await service.enterQuest(adventurer.id, 'orc-attack');
    if (session.phase === 'awaitingEncounterChoice') {
      await service.chooseEncounterOption({
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        choiceId: '15',
      });
    }
    await expect(
      service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 20, gpPerLine: gp(10) }),
    ).rejects.toBeInstanceOf(GameServiceError);
  });

  it('restores a presenting commit without re-crediting', async () => {
    const { service, adventurer } = await setup();
    const spin = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const restored = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(restored.phase).toBe('presenting');
    expect(restored.pendingCommit?.commitId).toBe(spin.commitId);
    expect(restored.gpBalance).toBe(spin.balanceAfter);
  });
});
