import { gp, type Gp } from '../shared/gp.ts';
import type { EngineOutcome, PresentationCommand } from '../shared/types.ts';
import { sortPaylinesHighestFirst } from '../shared/win-order.ts';

/**
 * Pure playback script. Skipping commands (future Fast Resolve) must not
 * change the committed awards inside `outcome`.
 */
export function buildPresentationPlan(outcome: EngineOutcome, encounterWinTotal?: Gp): PresentationCommand[] {
  const plan: PresentationCommand[] = [
    { type: 'spinReels', window: outcome.window, modifiers: outcome.modifiers },
  ];

  for (const result of sortPaylinesHighestFirst(outcome.paylineResults)) {
    plan.push({ type: 'highlightPayline', result });
  }
  for (const award of outcome.extraAwards) {
    plan.push({ type: 'showExtraAward', award });
  }
  plan.push({ type: 'showSpinTotal', amount: outcome.spinAward });

  if (outcome.encounterTriggered) {
    plan.push({
      type: 'showEncounterTrigger',
      freeSpins: outcome.scatter.freeSpinsAwarded,
    });
  }

  const caperSteps = outcome.caperSteps;
  if (caperSteps.length > 0) {
    plan.push({ type: 'showCaperStart' });
    for (const step of caperSteps) {
      plan.push({ type: 'caperStep', step });
    }
    const caperTotal = caperSteps.reduce((total, step) => gp(total + step.stepAward), gp(0));
    plan.push({ type: 'showCaperTotal', amount: caperTotal });
  }

  if (outcome.questCompletedThisSpin) {
    plan.push({
      type: 'showQuestComplete',
      found: 0,
      target: 0,
    });
  }

  if (outcome.encounterEnded) {
    plan.push({
      type: 'showEncounterTotal',
      amount: encounterWinTotal ?? gp(outcome.spinAward + bountyFrom(outcome)),
    });
  }

  return plan;
}

function bountyFrom(outcome: EngineOutcome): Gp {
  return outcome.completionAwards.reduce((total, award) => gp(total + award.amount), gp(0));
}

export function withQuestCompleteCounts(
  plan: PresentationCommand[],
  found: number,
  target: number,
): PresentationCommand[] {
  return plan.map((command) =>
    command.type === 'showQuestComplete' ? { ...command, found, target } : command,
  );
}
