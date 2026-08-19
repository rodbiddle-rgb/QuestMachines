import { useEffect, useState, type ReactNode } from 'react';
import type { GameService } from '../../game-service/contract.ts';
import { audio } from '../audio.ts';

export function SettingsOverlay({
  service,
  onClose,
}: {
  service: GameService;
  onClose: () => void;
}): ReactNode {
  const [music, setMusic] = useState(false);
  const [sounds, setSounds] = useState(false);

  useEffect(() => {
    void service.getDeviceSettings().then((settings) => {
      setMusic(settings.music);
      setSounds(settings.sounds);
    });
  }, [service]);

  async function save(nextMusic: boolean, nextSounds: boolean): Promise<void> {
    const current = await service.getDeviceSettings();
    await service.setDeviceSettings({ ...current, music: nextMusic, sounds: nextSounds });
    audio.configure(nextMusic, nextSounds);
    if (nextMusic || nextSounds) {
      await audio.resume();
    }
    if (nextMusic) {
      audio.startMusic();
    } else {
      audio.stopMusic();
    }
  }

  return (
    <div className="overlay" role="dialog">
      <div className="parchment panel">
        <h2>Settings</h2>
        <p>These persist on this device, not on the Adventurer.</p>
        <label className="row">
          <input
            type="checkbox"
            checked={music}
            onChange={(event) => {
              const next = event.target.checked;
              setMusic(next);
              void save(next, sounds);
            }}
          />
          Music
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={sounds}
            onChange={(event) => {
              const next = event.target.checked;
              setSounds(next);
              void save(music, next);
            }}
          />
          Sounds
        </label>
        <button className="btn" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
