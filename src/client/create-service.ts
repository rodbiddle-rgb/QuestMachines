import { LocalGameService } from '../game-service/local/service.ts';
import { IdbPersistence } from '../game-service/idb.ts';
import { MemoryPersistence } from '../game-service/persistence.ts';
import type { GameService } from '../game-service/contract.ts';
import { developerModeFromSearch } from './dev-mode.ts';

export async function createBrowserService(): Promise<GameService> {
  const developerMode = developerModeFromSearch(window.location.search);
  const persistence = typeof indexedDB !== 'undefined' ? new IdbPersistence() : new MemoryPersistence();
  const settings = await persistence.getDeviceSettings();
  if (settings.developerMode) {
    await persistence.putDeviceSettings({ music: settings.music, sounds: settings.sounds, developerMode: false });
  }
  return new LocalGameService({ persistence, developerMode });
}
