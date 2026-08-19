import type { SessionPhase } from '../shared/types.ts';

export type SessionEvent =
  | { type: 'commitBase'; encounterTriggered: boolean; needsChoice: boolean }
  | { type: 'commitFree'; encounterEnded: boolean }
  | { type: 'acknowledge' }
  | { type: 'chooseEncounter' }
  | { type: 'beginEncounterPlay' };

const PRESENTING: SessionPhase = 'presenting';

/**
 * Session phase transitions. Illegal combinations throw rather than coerce.
 * Acknowledgement never appears as an economic event.
 */
export function nextPhase(phase: SessionPhase, event: SessionEvent): SessionPhase {
  switch (event.type) {
    case 'commitBase':
      if (phase !== 'ready') {
        throw new Error(`Cannot commit a base Spin from phase '${phase}'`);
      }
      return PRESENTING;
    case 'commitFree':
      if (phase !== 'encounterReady') {
        throw new Error(`Cannot commit a Free Spin from phase '${phase}'`);
      }
      return PRESENTING;
    case 'acknowledge':
      if (phase !== PRESENTING) {
        throw new Error(`Cannot acknowledge from phase '${phase}'`);
      }
      return 'ready'; // replaced below with context
    case 'chooseEncounter':
      if (phase !== 'awaitingEncounterChoice') {
        throw new Error(`Cannot choose Encounter option from phase '${phase}'`);
      }
      return 'awaitingEncounterStart';
    case 'beginEncounterPlay':
      if (phase !== 'awaitingEncounterStart') {
        throw new Error(`Cannot begin Encounter play from phase '${phase}'`);
      }
      return 'encounterReady';
    default: {
      const _never: never = event;
      return _never;
    }
  }
}

export function phaseAfterAcknowledge(args: {
  intent: 'baseSpin' | 'freeSpin';
  encounterTriggered: boolean;
  needsChoice: boolean;
  encounterEnded: boolean;
}): SessionPhase {
  if (args.intent === 'baseSpin') {
    if (!args.encounterTriggered) {
      return 'ready';
    }
    return args.needsChoice ? 'awaitingEncounterChoice' : 'awaitingEncounterStart';
  }
  return args.encounterEnded ? 'ready' : 'encounterReady';
}

export function canChangeWager(phase: SessionPhase): boolean {
  return phase === 'ready';
}

export function canLeaveQuest(phase: SessionPhase): boolean {
  return (
    phase === 'ready' ||
    phase === 'encounterReady' ||
    phase === 'awaitingEncounterChoice' ||
    phase === 'awaitingEncounterStart'
  );
}

export function canCommitBase(phase: SessionPhase): boolean {
  return phase === 'ready';
}

export function canCommitFree(phase: SessionPhase): boolean {
  return phase === 'encounterReady';
}

export function canAcknowledge(phase: SessionPhase): boolean {
  return phase === 'presenting';
}

export function canChooseEncounter(phase: SessionPhase): boolean {
  return phase === 'awaitingEncounterChoice';
}

export function canBeginEncounterPlay(phase: SessionPhase): boolean {
  return phase === 'awaitingEncounterStart';
}
