import type { QuestSessionView } from '../../shared/types.ts';

/**
 * Automatic Free Spins are a presentation director, not a second ruleset.
 * They only commit when GameService is already in encounterReady.
 */
export function shouldAutoCommitFreeSpin(session: QuestSessionView, blocking: boolean): boolean {
  if (blocking) {
    return false;
  }
  if (session.phase !== 'encounterReady') {
    return false;
  }
  if (session.pendingCommit) {
    return false;
  }
  return (session.encounter?.remaining ?? 0) > 0;
}

export function canInterruptPresentation(session: QuestSessionView): boolean {
  return session.phase === 'presenting' || session.phase === 'ready' || session.phase === 'encounterReady';
}
