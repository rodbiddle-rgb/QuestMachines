import type { QuestId } from '../shared/ids.ts';
import type { PublicQuestConfig, QuestSummary } from '../shared/types.ts';
import type { QuestDefinition } from '../engine/policies.ts';
import { toPublicConfig } from '../engine/policies.ts';
import { orcAttackQuest } from './orc-attack/index.ts';
import { gooseWishQuest } from './goose-wish/index.ts';

const QUESTS: QuestDefinition[] = [orcAttackQuest, gooseWishQuest];

export function listQuestDefinitions(): QuestDefinition[] {
  return QUESTS;
}

export function getQuestDefinition(questId: QuestId): QuestDefinition {
  const found = QUESTS.find((quest) => quest.config.id === questId);
  if (!found) {
    throw new Error(`Unknown Quest '${questId}'`);
  }
  return found;
}

export function toPublicQuestConfig(definition: QuestDefinition): PublicQuestConfig {
  const rest = toPublicConfig(definition.config);
  return {
    id: rest.id,
    version: rest.version,
    metadata: rest.metadata,
    layout: rest.layout,
    cards: rest.cards,
    paylines: rest.paylines,
    paylineBlocks: rest.paylineBlocks,
    payDirections: rest.payDirections,
    wager: rest.wager,
    paytable: rest.paytable,
    wild: rest.wild,
    scatter: rest.scatter,
    ...(rest.modifiers ? { modifiers: rest.modifiers } : {}),
    ...(rest.encounterBountyMultipliers
      ? { encounterBountyMultipliers: rest.encounterBountyMultipliers }
      : {}),
    playerRules: rest.playerRules,
    initialWindow: rest.initialWindow,
    ...(rest.encounterIntro ? { encounterIntro: rest.encounterIntro } : {}),
  };
}

export function toQuestSummary(definition: QuestDefinition, hasSuspendedEncounter: boolean): QuestSummary {
  return {
    id: definition.config.id,
    name: definition.config.metadata.name,
    shortFlavour: definition.config.metadata.shortFlavour,
    mechanicTags: definition.config.metadata.mechanicTags,
    hasSuspendedEncounter,
  };
}

export function assertPaytableHierarchy(definition: QuestDefinition): void {
  const hierarchy = definition.config.paytableHierarchy;
  if (!hierarchy) {
    return;
  }
  for (const count of [3, 4, 5] as const) {
    let previous = -1;
    for (const cardId of hierarchy) {
      const value = definition.config.paytable[cardId]?.[count];
      if (value === undefined) {
        throw new Error(`Paytable missing ${count}-oak for ${cardId} on ${definition.config.id}`);
      }
      if (value <= previous) {
        throw new Error(
          `Paytable hierarchy violated at ${count}-oak on ${definition.config.id}: ${cardId} is not strictly greater`,
        );
      }
      previous = value;
    }
  }
}

for (const quest of QUESTS) {
  assertPaytableHierarchy(quest);
}
