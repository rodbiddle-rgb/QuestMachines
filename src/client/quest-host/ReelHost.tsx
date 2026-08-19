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
    this.events.emit('quest-ready');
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
  const sceneRef = useRef<ReelScene | null>(null);
  const onReadyRef = useRef(onReady);
  const cardsRef = useRef(cards);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    cardsRef.current = cards;
    sceneRef.current?.setCards(cards);
  }, [cards]);

  useEffect(() => {
    const parent = parentRef.current;
    if (!parent) {
      return;
    }
    const scene = new ReelScene();
    sceneRef.current = scene;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: 680,
      height: 340,
      backgroundColor: '#1a120c',
      scene,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    });
    const notify = (): void => {
      if (!scene.api) {
        return;
      }
      scene.setCards(cardsRef.current);
      onReadyRef.current(scene.api);
    };
    scene.events.once('quest-ready', notify);
    game.events.once('ready', notify);
    return () => {
      scene.events.off('quest-ready', notify);
      game.events.off('ready', notify);
      game.destroy(true);
      sceneRef.current = null;
    };
  }, []);

  return <div className="canvas-host" ref={parentRef} />;
}
