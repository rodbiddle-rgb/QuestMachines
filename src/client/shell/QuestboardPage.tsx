import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { GameService } from '../../game-service/contract.ts';
import type { QuestSummary, TreasuryView } from '../../shared/types.ts';
import { newId } from '../../shared/ids.ts';
import { withDevSearch } from '../dev-mode.ts';
import { SettingsOverlay } from './SettingsOverlay.tsx';
import { MoneylenderOverlay } from './MoneylenderOverlay.tsx';

export function QuestboardPage({ service }: { service: GameService }): ReactNode {
  const navigate = useNavigate();
  const location = useLocation();
  const adventurerId = sessionStorage.getItem('adventurerId') ?? '';
  const [quests, setQuests] = useState<QuestSummary[]>([]);
  const [treasury, setTreasury] = useState<TreasuryView | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lenderOpen, setLenderOpen] = useState(false);

  const reload = useCallback(async (): Promise<void> => {
    const [list, gp] = await Promise.all([
      service.listQuestSummaries(adventurerId),
      service.getTreasury(adventurerId),
    ]);
    setQuests(list);
    setTreasury(gp);
  }, [adventurerId, service]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="shell">
      <div className="plaque hud">
        <div>
          <h1>Questboard</h1>
          <p className="muted">Notices nailed to timber. Choose a Quest.</p>
        </div>
        <div>
          <div className="gp">{treasury?.gpBalance ?? '—'} GP</div>
          <div className="row">
            <button className="btn" type="button" onClick={() => { setLenderOpen(true); }}>
              Moneylender
            </button>
            <button className="btn" type="button" onClick={() => { setSettingsOpen(true); }}>
              Settings
            </button>
            <button
              className="btn"
              type="button"
              onClick={() => {
                sessionStorage.removeItem('adventurerId');
                void navigate(withDevSearch('/', location.search));
              }}
            >
              Leave hall
            </button>
          </div>
        </div>
      </div>
      <div className="row" style={{ marginTop: '1rem' }}>
        {quests.map((quest) => (
          <Link key={quest.id} to={withDevSearch(`/quest/${quest.id}`, location.search)} className="notice" style={{ textDecoration: 'none' }}>
            <h3>{quest.name}</h3>
            <p>{quest.shortFlavour}</p>
            <div>
              {quest.mechanicTags.map((tag) => (
                <span key={tag} className="tag">
                  {tag}
                </span>
              ))}
            </div>
            {quest.hasSuspendedEncounter ? <p>Suspended Encounter — returning resumes it.</p> : null}
            <p>Enter Quest</p>
          </Link>
        ))}
      </div>
      {settingsOpen ? (
        <SettingsOverlay service={service} onClose={() => { setSettingsOpen(false); }} />
      ) : null}
      {lenderOpen ? (
        <MoneylenderOverlay
          service={service}
          adventurerId={adventurerId}
          requestIdFactory={() => newId('req')}
          onClose={() => {
            setLenderOpen(false);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}
