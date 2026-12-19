// What a reign is launched with, and what it reports when it ends. No drawing and no audio,
// so the menus' tests can read it; GameScene re-exports everything here.
import { flags } from '../debug/flags';
import type { ReignSummary } from '../game/rules';
import type { HeroRecord, ReignReport } from '../meta';
import { WYRDMARK, type RealmId } from '../sim/types';
import { wyrdRunSeed } from '../wyrd';

export interface GameSceneData {
  /** Default: `?seed=`, else a new one. */
  seed?: string;
  /** Default: `?shire=`, else the first shire. `'wyrdmark'` goes with `wyrdSeed`. */
  shire?: RealmId;
  /**
   * The Wyrdmark: the land's six-digit seed (default `?wyrd=`). The land is generated from it
   * and the world's seed is `wyrdRunSeed(wyrdSeed, depth)`, whatever `seed` says.
   */
  wyrdSeed?: number;
  /** The Wyrdmark's depth (default `?depth=`, else 1). */
  depth?: number;
  /** Start this many seconds into the run ("jump to moment", `?t=`). */
  startT?: number;
}

/** The seed of a `?t=` jump with no `?seed=`: the Dev moments in docs/design.md are tuned to it. */
export const MOMENT_SEED = 'moment';

/** A new seed for a reign nobody asked a seed for. Menus are outside the sim, so this may be random. */
export function freshSeed(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * A launch with its defaults filled in from the URL flags. A Wyrdmark launch (a `wyrdSeed`,
 * `shire: 'wyrdmark'`, or `?wyrd=` when no shire is asked for) always gets the land's own
 * world seed, so the same six digits at the same depth are the same reign for everyone.
 */
export function resolveLaunch(
  d: GameSceneData,
  f: Pick<typeof flags, 'seed' | 'shire' | 'wyrd' | 'depth'> = flags,
): GameSceneData {
  const wyrdSeed =
    d.wyrdSeed ??
    (d.shire === WYRDMARK || d.shire === undefined ? (f.wyrd ?? undefined) : undefined);
  if (wyrdSeed !== undefined || d.shire === WYRDMARK) {
    const seed = wyrdSeed ?? 0;
    const depth = Math.max(1, Math.floor(d.depth ?? f.depth ?? 1));
    return {
      seed: wyrdRunSeed(seed, depth),
      shire: WYRDMARK,
      wyrdSeed: seed,
      depth,
      startT: d.startT,
    };
  }
  return {
    // A jump to a moment is the same moment every time unless a seed says otherwise.
    seed: d.seed ?? f.seed ?? (d.startT ? MOMENT_SEED : freshSeed()),
    shire: d.shire ?? f.shire ?? undefined,
    startT: d.startT,
  };
}

/**
 * What the save wants to know about a finished reign. The fyrd earns no place in the records.
 * `seed` and `depth` are the Wyrdmark's (the six-digit number, not the world's seed string).
 */
export function reignReport(
  s: ReignSummary,
  heroes: readonly { name: string; kind: string; kills: number; year: number }[],
  seed?: number,
  depth?: number,
): ReignReport {
  const records: HeroRecord[] = [];
  for (const h of heroes) {
    if (h.kind !== 'huscarl' && h.kind !== 'hunter') continue;
    records.push({ name: h.name, kind: h.kind, shire: s.shire, kills: h.kills, year: h.year });
  }
  return {
    shire: s.shire,
    victory: s.victory === true,
    renown: s.renown,
    goalsMet: s.goalsMet,
    goals: s.goals.length,
    goldRenown: s.goldRenown,
    heroes: records,
    ...(s.shire === WYRDMARK ? { seed: seed ?? 0, depth: depth ?? 1 } : {}),
  };
}
