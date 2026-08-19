import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { GameService } from '../../game-service/contract.ts';
import type { AdventurerSummary } from '../../shared/types.ts';
import { audio } from '../audio.ts';
import { withDevSearch } from '../dev-mode.ts';

export function GatePage({ service }: { service: GameService }): ReactNode {
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [adventurers, setAdventurers] = useState<AdventurerSummary[]>([]);

  useEffect(() => {
    void service.listAdventurers().then(setAdventurers);
  }, [service]);

  async function enter(id: string): Promise<void> {
    sessionStorage.setItem('adventurerId', id);
    const settings = await service.getDeviceSettings();
    audio.configure(settings.music, settings.sounds);
    if (settings.music || settings.sounds) {
      await audio.resume();
    }
    if (settings.music) {
      audio.startMusic();
    }
    void navigate(withDevSearch('/board', location.search));
  }

  async function onSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await service.createAdventurer(name);
    await enter(created.id);
  }

  return (
    <div className="shell">
      <div className="plaque">
        <h1>The Guild Register</h1>
        <p className="muted">Write a name in the book. This is a local mark, not an identity.</p>
        <form className="row" onSubmit={(event) => void onSubmit(event)}>
          <input
            className="parchment"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            placeholder="Adventurer name"
            aria-label="Adventurer name"
          />
          <button className="btn primary" type="submit">
            Enter
          </button>
        </form>
        {adventurers.length > 0 ? (
          <>
            <h2>Known at this hearth</h2>
            <div className="row">
              {adventurers.map((row) => (
                <button key={row.id} className="btn" type="button" onClick={() => void enter(row.id)}>
                  {row.name}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
      <p className="disclaimer">QuestMachines is a prototype. It is not gambling-certified.</p>
    </div>
  );
}
