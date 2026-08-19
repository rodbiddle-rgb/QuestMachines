import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { GameService } from '../../game-service/contract.ts';
import { newId } from '../../shared/ids.ts';
import type { CommittedPlay, PublicQuestConfig, QuestSessionView } from '../../shared/types.ts';
import { gp } from '../../shared/gp.ts';
import { audio } from '../audio.ts';
import { ReelHost, type ReelApi } from '../quest-host/ReelHost.tsx';
import { runCommittedPresentation } from '../quest-host/playback.ts';
import { presentCommand } from '../quest-host/present.ts';
import { DevPanel } from '../developer/DevPanel.tsx';
import { MoneylenderOverlay } from './MoneylenderOverlay.tsx';
import { RulesOverlay } from './RulesOverlay.tsx';
import { SettingsOverlay } from './SettingsOverlay.tsx';

export function QuestPage({ service }: { service: GameService }): ReactNode {
  const { questId } = useParams();
  const navigate = useNavigate();
  const adventurerId = sessionStorage.getItem('adventurerId') ?? '';
  const [session, setSession] = useState<QuestSessionView | null>(null);
  const [config, setConfig] = useState<PublicQuestConfig | null>(null);
  const [banner, setBanner] = useState('');
  const [displayedGp, setDisplayedGp] = useState(0);
  const [busy, setBusy] = useState(false);
  const [rules, setRules] = useState(false);
  const [settings, setSettings] = useState(false);
  const [lender, setLender] = useState(false);
  const [dev, setDev] = useState(false);
  const apiRef = useRef<ReelApi | null>(null);
  const inFlightCommitRef = useRef<string | null>(null);

  const onHostReady = useCallback((api: ReelApi) => {
    apiRef.current = api;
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
    void service.getDeviceSettings().then((settingsRow) => {
      setDev(settingsRow.developerMode);
    });
    void reload();
  }, [reload, service]);

  const playPlan = useCallback(
    async (play: CommittedPlay): Promise<void> => {
      if (inFlightCommitRef.current === play.commitId) {
        return;
      }
      inFlightCommitRef.current = play.commitId;
      setBusy(true);
      setBanner('');
      setDisplayedGp(play.balanceBefore);
      try {
        await runCommittedPresentation({
          play,
          getApi: () => apiRef.current,
          presentCommand: async (command, api) => {
            await presentCommand(
              command,
              api,
              setBanner,
              play.outcome.window,
              play.outcome.modifiers,
              config?.cards ?? [],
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
      } catch {
        setBanner('The telling stumbled. The purse already settled at commit.');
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
        setBusy(false);
      }
    },
    [adventurerId, config?.cards, service],
  );

  useEffect(() => {
    if (session?.phase === 'presenting' && session.pendingCommit && inFlightCommitRef.current !== session.pendingCommit.commitId) {
      void playPlan(session.pendingCommit);
    }
  }, [playPlan, session]);

  async function spin(): Promise<void> {
    if (!session || !questId) {
      return;
    }
    if (audio.sounds) {
      await audio.resume();
      audio.beep('spin');
    }
    const intent = session.phase === 'encounterReady' ? 'freeSpin' : 'baseSpin';
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId,
      questId,
      intent,
      wager: session.wager,
    });
    setSession({ ...session, phase: 'presenting', pendingCommit: committed, gpBalance: committed.balanceAfter });
  }

  async function choose(choiceId: string): Promise<void> {
    if (!questId) {
      return;
    }
    const next = await service.chooseEncounterOption({ adventurerId, questId, choiceId });
    setSession(next);
    const target = next.encounter?.moduleState['questTarget'];
    const label = typeof target === 'number' ? `Find ${target} Survivors` : 'Quest chosen';
    setBanner(`${label}. Press Begin Encounter.`);
  }

  async function beginEncounter(): Promise<void> {
    if (!questId) {
      return;
    }
    const next = await service.beginEncounterPlay(adventurerId, questId);
    setSession(next);
    setBanner('Begin Encounter. Free Spin 1 awaits.');
  }

  async function leave(): Promise<void> {
    if (!questId) {
      return;
    }
    await service.leaveQuest(adventurerId, questId);
    void navigate('/board');
  }

  if (!session || !config || !questId) {
    return (
      <div className="shell">
        <p>Preparing the Quest…</p>
      </div>
    );
  }

  const locked = session.phase === 'presenting' || busy;
  const canSpin = (session.phase === 'ready' || session.phase === 'encounterReady') && !locked;
  const canLeave = session.phase !== 'presenting' && !locked;
  const canWager = session.phase === 'ready' && !locked;
  const canLender = canLeave;
  const canBeginEncounter = session.phase === 'awaitingEncounterStart' && !locked;
  const allowedModifierIds = config.modifiers?.map((modifier) => modifier.id) ?? [];
  const selectedQuest =
    typeof session.encounter?.moduleState['questTarget'] === 'number'
      ? `Find ${String(session.encounter.moduleState['questTarget'])} Survivors`
      : null;

  return (
    <div className="shell quest-layout">
      <div className="plaque hud">
        <div>
          <h1>{config.metadata.name}</h1>
          <p className="muted">{config.metadata.shortFlavour}</p>
        </div>
        <div>
          <div className="gp">{displayedGp} GP</div>
          {session.encounter ? (
            <p>
              Encounter Win {session.encounter.encounterWin} GP · Remaining {session.encounter.remaining}
              {typeof session.encounter.moduleState['questFound'] === 'number' ? (
                <>
                  {' '}
                  · Survivors {session.encounter.moduleState['questFound']}/
                  {typeof session.encounter.moduleState['questTarget'] === 'number'
                    ? session.encounter.moduleState['questTarget']
                    : '?'}
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>

      <div className={banner ? 'banner filled' : 'banner'}>{banner}</div>
      <ReelHost cards={config.cards} allowedModifierIds={allowedModifierIds} onReady={onHostReady} />

      {session.phase === 'awaitingEncounterChoice' && session.encounter?.pendingChoice ? (
        <div className="parchment">
          <h2>{config.encounterIntro?.title ?? session.encounter.pendingChoice.title}</h2>
          <p>{config.encounterIntro?.body ?? session.encounter.pendingChoice.prompt}</p>
          <p>{session.encounter.pendingChoice.prompt}</p>
          <div className="row">
            {session.encounter.pendingChoice.options.map((option) => (
              <button key={option.id} className="btn primary" type="button" onClick={() => void choose(option.id)}>
                {option.label} — {option.bountyGp} GP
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
        <button className="btn primary" type="button" disabled={!canSpin} onClick={() => void spin()}>
          {session.phase === 'encounterReady' ? 'Free Spin' : 'Spin'}
        </button>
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

      {dev ? (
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
