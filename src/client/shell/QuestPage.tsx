import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { GameService } from '../../game-service/contract.ts';
import { newId } from '../../shared/ids.ts';
import type { CommittedPlay, PublicQuestConfig, QuestSessionView } from '../../shared/types.ts';
import { formatGp, gp } from '../../shared/gp.ts';
import { audio } from '../audio.ts';
import { developerModeFromSearch, withDevSearch } from '../dev-mode.ts';
import { ReelHost, type ReelApi } from '../quest-host/ReelHost.tsx';
import { shouldAutoCommitFreeSpin } from '../quest-host/encounter-autoplay.ts';
import { entryWindow } from '../quest-host/entry-window.ts';
import { runCommittedPresentation } from '../quest-host/playback.ts';
import { presentCommand, presentWinningLines } from '../quest-host/present.ts';
import { PRESENT_MS } from '../quest-host/timings.ts';
import { DevPanel } from '../developer/DevPanel.tsx';
import { MoneylenderOverlay } from './MoneylenderOverlay.tsx';
import { RulesOverlay } from './RulesOverlay.tsx';
import { SettingsOverlay } from './SettingsOverlay.tsx';
import { EMPTY_SPIN_RESULT, spinTotalText, type SpinResultView } from '../quest-host/win-copy.ts';

