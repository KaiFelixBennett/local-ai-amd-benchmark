/** Handle, den die GameScene nutzt, um das DOM-HUD zu aktualisieren. */
export interface HudHandle {
  setScore(v: number): void;
  setTimeLeft(ms: number, counting: boolean): void;
  setElapsed(ms: number): void;
  setPhaseKey(key: string): void;
  setCombo(count: number, mult: number, windowFrac: number): void;
  comboPulse(big: boolean): void;
  setAmmo(mag: number, magSize: number, reserve: number, state: 'ready' | 'empty' | 'reloading', reloadFrac: number): void;
  setMissesLeft(n: number): void;
  setChallenge(text: string | null): void;
  banner(title: string, hint?: string, ms?: number): void;
  coach(text: string | null): void;
  countdown(text: string | null): void;
  debug(text: string | null): void;
  hitFlash(color?: string): void;
}
