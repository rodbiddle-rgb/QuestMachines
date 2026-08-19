import { gp, type Gp } from './gp.ts';

export interface WagerSettings {
  paylineBlock: number;
  gpPerLine: Gp;
}

export const GP_PER_LINE_OPTIONS: readonly Gp[] = [gp(1), gp(2), gp(5), gp(10)];

export function totalWagerGp(activePaylineCount: number, gpPerLine: Gp): Gp {
  if (!Number.isInteger(activePaylineCount) || activePaylineCount <= 0) {
    throw new Error(`Active payline count must be a positive integer, received ${String(activePaylineCount)}`);
  }
  return gp(activePaylineCount * gpPerLine);
}

export function wagerEquals(a: WagerSettings, b: WagerSettings): boolean {
  return a.paylineBlock === b.paylineBlock && a.gpPerLine === b.gpPerLine;
}
