/** Presentation playback helpers.

    Settlement already happened at commit. This module only orchestrates
    Phaser playback and the presentation-phase acknowledgement.
*/

import type { CommittedPlay, PresentationCommand } from '../../shared/types.ts';
import type { ReelApi } from './ReelHost.tsx';

export async function presentCommittedSpin(args: {
  commitId: string;
  play: (commitId: string) => Promise<void>;
  acknowledge: (commitId: string) => Promise<void>;
}): Promise<void> {
  let acknowledged = false;
  const ackOnce = async (): Promise<void> => {
    if (acknowledged) {
      return;
    }
    acknowledged = true;
    await args.acknowledge(args.commitId);
  };
  try {
    await args.play(args.commitId);
  } finally {
    await ackOnce();
  }
}

export function waitFor<T>(
  get: () => T | null | undefined,
  timeoutMs: number,
  label = 'value',
): Promise<T> {
  const existing = get();
  if (existing) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const id = setInterval(() => {
      const value = get();
      if (value) {
        clearInterval(id);
        resolve(value);
      } else if (Date.now() - started > timeoutMs) {
        clearInterval(id);
        reject(new Error(`Timed out waiting for ${label}`));
      }
    }, 16);
  });
}

export async function runCommittedPresentation(args: {
  play: CommittedPlay;
  getApi: () => ReelApi | null | undefined;
  presentCommand: (command: PresentationCommand, api: ReelApi) => Promise<void>;
  acknowledge: (commitId: string) => Promise<void>;
  hostTimeoutMs?: number;
  signal?: AbortSignal;
}): Promise<void> {
  await presentCommittedSpin({
    commitId: args.play.commitId,
    play: async () => {
      if (args.play.presentationPlan.length === 0) {
        throw new Error('Committed play has an empty PresentationPlan');
      }
      const api = await waitFor(args.getApi, args.hostTimeoutMs ?? 8000, 'Phaser reel host');
      for (const command of args.play.presentationPlan) {
        await args.presentCommand(command, api);
      }
    },
    acknowledge: args.acknowledge,
  });
}
