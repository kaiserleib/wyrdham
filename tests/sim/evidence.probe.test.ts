// `EVIDENCE=1 npx vitest run tests/sim/evidence.probe.test.ts --reporter=verbose`: the
// experiments behind tickets/T30-BALANCE-TABLE.md. Each plays the same reeve twice with one thing
// changed, so the difference is that thing: favor pinned at 50, no oaths, errands ignored.
// EVIDENCE_SHIRES narrows it (comma list).
import { it } from 'vitest';
import { FAVOR } from '../../src/content/economy';
import { tierOf } from '../../src/content/factions';
import { FACTIONS, SHIRE_IDS } from '../../src/sim/types';
import type { World } from '../../src/sim/world';
import { median, rowOf, SEEDS, type PlayOptions, type RealmKey, type Row } from './table';

const line = (label: string, r: Row): string =>
  `| ${r.shire} | ${label} | ${r.hall}/10 | ${r.charter}/10 | ${r.renown} | ${r.folk} | ${r.slain}/10 | ${r.kept}/${r.sworn} | ${r.oathRenown} | ${r.errandRenown} | ${r.favor} |`;
const HEAD =
  '| Shire | Reeve | Hall | Charter | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errand renown | Favor |\n|---|---|---|---|---|---|---|---|---|---|---|';

/** Every faction held at 50 all reign: no tier ever bites and favor is worth no renown. */
const pinned: PlayOptions = {
  onTick(w: World) {
    for (const f of FACTIONS) w.town.favor[f] = FAVOR.start;
  },
};

it.skipIf(!process.env.EVIDENCE)('prints the 1.1 experiments', { timeout: 900000 }, () => {
  const shires = (process.env.EVIDENCE_SHIRES?.split(',') as RealmKey[] | undefined) ?? [
    ...SHIRE_IDS,
  ];
  const out: string[] = [];
  const parts = process.env.EVIDENCE_PARTS?.split(',') ?? ['favor', 'oaths', 'errands'];

  // --- 1. Favor moves, and changes outcomes ---------------------------------------------
  out.push('\n### Favor through a reign (typical reeve, ten seeds)\n');
  out.push(
    '| Shire | Tier changes (median) | First boon (median s) | First bane, seeds | End favor ceorls / thegns / monks (median) | Ends with a boon | Ends with a bane |',
    '|---|---|---|---|---|---|---|',
  );
  for (const shire of parts.includes('favor') ? shires : []) {
    const moves: number[] = [];
    const firstBoon: number[] = [];
    let banes = 0;
    const ends: number[][] = [[], [], []];
    let boon = 0;
    let bane = 0;
    for (const seed of SEEDS) {
      let boonAt = -1;
      let baneAt = -1;
      const row = rowOf(shire, 'typical', [seed], {
        onTick(w) {
          if (w.tick % 60 !== 0) return;
          for (const f of FACTIONS) {
            const tier = tierOf(w.town.favor[f]);
            if (boonAt < 0 && (tier === 'boon' || tier === 'devoted')) boonAt = w.run.time;
            if (baneAt < 0 && tier === 'bane') baneAt = w.run.time;
          }
        },
      });
      const st = row.runs[0]!.stats;
      moves.push(st.tierMoves);
      if (boonAt >= 0) firstBoon.push(boonAt);
      if (baneAt >= 0) banes++;
      st.favor.forEach((v, i) => ends[i]!.push(Math.round(v)));
      boon += row.boon;
      bane += row.bane;
    }
    out.push(
      `| ${shire} | ${median(moves)} | ${firstBoon.length ? Math.round(median(firstBoon)) : '-'} (${firstBoon.length}/10 seeds) | ${banes}/10 | ${ends.map((e) => median(e)).join(' / ')} | ${boon}/10 | ${bane}/10 |`,
    );
  }

  out.push('\n### The same reeve with favor pinned at 50 (no tier, no favor renown)\n', HEAD);
  for (const shire of parts.includes('favor') ? shires : []) {
    for (const p of ['typical', 'expert'] as const) {
      out.push(line(p, rowOf(shire, p)));
      out.push(line(`${p}, favor pinned`, rowOf(shire, p, SEEDS, pinned)));
    }
  }

  // --- 2. Oaths as a way to score -------------------------------------------------------
  out.push('\n### Oaths: the same reeve swearing nothing\n', HEAD);
  for (const shire of parts.includes('oaths') ? shires : []) {
    for (const p of ['typical', 'expert'] as const) {
      const with_ = rowOf(shire, p);
      out.push(line(p, with_));
      out.push(line(`${p}, swears none`, rowOf(shire, p, SEEDS, { skill: { oaths: 'none' } })));
      const share = median(
        with_.runs
          .filter((r) => r.result.outcome === 'victory')
          .map((r) => (r.stats.renown > 0 ? (100 * r.stats.oathRenown) / r.stats.renown : 0)),
      );
      out.push(
        `| | ${p}: oath share of renown in reigns that held (median) | ${share.toFixed(0)}% |`,
      );
    }
  }

  // --- 3. Errands ---------------------------------------------------------------------
  out.push('\n### Errands: the same reeve ignoring Wuffa\n', HEAD);
  for (const shire of parts.includes('errands') ? shires : []) {
    for (const p of ['typical', 'expert'] as const) {
      out.push(line(p, rowOf(shire, p)));
      out.push(
        line(`${p}, ignores errands`, rowOf(shire, p, SEEDS, { skill: { errands: false } })),
      );
    }
  }
  console.log(out.join('\n'));
});
