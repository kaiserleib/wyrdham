import { SHIRE_IDS, type ShireId } from '../sim/types';

export type DebugSaveId = 'fresh' | 'all';

export interface DebugFlags {
  /** FPS, tick time, entity counts, hitboxes. */
  readonly debug: boolean;
  /** `window.__perf` without the overlay or hitboxes, so measuring doesn't add drawing. */
  readonly perf: boolean;
  /** The player can't be hurt. */
  readonly god: boolean;
  /** Boot straight into a run, with the feature tickets' test keys live. */
  readonly sandbox: boolean;
  readonly seed: string | null;
  /**
   * Jump to this many seconds into the run ("jump to moment"): store screenshots and
   * ad capture depend on it. A game with levels adds `?level=` beside it.
   */
  readonly t: number | null;
  /** The shire a reign starts in when the scene is not told one (`?shire=saltmere`). */
  readonly shire: ShireId | null;
  /** Force the logical buffer height (400..520), for HUD screenshots. */
  readonly h: number | null;
  /** Boot with a crafted in-memory save; the stored one is untouched. */
  readonly save: DebugSaveId | null;
  /** Start with audio muted, for automated/browser checks. */
  readonly mute: boolean;
  /** Boot straight into a Wyrdmark reign on this six-digit seed (`?wyrd=004217`). */
  readonly wyrd: number | null;
  /** The Wyrdmark depth `?wyrd=` plays (`&depth=3`; default 1). */
  readonly depth: number | null;
}

function num(v: string | null): number | null {
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Cheat flags work only in dev builds; `?seed=` is allowed everywhere so runs can be shared. */
export function parseFlags(search: string, dev: boolean): DebugFlags {
  const q = new URLSearchParams(search);
  const seed = q.get('seed');
  const save = q.get('save');
  const shire = SHIRE_IDS.find((id) => id === q.get('shire'));
  const wyrd = /^[0-9]{1,6}$/.test(q.get('wyrd') ?? '') ? Number(q.get('wyrd')) : null;
  const depth = num(q.get('depth'));
  return Object.freeze({
    debug: dev && q.has('debug'),
    perf: dev && (q.has('perf') || q.has('debug')),
    god: dev && q.has('god'),
    sandbox: dev && q.has('sandbox'),
    seed: seed ? seed : null,
    t: dev ? num(q.get('t')) : null,
    shire: dev && shire ? shire : null,
    h: dev ? num(q.get('h')) : null,
    save: dev && (save === 'fresh' || save === 'all') ? save : null,
    mute: dev && q.has('mute'),
    wyrd: dev ? wyrd : null,
    depth: dev && depth !== null && depth >= 1 ? Math.floor(depth) : null,
  });
}

export const flags: DebugFlags = parseFlags(
  typeof location === 'undefined' ? '' : location.search,
  import.meta.env.DEV,
);
