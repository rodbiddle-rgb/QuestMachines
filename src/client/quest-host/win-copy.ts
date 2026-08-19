import type { PayDirection, PaylineResult } from '../../shared/types.ts';
import type { Gp } from '../../shared/gp.ts';

export function directionLabel(direction: PayDirection): string {
  return direction === 'L2R' ? 'left to right' : 'right to left';
}

export function paylineWinText(result: PaylineResult, cardName: string): string {
  const assist = result.usedWild ? ' · Wild-assisted' : '';
  return `Line ${result.paylineId} ${directionLabel(result.direction)} · ${result.matchCount} ${cardName}${assist} · +${result.award} GP`;
}

export function spinTotalText(amount: Gp): string {
  return `Total Spin Win ${amount} GP`;
}
