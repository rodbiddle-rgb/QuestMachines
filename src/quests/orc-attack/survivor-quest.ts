import { gp, type Gp } from '../../shared/gp.ts';
import type { ExtraAward, QuestConfig, EncounterChoicePrompt, EncounterState } from '../../shared/types.ts';
import type { WagerSettings } from '../../shared/wager.ts';
import { countVisible } from '../../engine/scatter.ts';
import type { EncounterPolicy, FreeSpinStaticContext, ReelSetPolicy } from '../../engine/policies.ts';

export interface SurvivorQuestState {
  target: number | null;
  found: number;
  completed: boolean;
  justCompleted?: boolean;
}

const TARGETS = [15, 30, 50] as const;

export function readSurvivorState(encounter: EncounterState): SurvivorQuestState {
  const raw = encounter.moduleState['survivorQuest'];
  if (raw && typeof raw === 'object') {
    const s = raw as SurvivorQuestState;
    return {
      target: s.target,
      found: s.found,
      completed: s.completed,
      ...(s.justCompleted === true ? { justCompleted: true } : {}),
    };
  }
  return { target: null, found: 0, completed: false };
}

export function writeSurvivorState(encounter: EncounterState, state: SurvivorQuestState): EncounterState {
  return {
    ...encounter,
    moduleState: {
      ...encounter.moduleState,
      survivorQuest: state,
      justCompleted: state.justCompleted === true,
      questFound: state.found,
      questTarget: state.target,
    },
  };
}

export const survivorReelSetPolicy: ReelSetPolicy = {
  select({ inEncounter }) {
    return inEncounter ? 'encounter' : 'base';
  },
};

export const survivorQuestPolicy: EncounterPolicy = {
  id: 'survivor-quest',

  promptOnStart(config: QuestConfig, _lockedWager: WagerSettings, lockedTotalWager: Gp): EncounterChoicePrompt {
    const multipliers = config.encounterBountyMultipliers ?? {};
    return {
      title: 'Choose your Quest',
      prompt: 'How many Survivors will you try to find?',
      options: TARGETS.map((target) => {
        const multiplier = multipliers[String(target)] ?? 0;
        return {
          id: String(target),
          label: `Find ${target} Survivors`,
          bountyGp: gp(multiplier * lockedTotalWager),
        };
      }),
    };
  },

  applyChoice(encounter, choiceId) {
    const target = Number(choiceId);
    if (!TARGETS.includes(target as (typeof TARGETS)[number])) {
      throw new Error(`Unknown Survivor Quest target '${choiceId}'`);
    }
    const next = writeSurvivorState(encounter, { target, found: 0, completed: false });
    const { pendingChoice: _removed, ...rest } = next;
    return rest;
  },

  onFreeSpinEvaluated(ctx: FreeSpinStaticContext): EncounterState {
    const state = readSurvivorState(ctx.encounter);
    const visible = countVisible(ctx.window, ctx.config.wild.cardId);
    if (state.completed || state.target === null) {
      return writeSurvivorState(ctx.encounter, { ...state, justCompleted: false });
    }
    const nextFound = Math.min(state.target, state.found + visible);
    const completed = nextFound >= state.target;
    return writeSurvivorState(ctx.encounter, {
      target: state.target,
      found: nextFound,
      completed,
      justCompleted: completed && !state.completed,
    });
  },

  completionAwards(encounter, config, lockedTotalWager): ExtraAward[] {
    const state = readSurvivorState(encounter);
    if (!state.completed || state.target === null) {
      return [];
    }
    const multiplier = config.encounterBountyMultipliers?.[String(state.target)] ?? 0;
    return [
      {
        kind: 'quest_bounty',
        amount: gp(multiplier * lockedTotalWager),
        note: `Survivor Quest ${state.found}/${state.target} bounty`,
      },
    ];
  },
};
