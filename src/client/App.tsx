import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import type { GameService } from '../game-service/contract.ts';
import { createBrowserService } from './create-service.ts';
import { GatePage } from './shell/GatePage.tsx';
import { QuestboardPage } from './shell/QuestboardPage.tsx';
import { QuestPage } from './shell/QuestPage.tsx';
import { audio } from './audio.ts';
import { withDevSearch } from './dev-mode.ts';

export function App(): ReactNode {
  const [service, setService] = useState<GameService | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void createBrowserService()
      .then(async (created) => {
        const settings = await created.getDeviceSettings();
        audio.configure(settings.music, settings.sounds);
        setService(created);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to start');
      });
  }, []);

  if (error) {
    return (
      <div className="shell">
        <p>{error}</p>
      </div>
    );
  }
  if (!service) {
    return (
      <div className="shell">
        <p>Lighting the hearth…</p>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<GatePage service={service} />} />
      <Route
        path="/board"
        element={
          <RequireAdventurer>
            <QuestboardPage service={service} />
          </RequireAdventurer>
        }
      />
      <Route
        path="/quest/:questId"
        element={
          <RequireAdventurer>
            <QuestPage service={service} />
          </RequireAdventurer>
        }
      />
    </Routes>
  );
}

function RequireAdventurer({ children }: { children: ReactNode }): ReactNode {
  const location = useLocation();
  const id = sessionStorage.getItem('adventurerId');
  if (!id) {
    return <Navigate to={withDevSearch('/', location.search)} replace state={{ from: location.pathname }} />;
  }
  return children;
}
