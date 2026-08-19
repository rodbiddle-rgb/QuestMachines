import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import Phaser from 'phaser';
import { gp } from '../src/shared/gp.ts';
import { newId } from '../src/shared/ids.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { ReelHost, type ReelApi } from '../src/client/quest-host/ReelHost.tsx';
import { bootReelGame, ReelScene } from '../src/client/quest-host/reel-runtime.ts';
import { runCommittedPresentation } from '../src/client/quest-host/playback.ts';
import { QuestPage } from '../src/client/shell/QuestPage.tsx';
import type { CardDefinition } from '../src/shared/types.ts';

const SAMPLE_CARDS: CardDefinition[] = [
  { id: 'rogue', name: 'Rogue', kind: 'standard', colour: '#6b7280' },
];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitUntil(label: string, check: () => boolean, timeoutMs = 8000): Promise<void> {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error(`Timed out waiting for ${label}`);
    }
    await waitMs(20);
  }
}

async function setupQuest() {
  const service = new LocalGameService({
    persistence: new MemoryPersistence(),
    seededSeed: 1,
    developerMode: true,
  });
  const adventurer = await service.createAdventurer('MountTester');
  await service.setWager(adventurer.id, 'orc-attack', { paylineBlock: 1, gpPerLine: gp(1) });
  sessionStorage.setItem('adventurerId', adventurer.id);
  return { service, adventurer };
}

describe('Phaser 4 scene injection', () => {
  it('leaves Scene.events undefined until Game READY — the prior ReelHost crash', () => {
    const scene = new Phaser.Scene('reels');
    expect(scene.events).toBeUndefined();
    expect(() => {
      scene.events.once('quest-ready', () => undefined);
    }).toThrow(/once/);
  });
});

describe('bootReelGame', () => {
  it('does not touch scene.events at construction, then exposes a live API on Game READY', async () => {
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    const scene = new ReelScene();
    expect(scene.events).toBeUndefined();

    let game: Phaser.Game | undefined;
    const api = await new Promise<ReelApi>((resolve) => {
      game = bootReelGame(parent, scene, resolve);
      expect(game.events).toBeTruthy();
      expect(typeof game.events.once).toBe('function');
      expect(scene.events).toBeUndefined();
    });
    expect(scene.events).toBeTruthy();
    expect(typeof scene.events.once).toBe('function');
    api.land(
      [
        ['rogue', 'fighter', 'wizard'],
        ['rogue', 'fighter', 'wizard'],
        ['rogue', 'fighter', 'wizard'],
        ['rogue', 'fighter', 'wizard'],
        ['rogue', 'fighter', 'wizard'],
      ],
      [],
    );
    game?.destroy(true);
    parent.remove();
  });
});

describe('ReelHost React mount', () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    host?.remove();
    host = null;
  });

  it('mounts on a fresh Quest page without throwing, and survives onReady identity changes', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);

    const destroySpy = vi.spyOn(Phaser.Game.prototype, 'destroy');
    const apis: ReelApi[] = [];
    const onReadyA = (api: ReelApi): void => {
      apis.push(api);
    };
    const onReadyB = (api: ReelApi): void => {
      apis.push(api);
    };

    await act(async () => {
      root?.render(<ReelHost cards={SAMPLE_CARDS} onReady={onReadyA} />);
    });
    await waitUntil('ReelHost onReady', () => apis.length > 0);
    const createdAfterMount = destroySpy.mock.calls.length;

    await act(async () => {
      root?.render(<ReelHost cards={SAMPLE_CARDS} onReady={onReadyB} />);
    });
    await waitMs(50);
    expect(destroySpy.mock.calls.length).toBe(createdAfterMount);
    expect(apis[0]).toBeTruthy();
    apis[0]?.land(
      [
        ['rogue', 'rogue', 'rogue'],
        ['rogue', 'rogue', 'rogue'],
        ['rogue', 'rogue', 'rogue'],
        ['rogue', 'rogue', 'rogue'],
        ['rogue', 'rogue', 'rogue'],
      ],
      [],
    );
    destroySpy.mockRestore();
  });
});

