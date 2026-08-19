import { useEffect, useState, type ReactNode } from 'react';
import type { GameService } from '../../game-service/contract.ts';
import { gp } from '../../shared/gp.ts';
import type { InspectView, SessionPhase } from '../../shared/types.ts';

export function DevPanel({
  service,
  adventurerId,
  questId,
  sessionPhase,
  onChanged,
}: {
  service: GameService;
  adventurerId: string;
  questId: string;
  sessionPhase: SessionPhase;
  onChanged: () => void;
}): ReactNode {
  const [inspect, setInspect] = useState<InspectView | null>(null);
  const [forceNote, setForceNote] = useState<string | null>(null);
  const [gpValue, setGpValue] = useState('5000');
  const [remaining, setRemaining] = useState('8');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void service
      .inspect(adventurerId, questId)
      .then((view) => {
        setInspect(view);
        if (view.armedDebug?.forceEncounter) {
          setForceNote('Next Spin: Encounter forced');
        } else if (forceNote === 'Next Spin: Encounter forced') {
          setForceNote('Encounter force consumed.');
        }
      })
      .catch(() => {
        /* inspect requires Developer Mode */
      });
  }, [adventurerId, forceNote, questId, service, sessionPhase]);

  async function run(label: string, fn: () => Promise<unknown>): Promise<void> {
    try {
      setError(null);
      await fn();
      const view = await service.inspect(adventurerId, questId);
      setInspect(view);
      if (view.armedDebug?.forceEncounter) {
        setForceNote('Next Spin: Encounter forced');
      }
      onChanged();
    } catch (err) {
      setError(`${label}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div className="plaque dev-panel">
      <h2>Developer Mode</h2>
      <p className="muted">Commands go through GameService into the real engine. Not a second ruleset.</p>
      {forceNote ? <p>{forceNote}</p> : null}
      <div className="row">
        <button className="btn" type="button" onClick={() => void run('inspect', async () => service.inspect(adventurerId, questId))}>
          Inspect
        </button>
        <button
          className="btn"
          type="button"
          onClick={() => void run('force encounter', () => service.applyDeveloperCommand(adventurerId, questId, { type: 'forceEncounter' }))}
        >
          Arm Encounter
        </button>
        <button
          className="btn"
          type="button"
          onClick={() =>
            void run('force egg goose', () =>
              service.applyDeveloperCommand(adventurerId, questId, { type: 'forceGoldenEggGoose' }),
            )
          }
        >
          Arm Golden-Egg Goose
        </button>
        <button
          className="btn"
          type="button"
          onClick={() =>
            void run('force egg middle', () =>
              service.applyDeveloperCommand(adventurerId, questId, {
                type: 'forceModifier',
                placement: { id: 'golden_egg', reelIndex: 4, row: 1 },
              }),
            )
          }
        >
          Arm Egg (middle)
        </button>
        <input value={gpValue} onChange={(event) => { setGpValue(event.target.value); }} aria-label="GP" />
        <button
          className="btn"
          type="button"
          onClick={() =>
            void run('set GP', () =>
              service.applyDeveloperCommand(adventurerId, questId, { type: 'setGp', amount: gp(Number(gpValue)) }),
            )
          }
        >
          Set GP
        </button>
        <input value={remaining} onChange={(event) => { setRemaining(event.target.value); }} aria-label="Remaining" />
        <button
          className="btn"
          type="button"
          onClick={() =>
            void run('set remaining', () =>
              service.applyDeveloperCommand(adventurerId, questId, {
                type: 'setEncounterState',
                remaining: Number(remaining),
              }),
            )
          }
        >
          Set remaining
        </button>
        <button
          className="btn"
          type="button"
          onClick={() => void run('reset quest', () => service.applyDeveloperCommand(adventurerId, questId, { type: 'resetQuest' }))}
        >
          Reset Quest
        </button>
      </div>
      {error ? <p>{error}</p> : null}
      {inspect?.lastOutcome ? (
        <pre>
          {JSON.stringify(
            {
              phase: inspect.session.phase,
              armedDebug: inspect.armedDebug,
              spinAward: inspect.lastOutcome.spinAward,
              scatter: inspect.lastOutcome.scatter,
              modifiers: inspect.lastOutcome.modifiers,
              paylines: inspect.lastOutcome.paylineResults,
              extra: inspect.lastOutcome.extraAwards,
              caperSteps: inspect.lastOutcome.caperSteps.length,
              remaining: inspect.encounter?.remaining,
            },
            null,
            2,
          )}
        </pre>
      ) : null}
    </div>
  );
}
