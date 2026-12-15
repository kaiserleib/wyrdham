import type { HapticKind, Haptics } from '../platform';

const DURATION_MS: Record<HapticKind, number> = { light: 10, medium: 20, heavy: 35 };

type Vibrate = (pattern: number) => boolean;

function defaultVibrate(): Vibrate | null {
  const nav = (globalThis as { navigator?: { vibrate?: Vibrate } }).navigator;
  // iOS Safari has no navigator.vibrate, so haptics are a no-op on iOS web.
  return nav && typeof nav.vibrate === 'function' ? nav.vibrate.bind(nav) : null;
}

/**
 * True once the player has touched the page. Chromium refuses `vibrate` before that and
 * logs an error each time, without throwing (a `?t=` jump lands blows before any tap).
 */
function defaultTouched(): () => boolean {
  const g = globalThis as {
    navigator?: { userActivation?: { hasBeenActive: boolean } };
    addEventListener?: (type: string, fn: () => void, opts: object) => void;
  };
  const activation = g.navigator?.userActivation;
  if (activation) return () => activation.hasBeenActive;
  if (typeof g.addEventListener !== 'function') return () => true;
  let touched = false;
  const mark = (): void => {
    touched = true;
  };
  const opts = { once: true, capture: true, passive: true };
  g.addEventListener('pointerdown', mark, opts);
  g.addEventListener('keydown', mark, opts);
  return () => touched;
}

export class WebHaptics implements Haptics {
  private readonly vibrate: Vibrate | null;
  private readonly touched: () => boolean;

  constructor(
    vibrate: Vibrate | null = defaultVibrate(),
    touched: () => boolean = defaultTouched(),
  ) {
    this.vibrate = vibrate;
    this.touched = touched;
  }

  impact(kind: HapticKind): void {
    if (!this.vibrate || !this.touched()) return;
    try {
      this.vibrate(DURATION_MS[kind]);
    } catch {
      // Haptics are optional.
    }
  }
}
