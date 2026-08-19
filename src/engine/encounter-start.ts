import { gp, type Gp } from '../shared/gp.ts';
import { newId } from '../shared/ids.ts';
import type { EncounterState, QuestConfig } from '../shared/types.ts';
import type { WagerSettings } from '../shared/wager.ts';
import type { EncounterPolicy } from './policies.ts';

export function beginEncounter(
  config: QuestConfig,
  encounterPolicy: EncounterPolicy | undefined,
  commitId: string,
  lockedWager: WagerSettings,
  lockedTotalWager: Gp,
): EncounterState {
  const freeSpins = config.scatter.awardFreeSpins;
  const prompt = encounterPolicy?.promptOnStart?.(config, lockedWager, lockedTotalWager);
  const encounter: EncounterState = {
    encounterId: newId('enc'),
    triggeringCommitId: commitId,
    lockedWager,
    remaining: freeSpins,
    completed: 0,
    awarded: freeSpins,
    encounterWin: gp(0),
    moduleState: {},
  };
  if (prompt) {
    encounter.pendingChoice = prompt;
  }
  return encounter;
}
