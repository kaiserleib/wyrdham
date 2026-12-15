// `TABLE=1 npx vitest run tests/sim/table.probe.test.ts`: prints the balance table.
// TABLE_SHIRES / TABLE_PLAYERS narrow it (comma lists).
import { it } from 'vitest';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import { allRows, formatRows, PLAYERS, type PlayerId } from './table';

it.skipIf(!process.env.TABLE)('prints the balance table', { timeout: 600000 }, () => {
  const shires = (process.env.TABLE_SHIRES?.split(',') as ShireId[] | undefined) ?? SHIRE_IDS;
  const players = (process.env.TABLE_PLAYERS?.split(',') as PlayerId[] | undefined) ?? PLAYERS;
  const t0 = Date.now();
  const rows = allRows(shires, players);
  let detail = '';
  if (process.env.DETAIL) {
    for (const r of rows) {
      detail +=
        `\n${r.shire} ${r.player}: ` +
        r.runs
          .map(
            (x) =>
              `${x.result.outcome === 'victory' ? '' : '†'}f${x.stats.folk} c${x.stats.crofts} l${x.stats.longhouses} s${Math.round(x.stats.silver)} h${x.stats.heroes} L${x.stats.lairsCleared} r${x.stats.renown}${x.stats.terrorSlain ? '*' : ''}`,
          )
          .join(' | ');
    }
  }
  console.log('\n' + formatRows(rows) + detail + `\n(${Date.now() - t0} ms)`);
});
