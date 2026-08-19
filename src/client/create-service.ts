import { LocalGameService } from '../game-service/local/service.ts';
import { IdbPersistence } from '../game-service/idb.ts';
import { MemoryPersistence } from '../game-service/persistence.ts';
import type { GameService } from '../game-service/contract.ts';

export async function createBrowserService(): Promise<GameService> {
  const params = new URLSearchParams(window.location.search);
  const devQuery = params.get('dev') === '1';
  const persistence = typeof indexedDB !== 'undefined' ? new IdbPersistence() : new MemoryPersistence();
  const settings = await persistence.getDeviceSettings();
  const developerMode = devQuery || settings.developerMode;
  if (devQuery && !settings.developerMode) {
    await persistence.putDeviceSettings({ ...settings, developerMode: true });
  }
  return new LocalGameService({ persistence, developerMode });
}
