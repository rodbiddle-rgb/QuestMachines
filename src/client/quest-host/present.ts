import type { CardDefinition, CaperStep, CommittedPlay, PresentationCommand } from '../../shared/types.ts';
import { sortPaylinesHighestFirst } from '../../shared/win-order.ts';
import { audio } from '../audio.ts';
import type { ReelApi } from './ReelHost.tsx';
import { PRESENT_MS, sleep } from './timings.ts';
import {
  caperStepTotalText,
  caperTotalText,
  paylineWinText,
  spinTotalText,
  type SpinResultView,
} from './win-copy.ts';

function cardName(cards: CardDefinition[], id: string): string {
  return cards.find((card) => card.id === id)?.name ?? id;
}

async function flashCells(
  api: ReelApi,
  cells: { reel: number; row: number }[],
  colour: number,
  durationMs: number,
  signal?: AbortSignal,
): Promise<void> {
  const slice = Math.min(PRESENT_MS.flash, Math.max(40, Math.floor(durationMs / 4)));
  let remaining = signal?.aborted ? 0 : durationMs;
  let on = true;
  while (remaining > 0 && !signal?.aborted) {
    if (on) {
      api.highlight(cells, colour);
    } else {
      api.clearHighlight();
    }
    on = !on;
    const step = Math.min(slice, remaining);
    await sleep(step, signal);
    remaining -= step;
  }
  if (!signal?.aborted) {
    api.highlight(cells, colour);
  }
}

export async function presentWinningLines(args: {
  api: ReelApi;
  results: CommittedPlay['outcome']['paylineResults'];
  cards: CardDefinition[];
  setResult: (patch: Partial<SpinResultView>) => void;
  durationMs: number;
  signal?: AbortSignal;
  loop: boolean;
}): Promise<void> {
  const wins = sortPaylinesHighestFirst(args.results);
  if (wins.length === 0) {
    return;
  }
  do {
    for (const result of wins) {
      if (args.signal?.aborted) {
        return;
      }
      audio.beep('win');
      args.setResult({ line: paylineWinText(result, cardName(args.cards, result.cardId)) });
      await flashCells(args.api, result.cells, 0x7cfbff, args.durationMs, args.signal);
    }
  } while (args.loop && !args.signal?.aborted);
}

export async function presentCommand(
  command: PresentationCommand,
  api: ReelApi,
  setResult: (patch: Partial<SpinResultView>) => void,
  originalWindow: CommittedPlay['outcome']['window'],
  modifiers: CommittedPlay['outcome']['modifiers'],
  cards: CardDefinition[],
  signal?: AbortSignal,
): Promise<void> {
  switch (command.type) {
    case 'spinReels':
      audio.beep('spin');
      for (let i = 0; i < 8; i += 1) {
        if (signal?.aborted) {
          break;
        }
        const rolling = command.window.map((column) => [
          column[i % 3] ?? column[0] ?? 'rogue',
          column[(i + 1) % 3] ?? column[0] ?? 'rogue',
          column[(i + 2) % 3] ?? column[0] ?? 'rogue',
        ]);
        api.land(rolling, []);
        await sleep(PRESENT_MS.reelTick, signal);
      }
      api.land(command.window, command.modifiers);
      audio.beep('stop');
      await sleep(PRESENT_MS.reelStop, signal);
      break;
    case 'highlightPayline': {
      audio.beep('win');
      setResult({ line: paylineWinText(command.result, cardName(cards, command.result.cardId)) });
      await flashCells(api, command.result.cells, 0x7cfbff, PRESENT_MS.line, signal);
      break;
    }
    case 'showExtraAward':
      setResult({ note: `${command.award.note}: +${command.award.amount} GP` });
      await sleep(PRESENT_MS.extra, signal);
      break;
    case 'showSpinTotal':
      if (command.amount > 0) {
        setResult({ total: spinTotalText(command.amount) });
        await sleep(PRESENT_MS.spinTotal, signal);
      }
      break;
    case 'showEncounterTrigger':
      audio.beep('trigger');
      setResult({ note: `Encounter! ${command.freeSpins} Free Spins` });
      await sleep(PRESENT_MS.trigger, signal);
      break;
    case 'showCaperStart':
      audio.beep('caper');
      setResult({ note: 'Goose Caper', line: '', total: '' });
      await sleep(PRESENT_MS.caperIntro, signal);
      break;
    case 'caperStep':
      await presentCaperStep(command.step, api, setResult, originalWindow, modifiers, cards, signal);
      break;
    case 'showCaperTotal':
      audio.beep('complete');
      api.land(originalWindow, modifiers);
      api.clearHighlight();
      setResult({ note: caperTotalText(command.amount), line: '', total: caperTotalText(command.amount) });
      await sleep(PRESENT_MS.caperTotal, signal);
      break;
    case 'showQuestComplete':
      audio.beep('complete');
      setResult({ note: `QUEST COMPLETE — ${command.found}/${command.target}` });
      await sleep(PRESENT_MS.questComplete, signal);
      break;
    case 'showEncounterTotal':
      audio.beep('complete');
      setResult({ note: `Encounter Win ${command.amount} GP` });
      await sleep(PRESENT_MS.encounterTotal, signal);
      break;
    default: {
      const _never: never = command;
      return _never;
    }
  }
}

async function presentCaperStep(
  step: CaperStep,
  api: ReelApi,
  setResult: (patch: Partial<SpinResultView>) => void,
  originalWindow: CommittedPlay['outcome']['window'],
  modifiers: CommittedPlay['outcome']['modifiers'],
  cards: CardDefinition[],
  signal?: AbortSignal,
): Promise<void> {
  if (step.skipped) {
    await sleep(PRESENT_MS.caperStepPause, signal);
    return;
  }
  audio.beep('caper');
  api.land(step.window, modifiers);
  const reel = step.reelIndex + 1;
  const row = step.row + 1;
  setResult({
    note: `Goose Caper — Reel ${reel} row ${row}`,
    line: '',
    total: caperStepTotalText(step.stepAward),
  });
  await sleep(PRESENT_MS.caperStepPause, signal);
  await presentWinningLines({
    api,
    results: step.paylineResults,
    cards,
    setResult,
    durationMs: PRESENT_MS.caperLine,
    loop: false,
    ...(signal ? { signal } : {}),
  });
  setResult({ total: caperStepTotalText(step.stepAward) });
  await sleep(PRESENT_MS.caperStepPause, signal);
  api.land(originalWindow, modifiers);
  api.clearHighlight();
}
