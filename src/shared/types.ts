import { gp, type Gp } from './gp.ts';
import type {
  AdventurerId,
  CardId,
  CommitId,
  EncounterId,
  QuestId,
  ReelSetId,
  RequestId,
} from './ids.ts';
import type { WagerSettings } from './wager.ts';

export type { AdventurerId, CardId, CommitId, EncounterId, QuestId, ReelSetId, RequestId } from './ids.ts';
export type { WagerSettings } from './wager.ts';

export type PayDirection = 'L2R' | 'R2L';

export type EvaluationMode = 'baseStatic' | 'freeSpinStatic' | 'caperTemporary';

export type SessionPhase =
  | 'ready'
  | 'presenting'
  | 'awaitingEncounterChoice'
  | 'awaitingEncounterStart'
  | 'encounterReady';

export type LedgerKind =
  | 'base_spin'
  | 'free_spin'
  | 'encounter_credit'
  | 'moneylender'
  | 'developer_adjust';

export interface PaylineDefinition {
  id: number;
  rows: number[];
}

export interface CardDefinition {
  id: CardId;
  name: string;
  kind: 'standard' | 'premium' | 'wild' | 'encounter';
  /** Short colour token for placeholder art. */
  colour: string;
}

export interface WildConfig {
  cardId: CardId;
  substitutesFor: 'ordinaryCards';
  neverSubstitutesFor: CardId[];
  naturalCombinationPays: boolean;
  /** Tuning parameter. ORC ATTACK starts at 2; GOOSE WISH at 1. */
  assistedMultiplier: number;
  assistedMultiplierStacks: false;
  minMatch: number;
}

export interface ScatterConfig {
  cardId: CardId;
  evaluation: 'scatteredVisible';
  triggerAt: number;
  extraAtFourOrFive: 'none';
  scatterPaytable: null;
  awardFreeSpins: number;
  retrigger: { additionalFreeSpins: number };
}

export interface GoldenEggModifierConfig {
  id: 'golden_egg';
  reelIndex: number;
  maxPerSpin: 1;
  /** Starting analysis: 1000 = 10%. Provisional tuning value. */
  probabilityPerTenThousand: number;
  rowSelection: 'uniformVisible';
  /** Starting analysis: 2. Extra award = this × the qualifying line's normal award. */
  qualifyingPaylineMultiplier: number;
  qualifyingDirections: PayDirection[];
  qualifyingMinMatch: number;
  appliesTo: 'staticWindowOnly';
}

export type ModifierConfig = GoldenEggModifierConfig;

export interface PaytableCell {
  3?: Gp;
  4?: Gp;
  5?: Gp;
}

export interface QuestMetadata {
  name: string;
  shortFlavour: string;
  mechanicTags: string[];
}

export interface QuestLayout {
  reelCount: number;
  rowCount: number;
}

export interface QuestWagerConfig {
  gpPerLineOptions: Gp[];
  defaultPaylineBlock: number;
  defaultGpPerLine: Gp;
}

/**
 * Full Quest configuration including secret strips.
 * Never import this from client presentation code.
 */
export interface QuestConfig {
  id: QuestId;
  version: string;
  metadata: QuestMetadata;
  layout: QuestLayout;
  cards: CardDefinition[];
  paytableHierarchy?: CardId[];
  reelSets: Record<ReelSetId, CardId[][]>;
  defaultReelSet: ReelSetId;
  paylines: PaylineDefinition[];
  paylineBlocks: number[];
  payDirections: PayDirection[];
  wager: QuestWagerConfig;
  paytable: Record<string, PaytableCell>;
  wild: WildConfig;
  scatter: ScatterConfig;
  modifiers?: ModifierConfig[];
  /** Provisional tuning: Encounter Quest bounty multipliers keyed by target. */
  encounterBountyMultipliers?: Record<string, number>;
  /** Player-facing Encounter/Quest rules. Not mathematics notes. */
  playerRules: string[];
  encounterIntro?: { title: string; body: string };
  /**
   * Presentation-only 5×3 window shown on a fresh Quest entry.
   * Not a Spin, wager, payout, or audit event.
   */
  initialWindow: CardId[][];
  /** Internal note that math knobs are provisional. Never player-facing. */
  mathNotes: string;
}

export interface PublicQuestConfig {
  id: QuestId;
  version: string;
  metadata: QuestMetadata;
  layout: QuestLayout;
  cards: CardDefinition[];
  paylines: PaylineDefinition[];
  paylineBlocks: number[];
  payDirections: PayDirection[];
  wager: QuestWagerConfig;
  paytable: Record<string, PaytableCell>;
  wild: WildConfig;
  scatter: ScatterConfig;
  modifiers?: ModifierConfig[];
  encounterBountyMultipliers?: Record<string, number>;
  playerRules: string[];
  encounterIntro?: { title: string; body: string };
  initialWindow: CardId[][];
}

export interface QuestSummary {
  id: QuestId;
  name: string;
  shortFlavour: string;
  mechanicTags: string[];
  hasSuspendedEncounter: boolean;
}

export interface ModifierPlacement {
  id: string;
  reelIndex: number;
  row: number;
}

export interface PaylineCell {
  reel: number;
  row: number;
}

