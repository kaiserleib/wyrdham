// The balance table: every shire and the Wyrdmark × seeds × skills, played to the end.
import { tierOf } from '../../src/content/factions';
import { SHIRES, type ShireDef } from '../../src/content/shires';
import { reignYears } from '../../src/sim/world';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import { generateWyrdmark, wyrdRunSeed } from '../../src/wyrd';
import { idleBot, reeveBot, SKILLS, type Bot, type BotSkill } from './bots';
import type { World } from '../../src/sim/world';
import { runSim, type SimRun } from './harness';

export const SEEDS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10'] as const;
export const PLAYERS = ['idle', 'novice', 'typical', 'expert'] as const;
export type PlayerId = (typeof PLAYERS)[number];

/** The Wyrdmark rows: these depths, each over the ten lands of `WYRD_SEEDS`. */
export const WYRD_DEPTHS = [1, 3, 5] as const;
export const WYRD_SEEDS = [
  4821, 190466, 271828, 314159, 500500, 612345, 707070, 801234, 918273, 999999,
] as const;
export type WyrdRealm = `wyrd${(typeof WYRD_DEPTHS)[number]}`;
/** A row of the table: a scripted shire, or the Wyrdmark at one depth. */
export type RealmKey = ShireId | WyrdRealm;
export const WYRD_REALMS: readonly WyrdRealm[] = WYRD_DEPTHS.map((d) => `wyrd${d}` as WyrdRealm);
export const REALMS: readonly RealmKey[] = [...SHIRE_IDS, ...WYRD_REALMS];

export function wyrdDepth(realm: RealmKey): number {
  return realm.startsWith('wyrd') && realm !== 'wyrmfell' ? Number(realm.slice(4)) : 0;
}

/** The rules a realm's seed is played by (a Wyrdmark's land comes from the seed's index). */
export function realmDef(realm: RealmKey, seedIndex = 0): ShireDef {
  const depth = wyrdDepth(realm);
  if (depth === 0) return SHIRES[realm as ShireId];
  return generateWyrdmark(WYRD_SEEDS[seedIndex % WYRD_SEEDS.length] as number, depth);
}

export function botFor(p: PlayerId, skill?: Partial<BotSkill>): Bot {
  return p === 'idle' ? idleBot() : reeveBot({ ...SKILLS[p], ...skill });
}

export interface PlayOptions {
  /** The plain town: no errand chain (`skipErrands`). */
  noErrands?: boolean;
  /** Knobs turned on the player's skill, for experiments ("the same reeve, but it ignores the errands"). */
  skill?: Partial<BotSkill>;
  /** Called at the start of each reign's ticks (experiments: pin a number and see what changes). */
  onTick?: (w: World) => void;
}

/**
 * Seconds a reign may take: its years, plus the frozen time an idle reeve waits out (a
 * petition and an oath sitting a year, 20 s each, and the tutorial's two 30 s holds).
 */
export function reignLimit(def: ShireDef): number {
  return reignYears(def) * 100 + 120;
}

/** One reign to its end. `seed` is `s1`..`s10`; in the Wyrdmark it picks the land too. */
export function playReign(
  realm: RealmKey,
  seed: string,
  p: PlayerId,
  opts: PlayOptions = {},
): SimRun {
  const bot = botFor(p, opts.skill);
  const depth = wyrdDepth(realm);
  if (depth === 0) {
    const shire = realm as ShireId;
    return runSim(seed, bot, reignLimit(SHIRES[shire]), {
      shire,
      noErrands: opts.noErrands,
      onTick: opts.onTick,
    });
  }
  const index = Math.max(0, SEEDS.indexOf(seed as (typeof SEEDS)[number]));
  const land = WYRD_SEEDS[index] as number;
  const shireDef = generateWyrdmark(land, depth);
  return runSim(wyrdRunSeed(land, depth), bot, reignLimit(shireDef), {
    shire: 'wyrdmark',
    shireDef,
    onTick: opts.onTick,
  });
}

