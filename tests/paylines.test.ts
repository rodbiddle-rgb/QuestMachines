import { describe, expect, it } from 'vitest';
import { gp } from '../src/shared/gp.ts';
import type { QuestConfig } from '../src/shared/types.ts';
import { evaluatePaylines } from '../src/engine/paylines.ts';

const mini: QuestConfig = {
  id: 'mini',
  version: 'test',
  metadata: { name: 'Mini', shortFlavour: '', mechanicTags: [] },
  layout: { reelCount: 5, rowCount: 3 },
  cards: [
    { id: 'rogue', name: 'Rogue', kind: 'standard', colour: '#000' },
    { id: 'fighter', name: 'Fighter', kind: 'standard', colour: '#000' },
    { id: 'wild', name: 'Wild', kind: 'wild', colour: '#000' },
    { id: 'scatter', name: 'Scatter', kind: 'encounter', colour: '#000' },
  ],
  reelSets: { base: [[], [], [], [], []] },
  defaultReelSet: 'base',
  paylines: [
    { id: 1, rows: [1, 1, 1, 1, 1] },
    { id: 2, rows: [0, 0, 0, 0, 0] },
  ],
  paylineBlocks: [1, 2],
  payDirections: ['L2R', 'R2L'],
  wager: { gpPerLineOptions: [gp(1)], defaultPaylineBlock: 1, defaultGpPerLine: gp(1) },
  paytable: {
    rogue: { 3: gp(5), 4: gp(15), 5: gp(30) },
    fighter: { 3: gp(10), 4: gp(20), 5: gp(50) },
    wild: { 3: gp(100), 4: gp(400), 5: gp(1000) },
  },
  wild: {
    cardId: 'wild',
    substitutesFor: 'ordinaryCards',
    neverSubstitutesFor: ['scatter'],
    naturalCombinationPays: true,
    assistedMultiplier: 2,
    assistedMultiplierStacks: false,
    minMatch: 3,
  },
  scatter: {
    cardId: 'scatter',
    evaluation: 'scatteredVisible',
    triggerAt: 3,
    extraAtFourOrFive: 'none',
    scatterPaytable: null,
    awardFreeSpins: 15,
    retrigger: { additionalFreeSpins: 15 },
  },
  mathNotes: 'test',
  playerRules: [],
  initialWindow: [
    ['rogue', 'fighter', 'rogue'],
    ['rogue', 'fighter', 'rogue'],
    ['rogue', 'fighter', 'rogue'],
    ['rogue', 'fighter', 'rogue'],
    ['rogue', 'fighter', 'rogue'],
  ],
};

function blank(): string[][] {
  return [
    ['fighter', 'rogue', 'fighter'],
    ['fighter', 'rogue', 'fighter'],
    ['fighter', 'rogue', 'fighter'],
    ['fighter', 'rogue', 'fighter'],
    ['fighter', 'rogue', 'fighter'],
  ];
}

describe('paylines', () => {
  it('pays the 5-oak only, not 3+4+5', () => {
    const window = blank();
    const results = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(results).toHaveLength(1);
    expect(results[0]?.matchCount).toBe(5);
    expect(results[0]?.award).toBe(30);
  });

  it('evaluates R→L independently', () => {
    const window = [
      ['fighter', 'fighter', 'fighter'],
      ['fighter', 'fighter', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
    ];
    const l2r = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    const r2l = evaluatePaylines(window, { ...mini, payDirections: ['R2L'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(l2r).toHaveLength(0);
    expect(r2l[0]?.cardId).toBe('rogue');
    expect(r2l[0]?.matchCount).toBe(3);
  });

  it('pays both directions on the same physical line', () => {
    const window = blank();
    const results = evaluatePaylines(window, mini, { paylineBlock: 1, gpPerLine: gp(1) });
    expect(results).toHaveLength(2);
    expect(results.map((row) => row.direction).sort()).toEqual(['L2R', 'R2L']);
  });

  it('substitutes Wilds and applies assisted multiplier once', () => {
    const window = [
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'wild', 'fighter'],
    ];
    const results = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(results[0]?.cardId).toBe('rogue');
    expect(results[0]?.matchCount).toBe(5);
    expect(results[0]?.usedWild).toBe(true);
    expect(results[0]?.award).toBe(60);
  });

  it('pays natural Wild combinations without the assisted multiplier', () => {
    const window = [
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
    ];
    const results = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(results[0]?.cardId).toBe('wild');
    expect(results[0]?.award).toBe(1000);
  });

  it('does not let Wild substitute for scatter', () => {
    const window = [
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'scatter', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
      ['fighter', 'rogue', 'fighter'],
    ];
    const results = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(results).toHaveLength(0);
  });

  it('chooses the highest interpretation, not the sum', () => {
    const window = [
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'wild', 'fighter'],
      ['fighter', 'fighter', 'fighter'],
      ['fighter', 'fighter', 'fighter'],
    ];
    const results = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(1),
    });
    expect(results).toHaveLength(1);
    expect(results[0]?.cardId).toBe('fighter');
    expect(results[0]?.award).toBe(100);
  });

  it('scales with GP per line and uses configured payline blocks', () => {
    const window = blank();
    const one = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 1,
      gpPerLine: gp(10),
    });
    expect(one[0]?.award).toBe(300);
    const two = evaluatePaylines(window, { ...mini, payDirections: ['L2R'] }, {
      paylineBlock: 2,
      gpPerLine: gp(1),
    });
    expect(two).toHaveLength(2);
  });
});
