import { addGp, gp, type Gp } from '../shared/gp.ts';
import type { EncounterState } from '../shared/types.ts';
import type { WagerSettings } from '../shared/wager.ts';
import { evaluate } from '../engine/evaluate.ts';
import { beginEncounter } from '../engine/encounter-start.ts';
import type { QuestDefinition } from '../engine/policies.ts';
import type { Rng } from '../engine/rng.ts';
import { spinCost } from '../engine/wager.ts';

export interface PaidSpinRecord {
  wagered: Gp;
  baseAward: Gp;
  encounterAward: Gp;
  totalAward: Gp;
  hit: boolean;
  netPositive: boolean;
  encounterTriggered: boolean;
  retriggers: number;
  encounterLength: number;
  questCompleted: boolean;
  questTarget: string | null;
  caperOccurred: boolean;
  caperAward: Gp;
  cardContribution: Record<string, number>;
  maxAward: Gp;
}

export function playPaidSpin(
  definition: QuestDefinition,
  wager: WagerSettings,
  rng: Rng,
  autoChoiceId: string,
): PaidSpinRecord {
  const cost = spinCost(definition.config, wager);
  const base = evaluate({
    definition,
    wager,
    intent: 'baseSpin',
    encounter: null,
    rng,
  });

  const cardContribution: Record<string, number> = {};
  for (const line of base.outcome.paylineResults) {
    cardContribution[line.cardId] = (cardContribution[line.cardId] ?? 0) + line.award;
  }

  let encounterAward = gp(0);
  let retriggers = 0;
  let encounterLength = 0;
  let questCompleted = false;
  let questTarget: string | null = null;
  let caperOccurred = false;
  let caperAward = gp(0);
  let maxAward = base.outcome.spinAward;

  if (base.outcome.encounterTriggered) {
    let encounter: EncounterState = beginEncounter(
      definition.config,
      definition.encounterPolicy,
      'sim',
      wager,
      cost,
    );
    if (encounter.pendingChoice && definition.encounterPolicy?.applyChoice) {
      encounter = definition.encounterPolicy.applyChoice(
        encounter,
        autoChoiceId,
        definition.config,
        cost,
      );
      questTarget = autoChoiceId;
    }
    while (encounter.remaining > 0) {
      const free = evaluate({
        definition,
        wager: encounter.lockedWager,
        intent: 'freeSpin',
        encounter,
        rng,
      });
      encounter = free.encounter ?? encounter;
      encounterLength += 1;
      if (free.outcome.scatter.retriggered) {
        retriggers += 1;
      }
      if (free.outcome.caperSteps.some((step) => !step.skipped)) {
        caperOccurred = true;
        const stepSum = free.outcome.caperSteps.reduce((total, step) => total + step.stepAward, 0);
        caperAward = gp(caperAward + stepSum);
      }
      if (free.outcome.questCompletedThisSpin) {
        questCompleted = true;
      }
      for (const line of free.outcome.paylineResults) {
        cardContribution[line.cardId] = (cardContribution[line.cardId] ?? 0) + line.award;
      }
      maxAward = gp(Math.max(maxAward, free.outcome.spinAward));
      if (free.outcome.encounterEnded) {
        encounterAward = encounter.encounterWin;
        maxAward = gp(Math.max(maxAward, encounterAward));
        break;
      }
    }
  }

  const totalAward = addGp(base.outcome.spinAward, encounterAward);
  return {
    wagered: cost,
    baseAward: base.outcome.spinAward,
    encounterAward,
    totalAward,
    hit: totalAward > 0,
    netPositive: totalAward > cost,
    encounterTriggered: base.outcome.encounterTriggered,
    retriggers,
    encounterLength,
    questCompleted,
    questTarget,
    caperOccurred,
    caperAward,
    cardContribution,
    maxAward,
  };
}