export interface Row {
  shire: RealmKey;
  player: PlayerId;
  runs: SimRun[];
  hall: number;
  charter: number;
  bronze: number;
  silver: number;
  gold: number;
  renown: number;
  folk: number;
  slain: number;
  lost: number;
  heroesLost: number;
  cause: string;
  /** Earliest loss of the hall, reign seconds (Infinity: never). */
  firstFall: number;
  /** Oaths sworn, kept and broken over all the seeds; oaths still unjudged when the hall fell are neither. */
  sworn: number;
  kept: number;
  broken: number;
  /** Medians: renown banked by oaths and by errands, errands done, and each reign's mean favor. */
  oathRenown: number;
  errandRenown: number;
  errands: number;
  favor: number;
  /** Seeds that ended with a faction at boon or better, and with one at bane. */
  boon: number;
  bane: number;
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

export function rowOf(
  shire: RealmKey,
  player: PlayerId,
  seeds: readonly string[] = SEEDS,
  opts: PlayOptions = {},
): Row {
  const runs = seeds.map((seed) => playReign(shire, seed, player, opts));
  const causes = new Map<string, number>();
  let firstFall = Infinity;
  for (const r of runs) {
    if (r.result.outcome === 'victory') continue;
    const c = r.stats.cause ?? 'timeout';
    causes.set(c, (causes.get(c) ?? 0) + 1);
    firstFall = Math.min(firstFall, r.result.endT);
  }
  let cause = '-';
  let most = 0;
  for (const [c, n] of causes) if (n > most) [cause, most] = [c, n];
  return {
    shire,
    player,
    runs,
    hall: runs.filter((r) => r.result.outcome === 'victory').length,
    charter: runs.filter((r) => r.stats.goalsMet === r.stats.goals).length,
    bronze: runs.filter((r) => r.stats.torc === 1).length,
    silver: runs.filter((r) => r.stats.torc === 2).length,
    gold: runs.filter((r) => r.stats.torc === 3).length,
    renown: median(runs.map((r) => r.stats.renown)),
    folk: median(runs.map((r) => r.stats.folk)),
    slain: runs.filter((r) => r.stats.terrorSlain).length,
    lost: median(runs.map((r) => r.stats.buildingsLost)),
    heroesLost: median(runs.map((r) => r.stats.heroesLost)),
    cause,
    firstFall,
    sworn: sum(runs.map((r) => r.stats.oathsSworn)),
    kept: sum(runs.map((r) => r.stats.oathsKept)),
    broken: sum(runs.map((r) => r.stats.oathsBroken)),
    oathRenown: median(runs.map((r) => r.stats.oathRenown)),
    errandRenown: median(runs.map((r) => r.stats.errandRenown)),
    errands: median(runs.map((r) => r.stats.errandsDone)),
    favor: Math.round(median(runs.map((r) => sum(r.stats.favor) / 3))),
    boon: runs.filter((r) =>
      r.stats.favor.some((v) => tierOf(v) === 'boon' || tierOf(v) === 'devoted'),
    ).length,
    bane: runs.filter((r) => r.stats.favor.some((v) => tierOf(v) === 'bane')).length,
  };
}

export function allRows(
  shires: readonly RealmKey[] = REALMS,
  players: readonly PlayerId[] = PLAYERS,
  opts: PlayOptions = {},
): Row[] {
  const rows: Row[] = [];
  for (const shire of shires) for (const p of players) rows.push(rowOf(shire, p, SEEDS, opts));
  return rows;
}

/** A markdown table, one row per shire × player. */
export function formatRows(rows: readonly Row[]): string {
  const out = [
    '| Shire | Player | Hall | Charter | Torcs B/S/G | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errands | Errand renown | Favor | Boon / bane | Common loss | First fall |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of rows) {
    const n = r.runs.length;
    const chain = r.runs[0]?.stats.errands ?? 0;
    out.push(
      `| ${r.shire} | ${r.player} | ${r.hall}/${n} | ${r.charter}/${n} | ${r.bronze}/${r.silver}/${r.gold} | ${r.renown} | ${r.folk} | ${r.slain}/${n} | ${r.kept}/${r.sworn} | ${r.oathRenown} | ${chain ? `${r.errands}/${chain}` : '-'} | ${r.errandRenown} | ${r.favor} | ${r.boon} / ${r.bane} | ${r.cause} | ${Number.isFinite(r.firstFall) ? Math.round(r.firstFall) + ' s' : '-'} |`,
    );
  }
  return out.join('\n');
}
