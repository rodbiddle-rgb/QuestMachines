import type { PublicQuestConfig } from '../../shared/types.ts';
import { directionLabel } from '../quest-host/win-copy.ts';

function cardName(config: PublicQuestConfig, id: string): string {
  return config.cards.find((card) => card.id === id)?.name ?? id;
}

export function playerFacingRuleLines(config: PublicQuestConfig): string[] {
  const wildName = cardName(config, config.wild.cardId);
  const scatterName = cardName(config, config.scatter.cardId);
  const ordinaryNote = config.wild.neverSubstitutesFor
    .map((id) => cardName(config, id))
    .join(', ');
  const directions = config.payDirections.map(directionLabel).join(' and ');
  return [
    `${config.layout.reelCount} reels × ${config.layout.rowCount} rows.`,
    `${config.paylines.length} paylines.`,
    `Selectable paylines: ${config.paylineBlocks.join(' / ')}.`,
    `Pays ${directions}${config.payDirections.length === 1 ? ' only' : ''}.`,
    `GP per line: ${config.wager.gpPerLineOptions.join(' / ')}.`,
    `${wildName} is Wild. It substitutes for ordinary Cards only${ordinaryNote ? `, and does not substitute for ${ordinaryNote}` : ''}.`,
    `A Wild-assisted ordinary payline win uses a ${config.wild.assistedMultiplier}× uplift. Natural 3 / 4 / 5 ${wildName} combinations use the ${wildName} paytable.`,
    `${scatterName} is scattered. ${config.scatter.triggerAt}+ ${scatterName}s trigger the Encounter and award ${config.scatter.awardFreeSpins} Free Spins. ${config.scatter.triggerAt}+ during Encounter add ${config.scatter.retrigger.additionalFreeSpins} Free Spins.`,
    ...config.playerRules,
  ];
}
