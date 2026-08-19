import type { QuestDefinition } from '../../engine/policies.ts';
import { gooseWishConfig } from './config.ts';
import { goldenEggBonusPolicy, goldenEggModifierPolicy } from './golden-egg.ts';
import { gooseCaperPolicy } from './caper.ts';

export const gooseWishQuest: QuestDefinition = {
  config: gooseWishConfig,
  modifierPolicies: [goldenEggModifierPolicy],
  extraAwardPolicies: [goldenEggBonusPolicy],
  subEncounterPolicies: [gooseCaperPolicy],
};
