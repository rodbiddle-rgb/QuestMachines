import { describe, expect, it, vi } from 'vitest';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { newId } from '../src/shared/ids.ts';
import { gp } from '../src/shared/gp.ts';
import type { CardId } from '../src/shared/ids.ts';
import type { ModifierPlacement, PaylineCell } from '../src/shared/types.ts';
import {
  presentCommittedSpin,
  runCommittedPresentation,
  waitFor,
} from '../src/client/quest-host/playback.ts';
import type { ReelApi } from '../src/client/quest-host/ReelHost.tsx';

function mockApi(landed: CardId[][][]): ReelApi {
  return {
    land(window: CardId[][], _modifiers: ModifierPlacement[]): void {
      landed.push(window);
    },
    highlight(_cells: PaylineCell[], _colour: number): void {
      /* presentation-only */
    },
    clearHighlight(): void {
      /* presentation-only */
    },
    transform(): void {
      /* unused in this path */
    },
  };
}

async function setup() {
  const persistence = new MemoryPersistence();
  const service = new LocalGameService({ persistence, seededSeed: 1, developerMode: true });
  const adventurer = await service.createAdventurer('Ack');
  await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 1, gpPerLine: gp(1) });
  return { service, adventurer };
}

describe('presentCommittedSpin', () => {
  it('acknowledges exactly once after a successful presentation', async () => {
    const acknowledge = vi.fn().mockResolvedValue(undefined);
    await presentCommittedSpin({
      commitId: 'c1',
      play: async () => undefined,
      acknowledge,
    });
    expect(acknowledge).toHaveBeenCalledTimes(1);
    expect(acknowledge).toHaveBeenCalledWith('c1');
  });

  it('still acknowledges exactly once when Phaser playback throws', async () => {
    const acknowledge = vi.fn().mockResolvedValue(undefined);
    await expect(
      presentCommittedSpin({
        commitId: 'c-fail',
        play: async () => {
          throw new Error('scene destroyed during playback');
        },
        acknowledge,
      }),
    ).rejects.toThrow(/scene destroyed/);
    expect(acknowledge).toHaveBeenCalledTimes(1);
    expect(acknowledge).toHaveBeenCalledWith('c-fail');
  });
});

describe('waitFor presentation host', () => {
  it('resolves when the Phaser API appears after mount', async () => {
    let api: { land: () => void } | null = null;
    const pending = waitFor(() => api, 500, 'reel host');
    setTimeout(() => {
      api = { land: () => undefined };
    }, 30);
    const resolved = await pending;
    expect(resolved.land).toEqual(expect.any(Function));
  });

  it('rejects if the host never becomes ready', async () => {
    await expect(waitFor(() => null, 40, 'reel host')).rejects.toThrow(/Timed out waiting for reel host/);
  });
});

describe('commit → PresentationPlan → Phaser land → acknowledge', () => {
  it('produces a committed window and plan, lands it on the host, then acks once', async () => {
    const { service, adventurer } = await setup();
    const before = (await service.getTreasury(adventurer.id)).gpBalance;
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });

    expect(committed.presentationPlan.length).toBeGreaterThan(0);
    expect(committed.presentationPlan[0]).toMatchObject({
      type: 'spinReels',
      window: committed.outcome.window,
    });
    expect(committed.outcome.window).toHaveLength(5);
    expect(committed.outcome.window.every((column) => column.length === 3)).toBe(true);
    expect(committed.balanceAfter).toBe(before - 1 + committed.outcome.spinAward);

    const presenting = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(presenting.phase).toBe('presenting');
    expect(presenting.pendingCommit?.commitId).toBe(committed.commitId);
    expect(presenting.gpBalance).toBe(committed.balanceAfter);

    const landed: CardId[][][] = [];
    const api = mockApi(landed);
    const acknowledge = vi.fn(async (commitId: string) => {
      await service.acknowledge({
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        commitId,
      });
    });

    await runCommittedPresentation({
      play: committed,
      getApi: () => api,
      presentCommand: async (command, host) => {
        if (command.type === 'spinReels') {
          host.land(command.window, command.modifiers);
        }
      },
      acknowledge,
    });

    expect(landed[landed.length - 1]).toEqual(committed.outcome.window);
    expect(acknowledge).toHaveBeenCalledTimes(1);
    expect(acknowledge).toHaveBeenCalledWith(committed.commitId);

    const ready = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(ready.phase).toBe('ready');
    expect(ready.pendingCommit).toBeNull();
    expect(ready.gpBalance).toBe(committed.balanceAfter);
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(committed.balanceAfter);
  });

  it('fast-resolves remaining presentation commands then still acks once', async () => {
    const { service, adventurer } = await setup();
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const landed: CardId[][][] = [];
    const api = mockApi(landed);
    const acknowledge = vi.fn(async (commitId: string) => {
      await service.acknowledge({
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        commitId,
      });
    });
    const controller = new AbortController();
    controller.abort();
    await runCommittedPresentation({
      play: committed,
      getApi: () => api,
      signal: controller.signal,
      presentCommand: async (command, host) => {
        if (command.type === 'spinReels') {
          host.land(command.window, command.modifiers);
        }
      },
      acknowledge,
    });
    expect(acknowledge).toHaveBeenCalledTimes(1);
    expect((await service.getTreasury(adventurer.id)).gpBalance).toBe(committed.balanceAfter);
  });

  it('acknowledges a recovered presenting session even if Phaser land throws', async () => {
    const { service, adventurer } = await setup();
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const restored = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(restored.phase).toBe('presenting');
    expect(restored.pendingCommit?.commitId).toBe(committed.commitId);

    const pending = restored.pendingCommit;
    expect(pending).not.toBeNull();
    if (!pending) {
      throw new Error('expected a pending commit after refresh');
    }

    const api = mockApi([]);
    const acknowledge = vi.fn(async (commitId: string) => {
      await service.acknowledge({
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        commitId,
      });
    });

    await expect(
      runCommittedPresentation({
        play: pending,
        getApi: () => api,
        presentCommand: async () => {
          throw new Error('Phaser land failed');
        },
        acknowledge,
      }),
    ).rejects.toThrow(/Phaser land failed/);

    expect(acknowledge).toHaveBeenCalledTimes(1);
    const ready = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(ready.phase).toBe('ready');
    expect(ready.gpBalance).toBe(committed.balanceAfter);
    expect(ready.pendingCommit).toBeNull();
  });

  it('waits for a late Phaser host before presenting, then acks once', async () => {
    const { service, adventurer } = await setup();
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const landed: CardId[][][] = [];
    let api: ReelApi | null = null;
    const acknowledge = vi.fn(async (commitId: string) => {
      await service.acknowledge({
        adventurerId: adventurer.id,
        questId: 'orc-attack',
        commitId,
      });
    });
    const pending = runCommittedPresentation({
      play: committed,
      getApi: () => api,
      presentCommand: async (command, host) => {
        if (command.type === 'spinReels') {
          host.land(command.window, command.modifiers);
        }
      },
      acknowledge,
      hostTimeoutMs: 500,
    });
    setTimeout(() => {
      api = mockApi(landed);
    }, 30);
    await pending;
    expect(landed.at(-1)).toEqual(committed.outcome.window);
    expect(acknowledge).toHaveBeenCalledTimes(1);
  });
});
