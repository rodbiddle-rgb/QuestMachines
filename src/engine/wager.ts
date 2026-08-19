import { type Gp } from '../shared/gp.ts';
import type { QuestConfig } from '../shared/types.ts';
import { totalWagerGp } from '../shared/wager.ts';
import type { WagerSettings } from '../shared/wager.ts';
import { GP_PER_LINE_OPTIONS } from '../shared/wager.ts';

export function assertWager(config: QuestConfig, wager: WagerSettings): void {
  if (!config.paylineBlocks.includes(wager.paylineBlock)) {
    throw new Error(`Payline block ${wager.paylineBlock} is not available on ${config.id}`);
  }
  const allowed = config.wager.gpPerLineOptions.length
    ? config.wager.gpPerLineOptions
    : GP_PER_LINE_OPTIONS;
  if (!allowed.includes(wager.gpPerLine)) {
    throw new Error(`GP per line ${wager.gpPerLine} is not available on ${config.id}`);
  }
}

export function activeLineCount(config: QuestConfig, paylineBlock: number): number {
  return config.paylines.filter((line) => line.id <= paylineBlock).length;
}

export function spinCost(config: QuestConfig, wager: WagerSettings): Gp {
  assertWager(config, wager);
  return totalWagerGp(activeLineCount(config, wager.paylineBlock), wager.gpPerLine);
}

export function defaultWager(config: QuestConfig): WagerSettings {
  return {
    paylineBlock: config.wager.defaultPaylineBlock,
    gpPerLine: config.wager.defaultGpPerLine,
  };
}

export function assertFunds(balance: Gp, cost: Gp): void {
  if (balance < cost) {
    throw new Error(`Insufficient GP: need ${cost}, have ${balance}`);
  }
}
