import { addGp, gp, type Gp } from '../shared/gp.ts';
import type { CardId } from '../shared/ids.ts';
import type {
  CaperStep,
  DebugOverrides,
  EncounterState,
  EngineOutcome,
  EvaluationMode,
  ExtraAward,
  ModifierPlacement,
} from '../shared/types.ts';
import { ENGINE_VERSION } from '../shared/types.ts';
import type { WagerSettings } from '../shared/wager.ts';
import { evaluatePaylines, sumAwards } from './paylines.ts';
import type { QuestDefinition } from './policies.ts';
import { questModifierIds } from './policies.ts';
import type { Rng } from './rng.ts';
import { evaluateScatter } from './scatter.ts';
import { buildWindow, drawStops, getReelSet } from './window.ts';

export interface EvaluateInput {
  definition: QuestDefinition;
  wager: WagerSettings;
  intent: 'baseSpin' | 'freeSpin';
  encounter: EncounterState | null;
  rng: Rng;
  debug?: DebugOverrides;
  triggeringCommitId?: string;
}

function cloneWindow(window: CardId[][]): CardId[][] {
  return window.map((column) => [...column]);
}

function applyForcedGooseWithEgg(
  window: CardId[][],
  wildId: CardId,
  existing: ModifierPlacement[],
): { window: CardId[][]; modifiers: ModifierPlacement[] } {
  const reelIndex = window.length - 1;
  const column = window[reelIndex];
  if (!column || column.length === 0) {
    throw new Error('Cannot force Golden-Egg Goose: Reel 5 is empty');
  }
  let row = column.findIndex((card) => card === wildId);
  if (row < 0) {
    row = 1 % column.length;
    const target = window[reelIndex];
    if (!target) {
      throw new Error('Reel 5 missing');
    }
    target[row] = wildId;
  }
  const modifiers = [
    ...existing.filter((m) => m.id !== 'golden_egg'),
    { id: 'golden_egg', reelIndex, row },
  ];
  return { window, modifiers };
}

/**
 * Authoritative evaluation. Presentation must play the returned outcome;
 * it must not call this again with a live Phaser mutation.
 */
export function evaluate(input: EvaluateInput): {
  outcome: EngineOutcome;
  encounter: EncounterState | null;
} {
  const { definition, wager, intent, rng } = input;
  const config = definition.config;
  const inEncounter = intent === 'freeSpin';
  let encounter = input.encounter ? { ...input.encounter, moduleState: { ...input.encounter.moduleState } } : null;

  if (intent === 'freeSpin') {
    if (!encounter) {
      throw new Error('Free Spin requires an Encounter');
    }
    if (encounter.remaining <= 0) {
      throw new Error('No Free Spins remaining');
    }
    // Consume exactly once at commit start (DESIGN §12.2).
    encounter.remaining -= 1;
  }

  const mode: EvaluationMode = inEncounter ? 'freeSpinStatic' : 'baseStatic';
  const reelSetId =
    definition.reelSetPolicy?.select({ inEncounter, config }) ?? config.defaultReelSet;
  const strips = getReelSet(config, reelSetId);

  const debug = input.debug;
  let window: CardId[][];
  let stops: number[];
  if (debug?.forceWindow) {
    window = cloneWindow(debug.forceWindow);
    stops = strips.map(() => 0);
  } else if (debug?.forceStops) {
    stops = [...debug.forceStops];
    window = buildWindow(strips, stops, config.layout.rowCount);
  } else {
    stops = drawStops(strips, rng);
    window = buildWindow(strips, stops, config.layout.rowCount);
  }

  const allowedModifierIds = questModifierIds(definition);
  let modifiers: ModifierPlacement[] = [];
  if (debug?.forceModifier && allowedModifierIds.has(debug.forceModifier.id)) {
    modifiers = [debug.forceModifier];
  } else if (!debug?.forceModifier) {
    const windowCtx = { config, window, mode, inEncounter };
    for (const policy of definition.modifierPolicies) {
      modifiers.push(...policy.apply(windowCtx, rng));
    }
  }

  if (debug?.forceGoldenEggGoose && allowedModifierIds.has('golden_egg')) {
    const forced = applyForcedGooseWithEgg(window, config.wild.cardId, modifiers);
    window = forced.window;
    modifiers = forced.modifiers;
  }

  const scatter = evaluateScatter(window, config, {
    inEncounter,
    forceTrigger: debug?.forceEncounter === true,
  });

  const paylineResults = evaluatePaylines(window, config, wager);
  const evalCtx = {
    config,
    window,
    mode,
    wager,
    modifiers,
    paylineResults,
    inEncounter,
  };

  const extraAwards: ExtraAward[] = [];
  for (const policy of definition.extraAwardPolicies) {
    extraAwards.push(...policy.evaluate(evalCtx));
  }

  const caperSteps: CaperStep[] = [];
  let questCompletedThisSpin = false;

  if (inEncounter && encounter) {
    encounter.completed += 1;
    if (definition.encounterPolicy) {
      const next = definition.encounterPolicy.onFreeSpinEvaluated({ ...evalCtx, encounter });
      questCompletedThisSpin = Boolean(next.moduleState['justCompleted']);
      encounter = { ...next, moduleState: { ...next.moduleState, justCompleted: false } };
    }
    if (scatter.retriggered) {
      encounter.remaining += scatter.freeSpinsAwarded;
      encounter.awarded += scatter.freeSpinsAwarded;
    }
    const staticCtx = { ...evalCtx, encounter };
    for (const policy of definition.subEncounterPolicies) {
      if (policy.shouldTrigger(staticCtx)) {
        caperSteps.push(...policy.resolve(staticCtx));
      }
    }
  }

  const caperAward = caperSteps.reduce((total, step) => gp(total + step.stepAward), gp(0));
  const extraTotal = extraAwards.reduce((total, award) => gp(total + award.amount), gp(0));
  const spinAward = gp(sumAwards(paylineResults) + extraTotal + caperAward);

  if (inEncounter && encounter) {
    encounter.encounterWin = gp(encounter.encounterWin + spinAward);
  }

  const encounterEnded = inEncounter && encounter !== null && encounter.remaining === 0;
  const completionAwards: ExtraAward[] = [];
  if (encounterEnded && encounter && definition.encounterPolicy) {
    const lockedTotal = gp(encounter.lockedWager.paylineBlock * encounter.lockedWager.gpPerLine);
    completionAwards.push(
      ...definition.encounterPolicy.completionAwards(encounter, config, lockedTotal),
    );
    const bounty = completionAwards.reduce((total, award) => gp(total + award.amount), gp(0));
    encounter.encounterWin = addGp(encounter.encounterWin, bounty);
  }

  const encounterTriggered = !inEncounter && scatter.triggered;

  const outcome: EngineOutcome = {
    engineVersion: ENGINE_VERSION,
    questId: config.id,
    questVersion: config.version,
    stops,
    reelSetId,
    window,
    modifiers,
    paylineResults,
    extraAwards,
    scatter,
    caperSteps,
    spinAward,
    completionAwards,
    encounterTriggered,
    encounterEnded,
    questCompletedThisSpin,
    evaluationMode: mode,
  };

  return { outcome, encounter };
}

export function sumStepAwards(steps: CaperStep[]): Gp {
  return steps.reduce((total, step) => gp(total + step.stepAward), gp(0));
}
