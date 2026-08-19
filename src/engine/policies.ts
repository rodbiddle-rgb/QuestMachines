import type { Gp } from '../shared/gp.ts';
import type { CardId } from '../shared/ids.ts';
import type { Rng } from './rng.ts';
import type {
  CaperStep,
  EncounterChoicePrompt,
  EncounterState,
  EvaluationMode,
  ExtraAward,
  ModifierPlacement,
  PaylineResult,
  QuestConfig,
} from '../shared/types.ts';
import type { WagerSettings } from '../shared/wager.ts';

export interface ModeContext {
  inEncounter: boolean;
  config: QuestConfig;
}

export interface WindowContext {
  config: QuestConfig;
  window: CardId[][];
  mode: EvaluationMode;
  inEncounter: boolean;
}

export interface EvaluationContext {
  config: QuestConfig;
  window: CardId[][];
  mode: EvaluationMode;
  wager: WagerSettings;
  modifiers: ModifierPlacement[];
  paylineResults: PaylineResult[];
  inEncounter: boolean;
}

export interface FreeSpinStaticContext extends EvaluationContext {
  encounter: EncounterState;
}

export interface ReelSetPolicy {
  select(ctx: ModeContext): string;
}

export interface ModifierPolicy {
  readonly id: string;
  apply(ctx: WindowContext, rng: Rng): ModifierPlacement[];
}

export interface ExtraAwardPolicy {
  readonly id: string;
  evaluate(ctx: EvaluationContext): ExtraAward[];
}

export interface EncounterPolicy {
  readonly id: string;
  promptOnStart?(
    config: QuestConfig,
    lockedWager: WagerSettings,
    lockedTotalWager: Gp,
  ): EncounterChoicePrompt | null;
  applyChoice?(
    encounter: EncounterState,
    choiceId: string,
    config: QuestConfig,
    lockedTotalWager: Gp,
  ): EncounterState;
  onFreeSpinEvaluated(ctx: FreeSpinStaticContext): EncounterState;
  completionAwards(encounter: EncounterState, config: QuestConfig, lockedTotalWager: Gp): ExtraAward[];
}

export interface SubEncounterPolicy {
  readonly id: string;
  shouldTrigger(ctx: FreeSpinStaticContext): boolean;
  /**
   * Must not call RNG. Caper is a pure traversal of the already-committed window.
   */
  resolve(ctx: FreeSpinStaticContext): CaperStep[];
}

export interface QuestDefinition {
  config: QuestConfig;
  reelSetPolicy?: ReelSetPolicy;
  modifierPolicies: ModifierPolicy[];
  extraAwardPolicies: ExtraAwardPolicy[];
  encounterPolicy?: EncounterPolicy;
  subEncounterPolicies: SubEncounterPolicy[];
}

/** Modifier ids this Quest may generate or display. Empty means none. */
export function questModifierIds(definition: QuestDefinition): Set<string> {
  const ids = new Set<string>();
  for (const policy of definition.modifierPolicies) {
    ids.add(policy.id);
  }
  for (const modifier of definition.config.modifiers ?? []) {
    ids.add(modifier.id);
  }
  return ids;
}

export function toPublicConfig(config: QuestConfig): Omit<QuestConfig, 'reelSets' | 'defaultReelSet'> & {
  defaultReelSet?: undefined;
  reelSets?: undefined;
} {
  const { reelSets: _reelSets, defaultReelSet: _default, ...rest } = config;
  return rest;
}
