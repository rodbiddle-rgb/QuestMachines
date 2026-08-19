import { describe, expect, it } from 'vitest';
import { AudioMixer } from '../src/client/audio.ts';
import { LocalGameService } from '../src/game-service/local/service.ts';
import { MemoryPersistence } from '../src/game-service/persistence.ts';
import { DEFAULT_DEVICE_SETTINGS } from '../src/shared/types.ts';

describe('new-device audio defaults', () => {
  it('keeps Music and Event Sounds off until the player enables them', async () => {
    expect(DEFAULT_DEVICE_SETTINGS.music).toBe(false);
    expect(DEFAULT_DEVICE_SETTINGS.sounds).toBe(false);

    const mixer = new AudioMixer();
    expect(mixer.music).toBe(false);
    expect(mixer.sounds).toBe(false);
    mixer.beep('spin');
    mixer.startMusic();

    const service = new LocalGameService({ persistence: new MemoryPersistence() });
    const settings = await service.getDeviceSettings();
    expect(settings.music).toBe(false);
    expect(settings.sounds).toBe(false);

    await service.setDeviceSettings({ ...settings, music: true, sounds: true });
    const stored = await service.getDeviceSettings();
    expect(stored.music).toBe(true);
    expect(stored.sounds).toBe(true);
  });
});
