export class AudioMixer {
  private ctx: AudioContext | null = null;
  music = false;
  sounds = false;
  private drone: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  configure(music: boolean, sounds: boolean): void {
    this.music = music;
    this.sounds = sounds;
    if (!music) {
      this.stopMusic();
    }
  }

  private context(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.context();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  startMusic(): void {
    if (!this.music) {
      return;
    }
    this.stopMusic();
    const ctx = this.context();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 98;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.drone = osc;
    this.droneGain = gain;
  }

  stopMusic(): void {
    try {
      this.drone?.stop();
    } catch {
      // Already stopped.
    }
    this.drone?.disconnect();
    this.droneGain?.disconnect();
    this.drone = null;
    this.droneGain = null;
  }

  beep(kind: 'spin' | 'stop' | 'win' | 'trigger' | 'caper' | 'complete'): void {
    if (!this.sounds) {
      return;
    }
    try {
      const ctx = this.context();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const map: Record<typeof kind, number> = {
        spin: 180,
        stop: 240,
        win: 420,
        trigger: 520,
        caper: 360,
        complete: 660,
      };
      osc.frequency.value = map[kind];
      osc.type = kind === 'trigger' || kind === 'complete' ? 'square' : 'sine';
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {
      // Placeholder beeps must never abort presentation.
    }
  }
}

export const audio = new AudioMixer();
