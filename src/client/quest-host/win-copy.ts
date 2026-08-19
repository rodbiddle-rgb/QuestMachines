import { formatGp, type Gp } from '../../shared/gp.ts';
import type { PayDirection, PaylineResult } from '../../shared/types.ts';

export function directionLabel(direction: PayDirection): string {
  return direction === 'L2R' ? 'left to right' : 'right to left';
}

export function paylineWinText(result: PaylineResult, cardName: string): string {
  const assist = result.usedWild ? ' · Wild-assisted' : '';
  return `Line ${result.paylineId} ${directionLabel(result.direction)} · ${result.matchCount} ${cardName}${assist} · +${formatGp(result.award)}`;
}

export function spinTotalText(amount: Gp): string {
  return `Total Spin Win ${formatGp(amount)}`;
}

export function caperStepTotalText(amount: Gp): string {
  return `Caper step ${formatGp(amount)}`;
}

export function caperTotalText(amount: Gp): string {
  return `Caper total ${formatGp(amount)}`;
}

export interface SpinResultView {
  line: string;
  total: string;
  note: string;
}

export const EMPTY_SPIN_RESULT: SpinResultView = { line: '', total: '', note: '' };
