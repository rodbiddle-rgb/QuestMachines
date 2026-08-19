import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { CardDefinition, ModifierPlacement, PaylineCell } from '../../shared/types.ts';
import type { CardId } from '../../shared/ids.ts';

export interface ReelApi {
  land(window: CardId[][], modifiers: ModifierPlacement[]): void;
  highlight(cells: PaylineCell[], colour: number): void;
  clearHighlight(): void;
  transform(reel: number, row: number, cardId: CardId): void;
}

class ReelScene extends Phaser.Scene {
  api: ReelApi | null = null;
  private cells: Phaser.GameObjects.Rectangle[][] = [];
  private labels: Phaser.GameObjects.Text[][] = [];
  private eggs: Phaser.GameObjects.Arc[] = [];
  private cards: CardDefinition[] = [];
  private window: CardId[][] = [];

  constructor() {
    super('reels');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#1a120c');
    this.buildGrid();
    this.api = {
      land: (window, modifiers) => {
        this.window = window;
        this.paint(window, modifiers);
      },
      highlight: (cells, colour) => {
        this.clearHighlight();
        for (const cell of cells) {
          this.cells[cell.reel]?.[cell.row]?.setStrokeStyle(4, colour);
        }
      },
      clearHighlight: () => {
        this.clearHighlight();
      },
      transform: (reel, row, cardId) => {
        const column = this.window[reel];
        if (column) {
          column[row] = cardId;
        }
        this.paint(this.window, []);
        this.cells[reel]?.[row]?.setStrokeStyle(4, 0xfacc15);
      },
    };
  }

  setCards(cards: CardDefinition[]): void {
    this.cards = cards;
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
      if (modifier.id !== 'golden_egg') {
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

export function ReelHost({
  cards,
  onReady,
}: {
  cards: CardDefinition[];
  onReady: (api: ReelApi) => void;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!parentRef.current || gameRef.current) {
      return;
    }
    const scene = new ReelScene();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: parentRef.current,
      width: 680,
      height: 340,
      backgroundColor: '#1a120c',
      scene,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    });
    gameRef.current = game;
    const boot = (): void => {
      scene.setCards(cards);
      if (scene.api) {
        onReady(scene.api);
      }
    };
    game.events.once('ready', boot);
    const timeout = window.setTimeout(boot, 300);
    return () => {
      window.clearTimeout(timeout);
      game.destroy(true);
      gameRef.current = null;
    };
  }, [cards, onReady]);

  return <div className="canvas-host" ref={parentRef} />;
}