export interface PaylineResult {
  paylineId: number;
  direction: PayDirection;
  cardId: CardId;
  matchCount: number;
  usedWild: boolean;
  award: Gp;
  cells: PaylineCell[];
}

export interface ExtraAward {
  kind: string;
  amount: Gp;
  paylineId?: number;
  direction?: PayDirection;
  note: string;
}

export interface ScatterResult {
  cardId: CardId;
  count: number;
  triggered: boolean;
  retriggered: boolean;
  freeSpinsAwarded: number;
}

export interface CaperStep {
  reelIndex: number;
  row: number;
  skipped: boolean;
  skipReason?: 'goose' | 'wish' | 'alreadyWildOrScatter';
  window: CardId[][];
  paylineResults: PaylineResult[];
  stepAward: Gp;
}

export type PresentationCommand =
  | { type: 'spinReels'; window: CardId[][]; modifiers: ModifierPlacement[] }
  | { type: 'highlightPayline'; result: PaylineResult }
  | { type: 'showExtraAward'; award: ExtraAward }
  | { type: 'showSpinTotal'; amount: Gp }
  | { type: 'showEncounterTrigger'; freeSpins: number }
  | { type: 'showQuestComplete'; found: number; target: number }
  | { type: 'showCaperStart' }
  | { type: 'caperStep'; step: CaperStep }
  | { type: 'showCaperTotal'; amount: Gp }
  | { type: 'showEncounterTotal'; amount: Gp };

export interface EncounterState {
  encounterId: EncounterId;
  triggeringCommitId: CommitId;
  lockedWager: WagerSettings;
  remaining: number;
  completed: number;
  awarded: number;
  encounterWin: Gp;
  moduleState: Record<string, unknown>;
  pendingChoice?: EncounterChoicePrompt;
}

export interface EncounterChoiceOption {
  id: string;
  label: string;
  bountyGp: Gp;
}

export interface EncounterChoicePrompt {
  title: string;
  prompt: string;
  options: EncounterChoiceOption[];
}

export interface DebugOverrides {
  forceStops?: number[];
  forceWindow?: CardId[][];
  forceEncounter?: boolean;
  forceModifier?: ModifierPlacement;
  forceGoldenEggGoose?: boolean;
}

export interface EngineOutcome {
  engineVersion: string;
  questId: QuestId;
  questVersion: string;
  stops: number[];
  reelSetId: ReelSetId;
  window: CardId[][];
  modifiers: ModifierPlacement[];
  paylineResults: PaylineResult[];
  extraAwards: ExtraAward[];
  scatter: ScatterResult;
  caperSteps: CaperStep[];
  /** Awards from this window (paylines + extras + Caper). Not bounty. */
  spinAward: Gp;
  /** Bounty included only when this commit ends the Encounter. */
  completionAwards: ExtraAward[];
  encounterTriggered: boolean;
  encounterEnded: boolean;
  questCompletedThisSpin: boolean;
  evaluationMode: EvaluationMode;
}

export interface CommittedPlay {
  commitId: CommitId;
  requestId: RequestId;
  intent: 'baseSpin' | 'freeSpin';
  adventurerId: AdventurerId;
  questId: QuestId;
  wager: WagerSettings;
  totalWager: Gp;
  balanceBefore: Gp;
  balanceAfter: Gp;
  encounterWinBefore: Gp;
  encounterWinAfter: Gp;
  outcome: EngineOutcome;
  presentationPlan: PresentationCommand[];
  encounter: EncounterState | null;
  timestamp: string;
}

export interface QuestSessionView {
  adventurerId: AdventurerId;
  questId: QuestId;
  phase: SessionPhase;
  wager: WagerSettings;
  gpBalance: Gp;
  encounter: EncounterState | null;
  pendingCommit: CommittedPlay | null;
  lastOutcome: EngineOutcome | null;
}

export interface AdventurerSummary {
  id: AdventurerId;
  name: string;
  createdAt: string;
  gpBalance: Gp;
}

export interface TreasuryView {
  gpBalance: Gp;
}

export interface DeviceSettings {
  music: boolean;
  sounds: boolean;
  developerMode: boolean;
}

/** New-device defaults. Audio stays silent until the player enables it. */
export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  music: false,
  sounds: false,
  developerMode: false,
};

export interface InspectView {
  session: QuestSessionView;
  lastOutcome: EngineOutcome | null;
  encounter: EncounterState | null;
  rngImplementation: string;
  armedDebug: DebugOverrides | null;
}

export type DeveloperCommand =
  | { type: 'forceStops'; stops: number[] }
  | { type: 'forceWindow'; window: CardId[][] }
  | { type: 'forceEncounter' }
  | { type: 'forceModifier'; placement: ModifierPlacement }
  | { type: 'forceGoldenEggGoose' }
  | { type: 'setEncounterState'; remaining?: number; moduleState?: Record<string, unknown> }
  | { type: 'setGp'; amount: Gp }
  | { type: 'resetQuest' }
  | { type: 'resetAdventurer' };

export class GameServiceError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'GameServiceError';
    this.code = code;
  }
}

export const STARTING_GP = gp(2000);
export const MONEYLENDER_ADVANCE = gp(1000);
export const ENGINE_VERSION = '0.1.0';
