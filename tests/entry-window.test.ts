import { describe, expect, it } from 'vitest';
import { entryWindow } from '../src/client/quest-host/entry-window.ts';
import { toPublicQuestConfig } from '../src/quests/registry.ts';
import { orcAttackQuest } from '../src/quests/orc-attack/index.ts';
import { gooseWishQuest } from '../src/quests/goose-wish/index.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { gp } from '../src/shared/gp.ts';
import type { QuestSessionView } from '../src/shared/types.ts';

function freshSession(questId: string): QuestSessionView {
  return {
    adventurerId: 'adv',
    questId,
    phase: 'ready',
    wager: { paylineBlock: 1, gpPerLine: gp(1) },
    gpBalance: gp(2000),
    encounter: null,
    pendingCommit: null,
    lastOutcome: null,
  };
}

describe('initial reel window', () => {
  it('is a configured 5×3 presentation window, not a Spin', async () => {
    const orc = toPublicQuestConfig(orcAttackQuest);
    const goose = toPublicQuestConfig(gooseWishQuest);
    expect(orc.initialWindow).toHaveLength(5);
    expect(goose.initialWindow).toHaveLength(5);
    expect(orc.initialWindow.every((column) => column.length === 3)).toBe(true);
    expect(goose.initialWindow.every((column) => column.length === 3)).toBe(true);
    expect(entryWindow(orc, freshSession('orc-attack'))).toEqual(orc.initialWindow);
    expect(entryWindow(goose, freshSession('goose-wish'))).toEqual(goose.initialWindow);

    const service = new LocalGameService({ persistence: new MemoryPersistence(), seededSeed: 1 });
    const adventurer = await service.createAdventurer('Window');
    const session = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(session.phase).toBe('ready');
    expect(session.pendingCommit).toBeNull();
    expect(session.lastOutcome).toBeNull();
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(2000);
  });
});
