import type { QuestDefinition } from '../../engine/policies.ts';
import { orcAttackConfig } from './config.ts';
import { survivorQuestPolicy, survivorReelSetPolicy } from './survivor-quest.ts';

export const orcAttackQuest: QuestDefinition = {
  config: orcAttackConfig,
  reelSetPolicy: survivorReelSetPolicy,
  modifierPolicies: [],
  extraAwardPolicies: [],
  encounterPolicy: survivorQuestPolicy,
  subEncounterPolicies: [],
};
