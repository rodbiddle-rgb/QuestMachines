import type { CardDefinition, CommittedPlay, PresentationCommand } from '../../shared/types.ts';
import { audio } from '../audio.ts';
import type { ReelApi } from './ReelHost.tsx';
import { paylineWinText, spinTotalText } from './win-copy.ts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export async function presentCommand(
  command: PresentationCommand,
  api: ReelApi,
  setBanner: (value: string) => void,
  originalWindow: CommittedPlay['outcome']['window'],
  modifiers: CommittedPlay['outcome']['modifiers'],
  cards: CardDefinition[],
): Promise<void> {
  switch (command.type) {
    case 'spinReels':
      audio.beep('spin');
      for (let i = 0; i < 8; i += 1) {
        const rolling = command.window.map((column) => [
          column[i % 3] ?? column[0] ?? 'rogue',
          column[(i + 1) % 3] ?? column[0] ?? 'rogue',
          column[(i + 2) % 3] ?? column[0] ?? 'rogue',
        ]);
        api.land(rolling, []);
        await sleep(45);
      }
      api.land(command.window, command.modifiers);
      audio.beep('stop');
      await sleep(280);
      break;
    case 'highlightPayline': {
      audio.beep('win');
      api.highlight(command.result.cells, 0x7cfbff);
      const cardName =
        cards.find((card) => card.id === command.result.cardId)?.name ?? command.result.cardId;
      setBanner(paylineWinText(command.result, cardName));
      await sleep(1100);
      api.clearHighlight();
      break;
    }
    case 'showExtraAward':
      setBanner(`${command.award.note}: +${command.award.amount} GP`);
      await sleep(800);
      break;
    case 'showSpinTotal':
      if (command.amount > 0) {
        setBanner(spinTotalText(command.amount));
        await sleep(1600);
      }
      break;
    case 'showEncounterTrigger':
      audio.beep('trigger');
      setBanner(`Encounter! ${command.freeSpins} Free Spins`);
      await sleep(900);
      break;
    case 'caperStep':
      audio.beep('caper');
      if (!command.step.skipped) {
        api.land(command.step.window, modifiers);
        api.highlight([{ reel: command.step.reelIndex, row: command.step.row }], 0xfacc15);
        setBanner(`Caper ${command.step.reelIndex + 1}:${command.step.row + 1} +${command.step.stepAward} GP`);
        await sleep(550);
        api.land(originalWindow, modifiers);
        api.clearHighlight();
      } else {
        await sleep(80);
      }
      break;
    case 'showQuestComplete':
      audio.beep('complete');
      setBanner(`QUEST COMPLETE — ${command.found}/${command.target}`);
      await sleep(900);
      break;
    case 'showEncounterTotal':
      audio.beep('complete');
      setBanner(`Encounter Win ${command.amount} GP`);
      await sleep(900);
      break;
    default: {
      const _never: never = command;
      return _never;
    }
  }
}
