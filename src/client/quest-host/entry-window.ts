import type { CardId } from '../../shared/ids.ts';
import type { PublicQuestConfig, QuestSessionView } from '../../shared/types.ts';

/**
 * Presentation-only window shown on entry. Never a Spin, wager, or settlement.
 */
export function entryWindow(config: PublicQuestConfig, session: QuestSessionView | null): CardId[][] {
  const pending = session?.pendingCommit?.outcome.window;
  if (pending) {
    return pending;
  }
  const last = session?.lastOutcome?.window;
  if (last) {
    return last;
  }
  return config.initialWindow;
}
