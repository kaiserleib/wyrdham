// The balance table: every shire × seeds × skills, played to the end.
import { REIGN_SECONDS } from '../../src/content/economy';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import { idleBot, reeveBot, SKILLS, type Bot } from './bots';
import { runSim, type SimRun } from './harness';

export const SEEDS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10'] as const;
export const PLAYERS = ['idle', 'novice', 'typical', 'expert'] as const;
export type PlayerId = (typeof PLAYERS)[number];

export function botFor(p: PlayerId): Bot {
  return p === 'idle' ? idleBot() : reeveBot(SKILLS[p]);
}

/** One reign to its end. An idle reign waits out each petition's 20 frozen seconds. */
export function playReign(shire: ShireId, seed: string, p: PlayerId): SimRun {
  return runSim(seed, botFor(p), REIGN_SECONDS + 120, { shire });
}

export interface Row {
  shire: ShireId;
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
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

export function rowOf(shire: ShireId, player: PlayerId, seeds: readonly string[] = SEEDS): Row {
  const runs = seeds.map((seed) => playReign(shire, seed, player));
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
  };
}

export function allRows(
  shires: readonly ShireId[] = SHIRE_IDS,
  players: readonly PlayerId[] = PLAYERS,
): Row[] {
  const rows: Row[] = [];
  for (const shire of shires) for (const p of players) rows.push(rowOf(shire, p));
  return rows;
}

/** A markdown table, one row per shire × player. */
export function formatRows(rows: readonly Row[]): string {
  const out = [
    '| Shire | Player | Hall stands | Charter met | Torcs B/S/G | Median renown | Median folk | Terror slain | Bldgs lost (med) | Common loss | First fall |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of rows) {
    const n = r.runs.length;
    out.push(
      `| ${r.shire} | ${r.player} | ${r.hall}/${n} | ${r.charter}/${n} | ${r.bronze}/${r.silver}/${r.gold} | ${r.renown} | ${r.folk} | ${r.slain}/${n} | ${r.lost} | ${r.cause} | ${Number.isFinite(r.firstFall) ? Math.round(r.firstFall) + ' s' : '-'} |`,
    );
  }
  return out.join('\n');
}
