import { gp } from '../../shared/gp.ts';
import type { CardDefinition, QuestConfig } from '../../shared/types.ts';
import { TWENTY_PAYLINES } from '../payline-map.ts';
import { buildStrip, fiveReels } from '../strip-builder.ts';

const CARDS: CardDefinition[] = [
  { id: 'rogue', name: 'Rogue', kind: 'standard', colour: '#6b7280' },
  { id: 'fighter', name: 'Fighter', kind: 'standard', colour: '#92400e' },
  { id: 'wizard', name: 'Wizard', kind: 'standard', colour: '#1d4ed8' },
  { id: 'cleric', name: 'Cleric', kind: 'standard', colour: '#f8fafc' },
  { id: 'grunt', name: 'Grunt', kind: 'premium', colour: '#166534' },
  { id: 'healing_potion', name: 'Healing Potion', kind: 'premium', colour: '#9d174d' },
  { id: 'plunder', name: 'Plunder', kind: 'premium', colour: '#a16207' },
  { id: 'warchief', name: 'Warchief', kind: 'premium', colour: '#7f1d1d' },
  { id: 'survivor', name: 'Survivor', kind: 'wild', colour: '#f59e0b' },
  { id: 'hiding_place', name: 'Hiding Place', kind: 'encounter', colour: '#111827' },
];

/**
 * Provisional virtual-reel weights. Not a certified math file.
 * Encounter increases Survivor copies without changing Hiding Place copies,
 * so scatter frequency stays matched while Wilds appear more often.
 */
const BASE_WEIGHTS = [
  { card: 'hiding_place', count: 2 },
  { card: 'survivor', count: 2 },
  { card: 'warchief', count: 1 },
  { card: 'plunder', count: 2 },
  { card: 'healing_potion', count: 2 },
  { card: 'grunt', count: 3 },
  { card: 'cleric', count: 4 },
  { card: 'wizard', count: 5 },
  { card: 'fighter', count: 6 },
  { card: 'rogue', count: 13 },
];

const ENCOUNTER_WEIGHTS = BASE_WEIGHTS.map((row) =>
  row.card === 'survivor'
    ? { card: 'survivor', count: 5 }
    : row.card === 'rogue'
      ? { card: 'rogue', count: 10 }
      : row,
);

const baseStrip = buildStrip(BASE_WEIGHTS);
const encounterStrip = buildStrip(ENCOUNTER_WEIGHTS);

export const orcAttackConfig: QuestConfig = {
  id: 'orc-attack',
  version: '0.1.0-provisional',
  metadata: {
    name: 'Orc Attack',
    shortFlavour: 'Reach the village. Rescue Survivors. Survive the raid.',
    mechanicTags: ['20 lines', 'Wild uplift', 'Survivor Quest', 'Free Spins'],
  },
  layout: { reelCount: 5, rowCount: 3 },
  cards: CARDS,
  paytableHierarchy: [
    'rogue',
    'fighter',
    'wizard',
    'cleric',
    'grunt',
    'healing_potion',
    'plunder',
    'warchief',
    'survivor',
  ],
  reelSets: {
    base: fiveReels(baseStrip),
    encounter: fiveReels(encounterStrip),
  },
  defaultReelSet: 'base',
  paylines: TWENTY_PAYLINES,
  paylineBlocks: [1, 5, 10, 20],
  payDirections: ['L2R'],
  wager: {
    gpPerLineOptions: [gp(1), gp(2), gp(5), gp(10)],
    defaultPaylineBlock: 1,
    defaultGpPerLine: gp(1),
  },
  paytable: {
    rogue: { 3: gp(5), 4: gp(15), 5: gp(30) },
    fighter: { 3: gp(10), 4: gp(20), 5: gp(50) },
    wizard: { 3: gp(15), 4: gp(30), 5: gp(80) },
    cleric: { 3: gp(20), 4: gp(50), 5: gp(150) },
    grunt: { 3: gp(25), 4: gp(75), 5: gp(250) },
    healing_potion: { 3: gp(30), 4: gp(100), 5: gp(400) },
    plunder: { 3: gp(50), 4: gp(150), 5: gp(650) },
    warchief: { 3: gp(75), 4: gp(300), 5: gp(1500) },
    survivor: { 3: gp(150), 4: gp(750), 5: gp(5000) },
  },
  wild: {
    cardId: 'survivor',
    substitutesFor: 'ordinaryCards',
    neverSubstitutesFor: ['hiding_place'],
    naturalCombinationPays: true,
    assistedMultiplier: 2,
    assistedMultiplierStacks: false,
    minMatch: 3,
  },
  scatter: {
    cardId: 'hiding_place',
    evaluation: 'scatteredVisible',
    triggerAt: 3,
    extraAtFourOrFive: 'none',
    scatterPaytable: null,
    awardFreeSpins: 15,
    retrigger: { additionalFreeSpins: 15 },
  },
  encounterBountyMultipliers: {
    '15': 30,
    '30': 100,
    '50': 500,
  },
  initialWindow: [
    ['wizard', 'rogue', 'fighter'],
    ['survivor', 'fighter', 'grunt'],
    ['cleric', 'hiding_place', 'rogue'],
    ['wizard', 'plunder', 'fighter'],
    ['warchief', 'rogue', 'healing_potion'],
  ],
  encounterIntro: {
    title: 'Encounter',
    body: 'Hiding Places have opened. Choose one Survivor Quest, then press Begin Encounter before any Free Spin is played.',
  },
  playerRules: [
    'Survivor frequency increases during the Encounter.',
    'Every Survivor appearing anywhere during the Encounter adds +1 to the Quest tally.',
    'You choose one Quest: Find 15, 30, or 50 Survivors. That choice can be made only once per Encounter.',
    'Retriggered Free Spins do not grant a new Quest.',
    'Quest bounty is awarded only if the chosen target is completed.',
    'Encounter Win is all Encounter payline awards plus the Quest bounty, if achieved.',
  ],
  mathNotes:
    'Provisional tuning. Starting analysis paytable from the specification. Strip weights and Quest bounty multipliers are not final.',
};
