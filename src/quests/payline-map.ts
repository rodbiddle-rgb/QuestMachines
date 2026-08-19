import type { PaylineDefinition } from '../shared/types.ts';

/**
 * Approved conventional 5×3 twenty-line map (DESIGN §11.1).
 * Row 0 = top, 1 = middle, 2 = bottom.
 * Blocks 1 / 5 / 10 / 20 mean the first N lines of this table.
 */
export const TWENTY_PAYLINES: PaylineDefinition[] = [
  { id: 1, rows: [1, 1, 1, 1, 1] },
  { id: 2, rows: [0, 0, 0, 0, 0] },
  { id: 3, rows: [2, 2, 2, 2, 2] },
  { id: 4, rows: [0, 1, 2, 1, 0] },
  { id: 5, rows: [2, 1, 0, 1, 2] },
  { id: 6, rows: [0, 0, 1, 2, 2] },
  { id: 7, rows: [2, 2, 1, 0, 0] },
  { id: 8, rows: [1, 2, 2, 2, 1] },
  { id: 9, rows: [1, 0, 0, 0, 1] },
  { id: 10, rows: [0, 1, 0, 1, 0] },
  { id: 11, rows: [2, 1, 2, 1, 2] },
  { id: 12, rows: [1, 0, 1, 0, 1] },
  { id: 13, rows: [1, 2, 1, 2, 1] },
  { id: 14, rows: [0, 1, 1, 1, 0] },
  { id: 15, rows: [2, 1, 1, 1, 2] },
  { id: 16, rows: [1, 1, 0, 1, 1] },
  { id: 17, rows: [1, 1, 2, 1, 1] },
  { id: 18, rows: [0, 2, 0, 2, 0] },
  { id: 19, rows: [2, 0, 2, 0, 2] },
  { id: 20, rows: [0, 2, 2, 2, 0] },
];

export function firstPaylines(count: number): PaylineDefinition[] {
  return TWENTY_PAYLINES.filter((line) => line.id <= count);
}