export function QuestPage({ service }: { service: GameService }): ReactNode {
  const { questId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const adventurerId = sessionStorage.getItem('adventurerId') ?? '';
  const developerMode = developerModeFromSearch(location.search);
  const [session, setSession] = useState<QuestSessionView | null>(null);
  const [config, setConfig] = useState<PublicQuestConfig | null>(null);
  const [spinResult, setSpinResult] = useState<SpinResultView>(EMPTY_SPIN_RESULT);
  const [displayedGp, setDisplayedGp] = useState(0);
  const [blocking, setBlocking] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [rules, setRules] = useState(false);
  const [settings, setSettings] = useState(false);
  const [lender, setLender] = useState(false);
  const apiRef = useRef<ReelApi | null>(null);
  const inFlightCommitRef = useRef<string | null>(null);
  const presentAbortRef = useRef<AbortController | null>(null);
  const cycleAbortRef = useRef<AbortController | null>(null);
  const playDoneRef = useRef<Promise<void>>(Promise.resolve());
  const autoTokenRef = useRef(0);
  const immediateAutoRef = useRef(false);
  const commitLockRef = useRef(false);

  const onHostReady = useCallback((api: ReelApi) => {
    apiRef.current = api;
    setApiReady(true);
  }, []);

  const patchResult = useCallback((patch: Partial<SpinResultView>) => {
    setSpinResult((current) => ({ ...current, ...patch }));
  }, []);

  const abortPresentation = useCallback((): void => {
    autoTokenRef.current += 1;
    presentAbortRef.current?.abort();
    cycleAbortRef.current?.abort();
  }, []);

  const reload = useCallback(async (): Promise<QuestSessionView | null> => {
    if (!questId) {
      return null;
    }
    const [next, publicConfig] = await Promise.all([
      service.enterQuest(adventurerId, questId),
      service.getPublicQuestConfig(questId),
    ]);
    setSession(next);
    setConfig(publicConfig);
    if (next.phase !== 'presenting') {
      setDisplayedGp(next.gpBalance);
    }
    return next;
  }, [adventurerId, questId, service]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const playPlan = useCallback(
    async (play: CommittedPlay): Promise<void> => {
      if (inFlightCommitRef.current === play.commitId) {
        return;
      }
      inFlightCommitRef.current = play.commitId;
      cycleAbortRef.current?.abort();
      const controller = new AbortController();
      presentAbortRef.current = controller;
      setBlocking(true);
      setSpinResult(EMPTY_SPIN_RESULT);
      setDisplayedGp(play.balanceBefore);
      const run = (async (): Promise<void> => {
        try {
          await runCommittedPresentation({
            play,
            getApi: () => apiRef.current,
            signal: controller.signal,
            presentCommand: async (command, api) => {
              await presentCommand(
                command,
                api,
                patchResult,
                play.outcome.window,
                play.outcome.modifiers,
                config?.cards ?? [],
                controller.signal,
              );
            },
            acknowledge: async (commitId) => {
              const next = await service.acknowledge({
                adventurerId,
                questId: play.questId,
                commitId,
              });
              setSession(next);
              setDisplayedGp(next.gpBalance);
            },
          });
          setDisplayedGp(play.balanceAfter);
          if (play.outcome.spinAward > 0) {
            patchResult({ total: spinTotalText(play.outcome.spinAward) });
          }
          const wins = play.outcome.paylineResults;
          if (wins.some((result) => result.award > 0) && play.outcome.spinAward > 0) {
            const cycle = new AbortController();
            cycleAbortRef.current = cycle;
            const api = apiRef.current;
            if (api && !controller.signal.aborted) {
              void presentWinningLines({
                api,
                results: wins,
                cards: config?.cards ?? [],
                setResult: patchResult,
                durationMs: PRESENT_MS.line,
                signal: cycle.signal,
                loop: true,
              });
            }
          }
        } catch {
          setSpinResult({
            ...EMPTY_SPIN_RESULT,
            note: 'The telling stumbled. The purse already settled at commit.',
          });
          try {
            const next = await service.acknowledge({
              adventurerId,
              questId: play.questId,
              commitId: play.commitId,
            });
            setSession(next);
            setDisplayedGp(next.gpBalance);
          } catch {
            // Refresh still recovers a pending commit.
          }
        } finally {
          if (inFlightCommitRef.current === play.commitId) {
            inFlightCommitRef.current = null;
          }
          setBlocking(false);
        }
      })();
      playDoneRef.current = run;
      await run;
    },
    [adventurerId, config, patchResult, service],
  );

  useEffect(() => {
    if (session?.phase === 'presenting' && session.pendingCommit && inFlightCommitRef.current !== session.pendingCommit.commitId) {
      void playPlan(session.pendingCommit);
    }
  }, [playPlan, session]);

  useEffect(() => {
    const api = apiRef.current;
    if (!api || !config || !session || !apiReady) {
      return;
    }
    if (session.phase === 'presenting') {
      return;
    }
    api.land(entryWindow(config, session), session.lastOutcome?.modifiers ?? []);
  }, [apiReady, config, session]);

  const commitSpin = useCallback(
    async (intent: 'baseSpin' | 'freeSpin'): Promise<void> => {
      if (!session || !questId || commitLockRef.current) {
        return;
      }
      commitLockRef.current = true;
      autoTokenRef.current += 1;
      try {
        if (audio.sounds) {
          await audio.resume();
        }
        const committed = await service.commitSpin({
          requestId: newId('req'),
          adventurerId,
          questId,
          intent,
          wager: session.wager,
        });
        setSession({
          ...session,
          phase: 'presenting',
          pendingCommit: committed,
          gpBalance: committed.balanceAfter,
          encounter: committed.encounter,
        });
      } finally {
        commitLockRef.current = false;
      }
    },
    [adventurerId, questId, service, session],
  );

  useEffect(() => {
    if (!session || !shouldAutoCommitFreeSpin(session, blocking)) {
      return;
    }
    const token = autoTokenRef.current;
    const delay = immediateAutoRef.current ? 0 : PRESENT_MS.autoNextFreeSpin;
    immediateAutoRef.current = false;
    const timer = window.setTimeout(() => {
      if (autoTokenRef.current !== token) {
        return;
      }
      void commitSpin('freeSpin');
    }, delay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [blocking, commitSpin, session]);

  async function onSpin(): Promise<void> {
    abortPresentation();
    await playDoneRef.current;
    const latest = await reload();
    if (!latest) {
      return;
    }
    if (latest.phase === 'presenting') {
      try {
        const next = await service.acknowledge({
          adventurerId,
          questId: latest.questId,
          commitId: latest.pendingCommit?.commitId ?? '',
        });
        setSession(next);
        if (next.phase === 'encounterReady' && (next.encounter?.remaining ?? 0) > 0) {
          immediateAutoRef.current = true;
          await commitSpin('freeSpin');
          return;
        }
        if (next.phase === 'ready') {
          await commitSpin('baseSpin');
        }
      } catch {
        await reload();
      }
      return;
    }
    if (latest.phase === 'encounterReady' && (latest.encounter?.remaining ?? 0) > 0) {
      immediateAutoRef.current = true;
      await commitSpin('freeSpin');
      return;
    }
    if (latest.phase === 'ready') {
      await commitSpin('baseSpin');
    }
  }

  async function choose(choiceId: string): Promise<void> {
    if (!questId) {
      return;
    }
    const next = await service.chooseEncounterOption({ adventurerId, questId, choiceId });
    setSession(next);
    const target = next.encounter?.moduleState['questTarget'];
    setSpinResult({
      ...EMPTY_SPIN_RESULT,
      note: typeof target === 'number' ? `Find ${target} Survivors. Press Begin Encounter.` : 'Press Begin Encounter.',
    });
  }

  async function beginEncounter(): Promise<void> {
    if (!questId) {
      return;
    }
    const next = await service.beginEncounterPlay(adventurerId, questId);
    setSession(next);
    immediateAutoRef.current = true;
    setSpinResult({ ...EMPTY_SPIN_RESULT, note: 'Begin Encounter.' });
  }

  async function leave(): Promise<void> {
    if (!questId) {
      return;
    }
    abortPresentation();
    await service.leaveQuest(adventurerId, questId);
    void navigate(withDevSearch('/board', location.search));
  }

  if (!session || !config || !questId) {
    return (
      <div className="shell">
        <p>Preparing the Quest…</p>
      </div>
    );
  }

  const canLeave = session.phase !== 'presenting' && !blocking;
  const canWager = session.phase === 'ready' && !blocking;
  const canLender = canLeave;
  const canBeginEncounter = session.phase === 'awaitingEncounterStart' && !blocking;
  const canPressSpin =
    session.phase === 'ready' ||
    session.phase === 'presenting' ||
    (session.phase === 'encounterReady' && (session.encounter?.remaining ?? 0) > 0);
  const allowedModifierIds = config.modifiers?.map((modifier) => modifier.id) ?? [];
  const selectedQuest =
    typeof session.encounter?.moduleState['questTarget'] === 'number'
      ? `Find ${String(session.encounter.moduleState['questTarget'])} Survivors`
      : null;
  const survivorFound =
    typeof session.encounter?.moduleState['questFound'] === 'number'
      ? session.encounter.moduleState['questFound']
      : null;
  const survivorTarget =
    typeof session.encounter?.moduleState['questTarget'] === 'number'
      ? session.encounter.moduleState['questTarget']
      : null;
  const survivorCompleted = Boolean(
    session.encounter &&
      typeof survivorFound === 'number' &&
      typeof survivorTarget === 'number' &&
      survivorFound >= survivorTarget &&
      survivorTarget > 0,
  );
  const resultFilled = Boolean(spinResult.line || spinResult.total || spinResult.note);

  return (
    <div className="shell quest-layout">
      <div className="plaque hud">
        <div>
          <h1>{config.metadata.name}</h1>
          <p className="muted">{config.metadata.shortFlavour}</p>
        </div>
        <div className="hud-status">
          <div className="gp">{formatGp(displayedGp)}</div>
          {session.encounter ? (
            <div className="encounter-status">
              <p>Encounter Win: {formatGp(session.encounter.encounterWin)}</p>
              <p>Free Spins Remaining: {session.encounter.remaining}</p>
              {typeof survivorFound === 'number' && typeof survivorTarget === 'number' ? (
                <p>
                  Survivors: {survivorFound}/{survivorTarget}
                  {survivorCompleted ? ' — Quest Complete' : ''}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <ReelHost cards={config.cards} allowedModifierIds={allowedModifierIds} onReady={onHostReady} />

      <div className={resultFilled ? 'spin-result filled' : 'spin-result'}>
        <h2>Current Spin Result</h2>
        {spinResult.note ? <p className="spin-note">{spinResult.note}</p> : null}
        {spinResult.line ? <p className="spin-line">{spinResult.line}</p> : null}
        {spinResult.total ? <p className="spin-total">{spinResult.total}</p> : null}
        {!resultFilled ? <p className="muted">Awaiting a Spin.</p> : null}
      </div>

      {session.phase === 'awaitingEncounterChoice' && session.encounter?.pendingChoice ? (
        <div className="parchment">
          <h2>{config.encounterIntro?.title ?? session.encounter.pendingChoice.title}</h2>
          <p>{config.encounterIntro?.body ?? session.encounter.pendingChoice.prompt}</p>
          <p>{session.encounter.pendingChoice.prompt}</p>
          <div className="row">
            {session.encounter.pendingChoice.options.map((option) => (
              <button key={option.id} className="btn primary" type="button" onClick={() => void choose(option.id)}>
                {option.label} — {formatGp(option.bountyGp)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {session.phase === 'awaitingEncounterStart' ? (
        <div className="parchment">
          <h2>{config.encounterIntro?.title ?? 'Encounter'}</h2>
          <p>{config.encounterIntro?.body ?? 'Press Begin Encounter to start Free Spins.'}</p>
          {selectedQuest ? <p>Selected Quest: {selectedQuest}</p> : null}
          <button className="btn primary" type="button" disabled={!canBeginEncounter} onClick={() => void beginEncounter()}>
            Begin Encounter
          </button>
        </div>
      ) : null}

      <div className="row">
        <label>
          Lines
          <select
            disabled={!canWager}
            value={session.wager.paylineBlock}
            onChange={(event) => {
              const paylineBlock = Number(event.target.value);
              void service
                .setWager(adventurerId, questId, { ...session.wager, paylineBlock })
                .then((wager) => {
                  setSession({ ...session, wager });
                });
            }}
          >
            {config.paylineBlocks.map((block) => (
              <option key={block} value={block}>
                {block}
              </option>
            ))}
          </select>
        </label>
        <label>
          GP / line
          <select
            disabled={!canWager}
            value={session.wager.gpPerLine}
            onChange={(event) => {
              const gpPerLine = gp(Number(event.target.value));
              void service
                .setWager(adventurerId, questId, { ...session.wager, gpPerLine })
                .then((wager) => {
                  setSession({ ...session, wager });
                });
            }}
          >
            {config.wager.gpPerLineOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        {canPressSpin ? (
          <button className="btn primary" type="button" onClick={() => void onSpin()}>
            Spin
          </button>
        ) : null}
        <button className="btn" type="button" onClick={() => { setRules(true); }}>
          Rules
        </button>
        <button className="btn" type="button" onClick={() => { setSettings(true); }}>
          Settings
        </button>
        <button className="btn" type="button" disabled={!canLender} onClick={() => { setLender(true); }}>
          Moneylender
        </button>
        <button className="btn" type="button" disabled={!canLeave} onClick={() => void leave()}>
          Questboard
        </button>
      </div>

      {developerMode ? (
        <DevPanel
          service={service}
          adventurerId={adventurerId}
          questId={questId}
          sessionPhase={session.phase}
          onChanged={() => {
            void reload();
          }}
        />
      ) : null}

      {rules ? <RulesOverlay config={config} onClose={() => { setRules(false); }} /> : null}
      {settings ? <SettingsOverlay service={service} onClose={() => { setSettings(false); }} /> : null}
      {lender ? (
        <MoneylenderOverlay
          service={service}
          adventurerId={adventurerId}
          requestIdFactory={() => newId('req')}
          onClose={() => {
            setLender(false);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}