describe('ORC ATTACK Quest page with real Phaser', () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    host?.remove();
    host = null;
    sessionStorage.clear();
  });

  function renderQuest(service: LocalGameService): void {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        <MemoryRouter initialEntries={['/quest/orc-attack']}>
          <Routes>
            <Route path="/quest/:questId" element={<QuestPage service={service} />} />
          </Routes>
        </MemoryRouter>,
      );
    });
  }

  it('loads /quest/orc-attack without crashing and keeps the Quest UI', async () => {
    const { service } = await setupQuest();
    renderQuest(service);
    await waitUntil('ORC ATTACK heading', () => (host?.textContent ?? '').includes('Orc Attack'));
    expect(host?.textContent).toContain('Spin');
    expect(host?.textContent).not.toContain('Developer Mode');
    expect(host?.textContent).not.toContain('Free Spin');
    expect(host?.querySelector('.canvas-host')).not.toBeNull();
    expect(host?.textContent).toContain('Current Spin Result');
  });

  it('shows Developer Mode only when the URL contains ?dev=1', async () => {
    const { service } = await setupQuest();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        <MemoryRouter initialEntries={['/quest/orc-attack?dev=1']}>
          <Routes>
            <Route path="/quest/:questId" element={<QuestPage service={service} />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    await waitUntil('Developer Mode panel', () => (host?.textContent ?? '').includes('Developer Mode'));
  });

  it('commits a Spin, lands the 5×3 window, acknowledges once, and returns to Ready', async () => {
    const { service, adventurer } = await setupQuest();
    let api: ReelApi | null = null;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root?.render(
        <ReelHost
          cards={SAMPLE_CARDS}
          onReady={(ready) => {
            api = ready;
          }}
        />,
      );
    });
    await waitUntil('Phaser reel API', () => api !== null);

    const before = (await service.getTreasury(adventurer.id)).gpBalance;
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    expect(committed.outcome.window).toHaveLength(5);
    expect(committed.presentationPlan[0]?.type).toBe('spinReels');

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
      presentCommand: async (command, hostApi) => {
        if (command.type === 'spinReels') {
          hostApi.land(command.window, command.modifiers);
        }
      },
      acknowledge,
    });
    expect(acknowledge).toHaveBeenCalledTimes(1);
    const ready = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(ready.phase).toBe('ready');
    expect(ready.gpBalance).toBe(before - 1 + committed.outcome.spinAward);
  });

  it('recovers a presenting commit after remounting the Quest page', async () => {
    const { service, adventurer } = await setupQuest();
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId: adventurer.id,
      questId: 'orc-attack',
      intent: 'baseSpin',
      wager: { paylineBlock: 1, gpPerLine: gp(1) },
    });
    const presenting = await service.enterQuest(adventurer.id, 'orc-attack');
    expect(presenting.phase).toBe('presenting');
    expect(presenting.pendingCommit?.commitId).toBe(committed.commitId);

    renderQuest(service);
    const started = Date.now();
    let recovered = presenting;
    while (recovered.phase === 'presenting') {
      if (Date.now() - started > 15000) {
        throw new Error('Timed out waiting for recovered presentation to acknowledge');
      }
      await waitMs(50);
      recovered = await service.enterQuest(adventurer.id, 'orc-attack');
    }
    expect(host?.textContent).toContain('Orc Attack');
    expect(recovered.phase).toBe('ready');
    expect(recovered.pendingCommit).toBeNull();
    expect(recovered.gpBalance).toBe(committed.balanceAfter);
  });

  it('still shows Ready controls after unmount and remount', async () => {
    const { service } = await setupQuest();
    renderQuest(service);
    await waitUntil('first Ready mount', () => (host?.textContent ?? '').includes('Spin'));
    await act(async () => {
      root?.unmount();
    });
    root = null;
    host?.remove();
    renderQuest(service);
    await waitUntil('Ready after refresh remount', () => {
      const spin = host?.querySelector('button.primary') as HTMLButtonElement | null;
      return Boolean(spin && !spin.disabled);
    });
  });
});
