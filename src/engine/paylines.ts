import { gp, type Gp } from '../shared/gp.ts';
import type { CardId } from '../shared/ids.ts';
import type { PayDirection, PaylineDefinition, PaylineResult, QuestConfig } from '../shared/types.ts';
import type { WagerSettings } from '../shared/wager.ts';

function cellAt(window: CardId[][], reel: number, row: number): CardId {
  const column = window[reel];
  const card = column?.[row];
  if (card === undefined) {
    throw new Error(`Missing Card at reel ${reel} row ${row}`);
  }
  return card;
}

function isOrdinary(cardId: CardId, config: QuestConfig): boolean {
  return cardId !== config.wild.cardId && !config.wild.neverSubstitutesFor.includes(cardId);
}

function matchesTarget(cell: CardId, target: CardId, config: QuestConfig): boolean {
  if (cell === target) {
    return true;
  }
  if (cell !== config.wild.cardId) {
    return false;
  }
  if (target === config.wild.cardId) {
    return true;
  }
  return isOrdinary(target, config);
}

function paytableAward(config: QuestConfig, cardId: CardId, count: number): Gp | null {
  const row = config.paytable[cardId];
  if (!row) {
    return null;
  }
  if (count === 3) return row[3] ?? null;
  if (count === 4) return row[4] ?? null;
  if (count === 5) return row[5] ?? null;
  return null;
}

interface Interpretation {
  cardId: CardId;
  matchCount: number;
  usedWild: boolean;
  award: Gp;
}

/**
 * Highest valid interpretation on one physical payline in one direction.
 * A 5-Card match pays the 5-Card award only — never 3+4+5.
 */
function interpretLine(
  cards: CardId[],
  _cells: { reel: number; row: number }[],
  config: QuestConfig,
  gpPerLine: Gp,
): Interpretation | null {
  const candidates: CardId[] = [];
  for (const card of config.cards) {
    if (card.kind === 'encounter') {
      continue;
    }
    if (!candidates.includes(card.id)) {
      candidates.push(card.id);
    }
  }

  let best: Interpretation | null = null;

  for (const target of candidates) {
    let count = 0;
    let usedWild = false;
    for (const cell of cards) {
      if (!matchesTarget(cell, target, config)) {
        break;
      }
      count += 1;
      if (cell === config.wild.cardId && target !== config.wild.cardId) {
        usedWild = true;
      }
    }
    if (count < config.wild.minMatch) {
      continue;
    }
    const base = paytableAward(config, target, count);
    if (base === null) {
      continue;
    }
    let award = gp(base * gpPerLine);
    const isNaturalWild = target === config.wild.cardId;
    if (usedWild && !isNaturalWild && config.wild.assistedMultiplier > 1) {
      // Multiple Wilds do not stack; one multiplier for the interpretation.
      award = gp(award * config.wild.assistedMultiplier);
    }
    const interpretation: Interpretation = { cardId: target, matchCount: count, usedWild, award };
    if (isBetter(interpretation, best, candidates)) {
      best = interpretation;
    }
  }

  if (!best) {
    return null;
  }
  return best;
}

function isBetter(candidate: Interpretation, current: Interpretation | null, cardOrder: CardId[]): boolean {
  if (!current) {
    return true;
  }
  if (candidate.award !== current.award) {
    return candidate.award > current.award;
  }
  if (candidate.matchCount !== current.matchCount) {
    return candidate.matchCount > current.matchCount;
  }
  return cardOrder.indexOf(candidate.cardId) < cardOrder.indexOf(current.cardId);
}

function directedCells(
  payline: PaylineDefinition,
  direction: PayDirection,
  reelCount: number,
): { reel: number; row: number }[] {
  const cells: { reel: number; row: number }[] = [];
  if (direction === 'L2R') {
    for (let reel = 0; reel < reelCount; reel += 1) {
      const row = payline.rows[reel];
      if (row === undefined) {
        throw new Error(`Payline ${payline.id} missing row for reel ${reel}`);
      }
      cells.push({ reel, row });
    }
  } else {
    for (let i = 0; i < reelCount; i += 1) {
      const reel = reelCount - 1 - i;
      const row = payline.rows[reel];
      if (row === undefined) {
        throw new Error(`Payline ${payline.id} missing row for reel ${reel}`);
      }
      cells.push({ reel, row });
    }
  }
  return cells;
}

export function activePaylines(config: QuestConfig, paylineBlock: number): PaylineDefinition[] {
  if (!config.paylineBlocks.includes(paylineBlock)) {
    throw new Error(`Payline block ${paylineBlock} is not offered by ${config.id}`);
  }
  return config.paylines.filter((line) => line.id <= paylineBlock);
}

export function evaluatePaylines(
  window: CardId[][],
  config: QuestConfig,
  wager: WagerSettings,
): PaylineResult[] {
  const lines = activePaylines(config, wager.paylineBlock);
  const results: PaylineResult[] = [];
  for (const payline of lines) {
    for (const direction of config.payDirections) {
      const cells = directedCells(payline, direction, config.layout.reelCount);
      const cards = cells.map((cell) => cellAt(window, cell.reel, cell.row));
      const interpretation = interpretLine(cards, cells, config, wager.gpPerLine);
      if (!interpretation) {
        continue;
      }
      results.push({
        paylineId: payline.id,
        direction,
        cardId: interpretation.cardId,
        matchCount: interpretation.matchCount,
        usedWild: interpretation.usedWild,
        award: interpretation.award,
        cells,
      });
    }
  }
  return results;
}

export function sumAwards(results: { award: Gp }[]): Gp {
  return results.reduce((total, row) => gp(total + row.award), gp(0));
}
