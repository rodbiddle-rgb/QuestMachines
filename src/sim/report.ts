import { gp, type Gp } from '../shared/gp.ts';
import type { PaidSpinRecord } from './play.ts';

export interface SimTotals {
  spins: number;
  wagered: number;
  awarded: number;
  baseAwarded: number;
  encounterAwarded: number;
  hits: number;
  netPositive: number;
  encounters: number;
  retriggers: number;
  encounterLengthSum: number;
  questCompletions: Record<string, number>;
  capers: number;
  caperAward: number;
  cardContribution: Record<string, number>;
  maxAward: number;
  awardHistogram: Record<string, number>;
  squares: number;
}

export function emptyTotals(): SimTotals {
  return {
    spins: 0,
    wagered: 0,
    awarded: 0,
    baseAwarded: 0,
    encounterAwarded: 0,
    hits: 0,
    netPositive: 0,
    encounters: 0,
    retriggers: 0,
    encounterLengthSum: 0,
    questCompletions: {},
    capers: 0,
    caperAward: 0,
    cardContribution: {},
    maxAward: 0,
    awardHistogram: {},
    squares: 0,
  };
}

function bucket(amount: number): string {
  if (amount === 0) return '0';
  if (amount < 5) return '1-4';
  if (amount < 20) return '5-19';
  if (amount < 50) return '20-49';
  if (amount < 200) return '50-199';
  if (amount < 1000) return '200-999';
  if (amount < 5000) return '1000-4999';
  return '5000+';
}

export function accumulate(totals: SimTotals, record: PaidSpinRecord): void {
  totals.spins += 1;
  totals.wagered += record.wagered;
  totals.awarded += record.totalAward;
  totals.baseAwarded += record.baseAward;
  totals.encounterAwarded += record.encounterAward;
  totals.hits += record.hit ? 1 : 0;
  totals.netPositive += record.netPositive ? 1 : 0;
  totals.encounters += record.encounterTriggered ? 1 : 0;
  totals.retriggers += record.retriggers;
  totals.encounterLengthSum += record.encounterLength;
  if (record.questCompleted && record.questTarget) {
    totals.questCompletions[record.questTarget] = (totals.questCompletions[record.questTarget] ?? 0) + 1;
  }
  totals.capers += record.caperOccurred ? 1 : 0;
  totals.caperAward += record.caperAward;
  for (const [card, amount] of Object.entries(record.cardContribution)) {
    totals.cardContribution[card] = (totals.cardContribution[card] ?? 0) + amount;
  }
  totals.maxAward = Math.max(totals.maxAward, record.maxAward);
  const key = bucket(record.totalAward);
  totals.awardHistogram[key] = (totals.awardHistogram[key] ?? 0) + 1;
  const ratio = record.wagered === 0 ? 0 : record.totalAward / record.wagered;
  totals.squares += ratio * ratio;
}

export function formatReport(label: string, totals: SimTotals): string {
  const rtp = totals.wagered === 0 ? 0 : (100 * totals.awarded) / totals.wagered;
  const baseRtp = totals.wagered === 0 ? 0 : (100 * totals.baseAwarded) / totals.wagered;
  const encRtp = totals.wagered === 0 ? 0 : (100 * totals.encounterAwarded) / totals.wagered;
  const hit = totals.spins === 0 ? 0 : totals.hits / totals.spins;
  const net = totals.spins === 0 ? 0 : totals.netPositive / totals.spins;
  const encFreq = totals.spins === 0 ? 0 : totals.encounters / totals.spins;
  const retrig = totals.encounters === 0 ? 0 : totals.retriggers / totals.encounters;
  const avgLen = totals.encounters === 0 ? 0 : totals.encounterLengthSum / totals.encounters;
  const caperFreq = totals.spins === 0 ? 0 : totals.capers / totals.spins;
  const caperEv = totals.spins === 0 ? 0 : totals.caperAward / totals.spins;
  const mean = totals.spins === 0 ? 0 : totals.awarded / totals.wagered;
  const variance = totals.spins === 0 ? 0 : totals.squares / totals.spins - mean * mean;
  const stdev = Math.sqrt(Math.max(0, variance));

  const lines = [
    `=== ${label} ===`,
    `Spins: ${totals.spins}`,
    `Wagered: ${totals.wagered} GP`,
    `Awarded: ${totals.awarded} GP`,
    `Observed RTP: ${rtp.toFixed(2)}%  (provisional; not a certified figure)`,
    `Base-game RTP contribution: ${baseRtp.toFixed(2)}%`,
    `Encounter RTP contribution: ${encRtp.toFixed(2)}%`,
    `Hit frequency: ${(100 * hit).toFixed(2)}%  (1 in ${(1 / Math.max(hit, 1e-9)).toFixed(2)})`,
    `Net-positive spin frequency: ${(100 * net).toFixed(2)}%`,
    `Encounter frequency: ${(100 * encFreq).toFixed(3)}%`,
    `Retriggers per Encounter: ${retrig.toFixed(3)}`,
    `Average Encounter length: ${avgLen.toFixed(2)} Free Spins`,
    `Quest completions: ${JSON.stringify(totals.questCompletions)}`,
    `Caper frequency: ${(100 * caperFreq).toFixed(3)}%`,
    `Caper EV per paid spin: ${caperEv.toFixed(3)} GP`,
    `Award distribution: ${JSON.stringify(totals.awardHistogram)}`,
    `Volatility (stdev of award/wager): ${stdev.toFixed(3)}`,
    `Maximum observed award: ${totals.maxAward} GP`,
    `Card contribution (GP): ${JSON.stringify(totals.cardContribution)}`,
  ];
  return lines.join('\n');
}

export function asGp(n: number): Gp {
  return gp(Math.max(0, Math.trunc(n)));
}
