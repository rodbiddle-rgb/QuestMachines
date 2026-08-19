import { describe, expect, it } from 'vitest';
import { addGp, gp, subGp } from '../src/shared/gp.ts';
import { SeededRng } from '../src/engine/rng.ts';

describe('GP', () => {
  it('accepts integers only', () => {
    expect(gp(0)).toBe(0);
    expect(gp(15)).toBe(15);
    expect(() => gp(1.5)).toThrow(/integer/);
    expect(() => gp(-1)).toThrow(/non-negative/);
  });

  it('adds and subtracts without fractions', () => {
    expect(addGp(gp(10), gp(5))).toBe(15);
    expect(subGp(gp(10), gp(5))).toBe(5);
    expect(() => subGp(gp(3), gp(4))).toThrow(/underflow/);
  });
});

describe('SeededRng', () => {
  it('replays the same sequence', () => {
    const a = new SeededRng(42);
    const b = new SeededRng(42);
    const seqA = Array.from({ length: 20 }, () => a.nextInt(40));
    const seqB = Array.from({ length: 20 }, () => b.nextInt(40));
    expect(seqA).toEqual(seqB);
  });

  it('stays inside range', () => {
    const rng = new SeededRng(7);
    for (let i = 0; i < 200; i += 1) {
      const n = rng.nextInt(11);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(11);
    }
  });
});
