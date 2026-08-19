import { describe, expect, it } from 'vitest';
import { developerModeFromSearch, withDevSearch } from '../src/client/dev-mode.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';

describe('Developer Mode is URL-only', () => {
  it('is absent without ?dev=1 and present with ?dev=1', () => {
    expect(developerModeFromSearch('')).toBe(false);
    expect(developerModeFromSearch('?foo=1')).toBe(false);
    expect(developerModeFromSearch('?dev=1')).toBe(true);
    expect(developerModeFromSearch('?dev=1&x=2')).toBe(true);
  });

  it('keeps ?dev=1 on in-app paths and leaves ordinary paths unchanged', () => {
    expect(withDevSearch('/board', '')).toBe('/board');
    expect(withDevSearch('/board', '?dev=1')).toBe('/board?dev=1');
    expect(withDevSearch('/quest/orc-attack', '?dev=1')).toBe('/quest/orc-attack?dev=1');
  });

  it('does not persist from device preferences', async () => {
    const persistence = new MemoryPersistence();
    await persistence.putDeviceSettings({ music: false, sounds: false, developerMode: true });
    const service = new LocalGameService({ persistence });
    const settings = await service.getDeviceSettings();
    expect(settings.developerMode).toBe(false);
    await service.setDeviceSettings({ music: true, sounds: true, developerMode: true });
    expect((await persistence.getDeviceSettings()).developerMode).toBe(false);
    expect((await service.getDeviceSettings()).developerMode).toBe(false);
  });
});
