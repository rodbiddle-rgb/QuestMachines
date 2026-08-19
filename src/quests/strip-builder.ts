import type { CardId } from '../shared/ids.ts';

interface StripWeight {
  card: CardId;
  count: number;
}

/**
 * Spread copies of each Card through the strip so rares do not clump.
 * Order is still a virtual reel; weights are the mathematics.
 */
export function buildStrip(weights: StripWeight[]): CardId[] {
  const bags = weights.map((weight) => ({ card: weight.card, remaining: weight.count }));
  const total = bags.reduce((sum, bag) => sum + bag.remaining, 0);
  const strip: CardId[] = [];
  let last: CardId | null = null;
  for (let i = 0; i < total; i += 1) {
    const available = bags.filter((bag) => bag.remaining > 0);
    available.sort((a, b) => {
      const aPenalty = a.card === last ? 1 : 0;
      const bPenalty = b.card === last ? 1 : 0;
      if (aPenalty !== bPenalty) {
        return aPenalty - bPenalty;
      }
      return b.remaining - a.remaining;
    });
    const chosen = available[0];
    if (!chosen) {
      throw new Error('Strip builder exhausted unexpectedly');
    }
    strip.push(chosen.card);
    chosen.remaining -= 1;
    last = chosen.card;
  }
  return strip;
}

export function fiveReels(strip: CardId[]): CardId[][] {
  return [0, 1, 2, 3, 4].map(() => [...strip]);
}
