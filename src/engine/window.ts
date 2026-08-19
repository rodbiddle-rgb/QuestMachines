import type { CardId } from '../shared/ids.ts';
import type { QuestConfig } from '../shared/types.ts';

export function getReelSet(config: QuestConfig, reelSetId: string): CardId[][] {
  const set = config.reelSets[reelSetId];
  if (!set) {
    throw new Error(`Unknown reel-set '${reelSetId}' on Quest ${config.id}`);
  }
  if (set.length !== config.layout.reelCount) {
    throw new Error(
      `Reel-set '${reelSetId}' has ${set.length} reels; layout requires ${config.layout.reelCount}`,
    );
  }
  return set;
}

/**
 * Visible window from virtual-strip stop indices.
 * Row 0 is the top of the window. Strips wrap.
 */
export function buildWindow(
  strips: CardId[][],
  stops: number[],
  rowCount: number,
): CardId[][] {
  if (stops.length !== strips.length) {
    throw new Error(`Stop count ${stops.length} does not match reel count ${strips.length}`);
  }
  return strips.map((strip, reel) => {
    const stop = stops[reel];
    if (stop === undefined) {
      throw new Error(`Missing stop for reel ${reel}`);
    }
    if (strip.length === 0) {
      throw new Error(`Reel ${reel} strip is empty`);
    }
    const column: CardId[] = [];
    for (let row = 0; row < rowCount; row += 1) {
      const card = strip[(stop + row) % strip.length];
      if (card === undefined) {
        throw new Error(`Reel ${reel} produced an empty cell`);
      }
      column.push(card);
    }
    return column;
  });
}

export function drawStops(strips: CardId[][], rng: { nextInt(max: number): number }): number[] {
  return strips.map((strip) => rng.nextInt(strip.length));
}
