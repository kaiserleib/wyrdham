// `TABLE=1 npx vitest run tests/sim/table.probe.test.ts`: prints the balance table.
// TABLE_SHIRES / TABLE_PLAYERS narrow it (comma lists; `wyrd1`, `wyrd3`, `wyrd5` are the
// Wyrdmark's depths). DETAIL=1 adds a line per seed; OATHS=1 adds kept/judged per oath template; NO_ERRANDS=1 plays the plain town;
// SKILL='{"oaths":"none"}' turns knobs on every reeve's skill.
import { it } from 'vitest';
import type { BotSkill } from './bots';
import { allRows, formatRows, PLAYERS, REALMS, type PlayerId, type RealmKey } from './table';

it.skipIf(!process.env.TABLE)('prints the balance table', { timeout: 600000 }, () => {
  const shires = (process.env.TABLE_SHIRES?.split(',') as RealmKey[] | undefined) ?? REALMS;
  const players = (process.env.TABLE_PLAYERS?.split(',') as PlayerId[] | undefined) ?? PLAYERS;
  const t0 = Date.now();
  const rows = allRows(shires, players, {
    noErrands: !!process.env.NO_ERRANDS,
    skill: process.env.SKILL ? (JSON.parse(process.env.SKILL) as Partial<BotSkill>) : undefined,
  });
  let detail = '';
  if (process.env.DETAIL) {
    for (const r of rows) {
      detail +=
        `\n${r.shire} ${r.player}: ` +
        r.runs
          .map(
            (x) =>
              `${x.result.outcome === 'victory' ? '' : '†'}f${x.stats.folk} c${x.stats.crofts} l${x.stats.longhouses} s${Math.round(x.stats.silver)} h${x.stats.heroes} L${x.stats.lairsCleared} g${x.stats.goalsMet} r${x.stats.renown}${x.stats.terrorSlain ? '*' : ''} o${x.stats.oathsKept}/${x.stats.oathsSworn}:${x.stats.oathRenown} e${x.stats.errandsDone} W${x.stats.woodless} F${x.stats.favor.map((v) => Math.round(v)).join('/')}`,
          )
          .join(' | ');
    }
  }
  if (process.env.OATHS) {
    // Kept / judged per oath template and player, over every realm printed.
    const by = new Map<string, [number, number]>();
    for (const r of rows) {
      for (const x of r.runs) {
        for (const o of x.stats.oathLog) {
          const k = `${r.player} ${o.id}`;
          const v = by.get(k) ?? [0, 0];
          v[o.kept ? 0 : 1]++;
          by.set(k, v);
        }
      }
    }
    for (const [k, v] of [...by].sort()) detail += `\n${k}: ${v[0]}/${v[0] + v[1]} kept`;
  }
  console.log('\n' + formatRows(rows) + detail + `\n(${Date.now() - t0} ms)`);
});
