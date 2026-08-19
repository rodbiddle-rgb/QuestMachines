import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { GameService } from '../../game-service/contract.ts';
import { newId } from '../../shared/ids.ts';
import type {
  CommittedPlay,
  PresentationCommand,
  PublicQuestConfig,
  QuestSessionView,
} from '../../shared/types.ts';
import { gp } from '../../shared/gp.ts';
import { audio } from '../audio.ts';
import { ReelHost, type ReelApi } from '../quest-host/ReelHost.tsx';
import { DevPanel } from '../developer/DevPanel.tsx';
import { MoneylenderOverlay } from './MoneylenderOverlay.tsx';
import { RulesOverlay } from './RulesOverlay.tsx';
import { SettingsOverlay } from './SettingsOverlay.tsx';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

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
  const playingRef = useRef(false);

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
      if (playingRef.current) {
        return;
      }
      playingRef.current = true;
      setBusy(true);
      setDisplayedGp(play.balanceBefore);
      const api = apiRef.current;
      try {
        for (const command of play.presentationPlan) {
          await present(command, api, setBanner, play.outcome.window, play.outcome.modifiers);
        }
        setDisplayedGp(play.balanceAfter);
        const next = await service.acknowledge({
          adventurerId,
          questId: play.questId,
          commitId: play.commitId,
        });
        setSession(next);
        setDisplayedGp(next.gpBalance);
        if (next.phase === 'ready' || next.phase === 'encounterReady') {
          setBanner('');
        }
      } finally {
        playingRef.current = false;
        setBusy(false);
      }
    },
    [adventurerId, service],
  );

  useEffect(() => {
    if (session?.phase === 'presenting' && session.pendingCommit && !playingRef.current) {
      void playPlan(session.pendingCommit);
    }
  }, [playPlan, session]);

  async function spin(): Promise<void> {
    if (!session || !questId) {
      return;
    }
    await audio.resume();
    audio.beep('spin');
    const intent = session.phase === 'encounterReady' ? 'freeSpin' : 'baseSpin';
    const committed = await service.commitSpin({
      requestId: newId('req'),
      adventurerId,
      questId,
      intent,
      wager: session.wager,
    });
    setSession({ ...session, phase: 'presenting', pendingCommit: committed, gpBalance: committed.balanceAfter });
    await playPlan(committed);
  }

  async function choose(choiceId: string): Promise<void> {
    if (!questId) {
      return;
    }
    const next = await service.chooseEncounterOption({ adventurerId, questId, choiceId });
    setSession(next);
    setBanner('Quest accepted. Free Spins await.');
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

      <div className="banner">{banner}</div>
      <ReelHost
        cards={config.cards}
        onReady={(api) => {
          apiRef.current = api;
        }}
      />

      {session.phase === 'awaitingEncounterChoice' && session.encounter?.pendingChoice ? (
        <div className="parchment">
          <h2>{session.encounter.pendingChoice.title}</h2>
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
          Spin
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

async function present(
  command: PresentationCommand,
  api: ReelApi | null,
  setBanner: (value: string) => void,
  originalWindow: CommittedPlay['outcome']['window'],
  modifiers: CommittedPlay['outcome']['modifiers'],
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
        api?.land(rolling, []);
        await sleep(45);
      }
      api?.land(command.window, command.modifiers);
      audio.beep('stop');
      await sleep(280);
      break;
    case 'highlightPayline':
      audio.beep('win');
      api?.highlight(command.result.cells, 0xf5d76e);
      setBanner(`Line ${command.result.paylineId} ${command.result.direction} +${command.result.award} GP`);
      await sleep(700);
      api?.clearHighlight();
      break;
    case 'showExtraAward':
      setBanner(`${command.award.note}: +${command.award.amount} GP`);
      await sleep(600);
      break;
    case 'showSpinTotal':
      setBanner(command.amount > 0 ? `Total Spin Win ${command.amount} GP` : '');
      await sleep(500);
      break;
    case 'showEncounterTrigger':
      audio.beep('trigger');
      setBanner(`Encounter! ${command.freeSpins} Free Spins`);
      await sleep(900);
      break;
    case 'caperStep':
      audio.beep('caper');
      if (!command.step.skipped) {
        api?.land(command.step.window, modifiers);
        api?.highlight([{ reel: command.step.reelIndex, row: command.step.row }], 0xfacc15);
        setBanner(`Caper ${command.step.reelIndex + 1}:${command.step.row + 1} +${command.step.stepAward} GP`);
        await sleep(550);
        api?.land(originalWindow, modifiers);
        api?.clearHighlight();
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
