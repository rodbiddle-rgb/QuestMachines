import { gp } from '../../shared/gp.ts';
import type { CardDefinition, QuestConfig } from '../../shared/types.ts';
import { firstPaylines } from '../payline-map.ts';
import { buildStrip, fiveReels } from '../strip-builder.ts';

const CARDS: CardDefinition[] = [
  { id: 'rogue', name: 'Rogue', kind: 'standard', colour: '#6b7280' },
  { id: 'fighter', name: 'Fighter', kind: 'standard', colour: '#92400e' },
  { id: 'wizard', name: 'Wizard', kind: 'standard', colour: '#1d4ed8' },
  { id: 'cleric', name: 'Cleric', kind: 'standard', colour: '#f8fafc' },
  { id: 'ring', name: 'Ring', kind: 'premium', colour: '#7c3aed' },
  { id: 'tower', name: 'Tower', kind: 'premium', colour: '#334155' },
  { id: 'feather', name: 'Feather', kind: 'premium', colour: '#e2e8f0' },
  { id: 'apprentice', name: 'Apprentice', kind: 'premium', colour: '#0369a1' },
  { id: 'goose', name: 'Goose', kind: 'wild', colour: '#facc15' },
  { id: 'wish', name: 'Wish', kind: 'encounter', colour: '#db2777' },
];

/**
 * Provisional GOOSE WISH paytable. Hierarchy is required; values are starting analysis only.
 * Rogue < Fighter < Wizard < Cleric < Ring < Tower < Feather < Apprentice < Goose
 */
const WEIGHTS = [
  { card: 'wish', count: 2 },
  { card: 'goose', count: 2 },
  { card: 'apprentice', count: 1 },
  { card: 'feather', count: 2 },
  { card: 'tower', count: 2 },
  { card: 'ring', count: 3 },
  { card: 'cleric', count: 4 },
  { card: 'wizard', count: 5 },
  { card: 'fighter', count: 6 },
  { card: 'rogue', count: 13 },
];

const strip = buildStrip(WEIGHTS);
const reels = fiveReels(strip);

export const gooseWishConfig: QuestConfig = {
  id: 'goose-wish',
  version: '0.1.0-provisional',
  metadata: {
    name: 'Goose Wish',
    shortFlavour: 'An imprecise Wish. A Goose. A chase across the realm.',
    mechanicTags: ['10 lines both ways', 'Golden Egg', 'Goose Caper'],
  },
  layout: { reelCount: 5, rowCount: 3 },
  cards: CARDS,
  paytableHierarchy: [
    'rogue',
    'fighter',
    'wizard',
    'cleric',
    'ring',
    'tower',
    'feather',
    'apprentice',
    'goose',
  ],
  reelSets: {
    base: reels,
    encounter: reels,
  },
  defaultReelSet: 'base',
  paylines: firstPaylines(10),
  paylineBlocks: [1, 5, 10],
  payDirections: ['L2R', 'R2L'],
  wager: {
    gpPerLineOptions: [gp(1), gp(2), gp(5), gp(10)],
    defaultPaylineBlock: 1,
    defaultGpPerLine: gp(1),
  },
  paytable: {
    rogue: { 3: gp(4), 4: gp(12), 5: gp(25) },
    fighter: { 3: gp(8), 4: gp(16), 5: gp(40) },
    wizard: { 3: gp(12), 4: gp(24), 5: gp(60) },
    cleric: { 3: gp(16), 4: gp(40), 5: gp(120) },
    ring: { 3: gp(20), 4: gp(60), 5: gp(200) },
    tower: { 3: gp(25), 4: gp(80), 5: gp(320) },
    feather: { 3: gp(40), 4: gp(120), 5: gp(500) },
    apprentice: { 3: gp(60), 4: gp(250), 5: gp(1200) },
    goose: { 3: gp(120), 4: gp(600), 5: gp(4000) },
  },
  wild: {
    cardId: 'goose',
    substitutesFor: 'ordinaryCards',
    neverSubstitutesFor: ['wish'],
    naturalCombinationPays: true,
    assistedMultiplier: 1,
    assistedMultiplierStacks: false,
    minMatch: 3,
  },
  scatter: {
    cardId: 'wish',
    evaluation: 'scatteredVisible',
    triggerAt: 3,
    extraAtFourOrFive: 'none',
    scatterPaytable: null,
    awardFreeSpins: 15,
    retrigger: { additionalFreeSpins: 15 },
  },
  modifiers: [
    {
      id: 'golden_egg',
      reelIndex: 4,
      maxPerSpin: 1,
      probabilityPerTenThousand: 1000,
      rowSelection: 'uniformVisible',
      qualifyingPaylineMultiplier: 2,
      qualifyingDirections: ['L2R'],
      qualifyingMinMatch: 5,
      appliesTo: 'staticWindowOnly',
    },
  ],
  mathNotes:
    'Provisional tuning. Paytable honours the required hierarchy but is not a final math file. Golden Egg appearance starts at 10% with a 2× additional line award.',
  initialWindow: [
    ['wizard', 'rogue', 'fighter'],
    ['goose', 'cleric', 'ring'],
    ['wish', 'fighter', 'tower'],
    ['feather', 'rogue', 'cleric'],
    ['apprentice', 'goose', 'wizard'],
  ],
  encounterIntro: {
    title: 'Encounter',
    body: 'Wishes scatter and Free Spins begin only after you press Begin Encounter. A Golden Egg on Goose may enhance a left-to-right five-Card line. During Free Spins, a Golden-Egg Goose can start the Caper.',
  },
  playerRules: [
    'Press Begin Encounter before the first Free Spin.',
    'Golden Egg may appear on Reel 5. It belongs only to this Quest.',
    'A left-to-right five-Card win whose Reel 5 cell carries the Golden Egg receives that line’s extra award.',
    'If a Goose carrying the Golden Egg appears during Free Spins, the Caper may begin. Caper does not create new Golden Egg awards.',
  ],
};
