const TEST = import.meta.env.MODE === 'test';

export const PRESENT_MS = {
  reelTick: TEST ? 0 : 45,
  reelStop: TEST ? 5 : 280,
  line: TEST ? 15 : 1400,
  extra: TEST ? 10 : 800,
  spinTotal: TEST ? 10 : 900,
  trigger: TEST ? 10 : 900,
  caperLine: TEST ? 15 : 2200,
  caperStepPause: TEST ? 10 : 700,
  caperIntro: TEST ? 15 : 1600,
  caperTotal: TEST ? 15 : 1600,
  questComplete: TEST ? 10 : 900,
  encounterTotal: TEST ? 10 : 1200,
  autoNextFreeSpin: TEST ? 25 : 2000,
  flash: TEST ? 8 : 280,
} as const;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  const duration = signal?.aborted ? 0 : ms;
  if (duration <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, duration);
    const onAbort = (): void => {
      window.clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
