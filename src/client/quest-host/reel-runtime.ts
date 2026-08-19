import Phaser from 'phaser';
import type { CardDefinition, ModifierPlacement, PaylineCell } from '../../shared/types.ts';
import type { CardId } from '../../shared/ids.ts';

export interface ReelApi {
  land(window: CardId[][], modifiers: ModifierPlacement[]): void;
  highlight(cells: PaylineCell[], colour: number): void;
  clearHighlight(): void;
  transform(reel: number, row: number, cardId: CardId): void;
}

export class ReelScene extends Phaser.Scene {
  api: ReelApi | null = null;
  private cells: Phaser.GameObjects.Rectangle[][] = [];
  private labels: Phaser.GameObjects.Text[][] = [];
  private eggs: Phaser.GameObjects.Arc[] = [];
  private cards: CardDefinition[] = [];
  private window: CardId[][] = [];
  private allowedModifierIds = new Set<string>();

  constructor() {
    super('reels');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#1a120c');
    this.buildGrid();
    this.api = {
      land: (window, modifiers) => {
        this.assertLive();
        this.window = window;
        this.paint(window, modifiers);
      },
      highlight: (cells, colour) => {
        this.assertLive();
        this.clearHighlight();
        for (const cell of cells) {
          this.cells[cell.reel]?.[cell.row]?.setStrokeStyle(4, colour);
        }
      },
      clearHighlight: () => {
        this.assertLive();
        this.clearHighlight();
      },
      transform: (reel, row, cardId) => {
        this.assertLive();
        const column = this.window[reel];
        if (column) {
          column[row] = cardId;
        }
        this.paint(this.window, []);
        this.cells[reel]?.[row]?.setStrokeStyle(4, 0xfacc15);
      },
    };
  }

  setAllowedModifierIds(ids: readonly string[]): void {
    this.allowedModifierIds = new Set(ids);
  }

  setCards(cards: CardDefinition[]): void {
    this.cards = cards;
    if (this.window.length > 0) {
      this.paint(this.window, []);
    }
  }

  private assertLive(): void {
    if (!this.sys.isActive()) {
      throw new Error('Reel scene is not active; cannot present the committed window');
    }
  }

  private buildGrid(): void {
    const originX = 70;
    const originY = 40;
    const w = 110;
    const h = 90;
    const gap = 12;
    this.cells = [];
    this.labels = [];
    for (let reel = 0; reel < 5; reel += 1) {
      const colR: Phaser.GameObjects.Rectangle[] = [];
      const colT: Phaser.GameObjects.Text[] = [];
      for (let row = 0; row < 3; row += 1) {
        const x = originX + reel * (w + gap);
        const y = originY + row * (h + gap);
        const rect = this.add.rectangle(x, y, w, h, 0x3b2416).setStrokeStyle(2, 0xd4b36a).setOrigin(0, 0);
        const text = this.add
          .text(x + w / 2, y + h / 2, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '16px',
            color: '#f4e7c5',
            align: 'center',
            wordWrap: { width: w - 8 },
          })
          .setOrigin(0.5);
        colR.push(rect);
        colT.push(text);
      }
      this.cells.push(colR);
      this.labels.push(colT);
    }
  }

  private clearHighlight(): void {
    for (const col of this.cells) {
      for (const rect of col) {
        rect.setStrokeStyle(2, 0xd4b36a);
      }
    }
  }

  private paint(window: CardId[][], modifiers: ModifierPlacement[]): void {
    this.eggs.forEach((egg) => {
      egg.destroy();
    });
    this.eggs = [];
    for (let reel = 0; reel < 5; reel += 1) {
      for (let row = 0; row < 3; row += 1) {
        const id = window[reel]?.[row];
        const def = this.cards.find((card) => card.id === id);
        const rect = this.cells[reel]?.[row];
        const label = this.labels[reel]?.[row];
        if (!rect || !label) {
          continue;
        }
        rect.setFillStyle(def ? Number.parseInt(def.colour.slice(1), 16) : 0x3b2416);
        label.setText(def?.name ?? id ?? '');
        const contrast = def && ['#f8fafc', '#e2e8f0', '#facc15', '#f4e7c5'].includes(def.colour);
        label.setColor(contrast ? '#1a120c' : '#f4e7c5');
      }
    }
    for (const modifier of modifiers) {
      if (modifier.id !== 'golden_egg' || !this.allowedModifierIds.has(modifier.id)) {
        continue;
      }
      const rect = this.cells[modifier.reelIndex]?.[modifier.row];
      if (!rect) {
        continue;
      }
      const egg = this.add.circle(rect.x + 90, rect.y + 16, 10, 0xf5d76e).setStrokeStyle(2, 0xffffff);
      this.eggs.push(egg);
    }
  }
}

/**
 * Scene.events is injection-map only. It is undefined from `new Scene()` until
 * SceneManager boots on Phaser.Core.Events.READY. Game.events exists in the
 * Game constructor, so that is the correct readiness signal.
 */
export function bootReelGame(
  parent: HTMLElement,
  scene: ReelScene,
  onReady: (api: ReelApi) => void,
): Phaser.Game {
  const testRuntime = import.meta.env.MODE === 'test';
  const config: Phaser.Types.Core.GameConfig = {
    type: testRuntime ? Phaser.HEADLESS : Phaser.AUTO,
    parent,
    width: 680,
    height: 340,
    backgroundColor: '#1a120c',
    scene,
  };
  if (testRuntime) {
    config.audio = { noAudio: true };
    config.banner = false;
  } else {
    config.scale = { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH };
  }

  const game = new Phaser.Game(config);

  const notify = (): void => {
    if (!scene.api) {
      throw new Error('Reel scene booted without a presentation API');
    }
    onReady(scene.api);
  };

  if (scene.api) {
    notify();
  } else {
    game.events.once(Phaser.Core.Events.READY, notify);
  }

  return game;
}
