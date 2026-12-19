import { beforeAll, describe, expect, it } from 'vitest';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import {
  allRows,
  playReign,
  PLAYERS,
  REALMS,
  SEEDS,
  WYRD_REALMS,
  type PlayerId,
  type RealmKey,
  type Row,
} from './table';

// Ten shires and three rungs of the Wyrdmark × 10 seeds × idle and the three skills,
// played to the end (520 reigns, about 20 s). The numbers asserted are docs/design.md →
// "Difficulty targets", each with a tolerance of one seed; tickets/T30-BALANCE-TABLE.md is this
// table written out, with the experiments behind it.
// `TABLE=1 npx vitest run tests/sim/table.probe.test.ts --reporter=verbose` prints it.

/** Typical bot: seeds of ten with the hall standing, and with the whole charter met. */
const HALL: Record<ShireId, number> = {
  meadowham: 9,
  barrowdown: 9,
  saltmere: 8,
  ettinmoor: 8,
  wyrmfell: 7,
  fenwick: 7,
  holloway: 6,
  twyford: 6,
  grimsdyke: 5,
  kingsburh: 5,
};
const CHARTER: Record<ShireId, number> = {
  meadowham: 6,
  barrowdown: 6,
  saltmere: 5,
  ettinmoor: 5,
  wyrmfell: 4,
  fenwick: 4,
  holloway: 3,
  twyford: 3,
  grimsdyke: 2,
  kingsburh: 2,
};
const TOLERANCE = 1;

let rows: Row[] = [];
const row = (realm: RealmKey, player: PlayerId): Row =>
  rows.find((r) => r.shire === realm && r.player === player) as Row;

beforeAll(() => {
  rows = allRows();
}, 180000);

describe('playthroughs: every shire and the Wyrdmark, ten seeds, every kind of player', () => {
  it('plays them all to an end', () => {
    expect(rows).toHaveLength(REALMS.length * PLAYERS.length);
    for (const r of rows) {
      expect(r.runs).toHaveLength(SEEDS.length);
      for (const run of r.runs) {
        const who = `${r.shire} ${r.player} ${run.stats.seed}`;
        const reign = run.stats.reignSeconds;
        expect(run.result.outcome, who).not.toBe('timeout');
        if (run.result.outcome === 'victory') expect(run.result.endT, who).toBe(reign);
        else expect(run.result.endT, who).toBeLessThan(reign);
      }
    }
  });

  it('never overflows a pool and never lets a store go negative or NaN', () => {
    for (const r of rows) {
      for (const run of r.runs) {
        const who = `${r.shire} ${r.player} ${run.stats.seed}`;
        expect(run.stats.droppedSpawns, who).toBe(0);
        expect(run.stats.badStores, who).toBe(false);
        expect(Number.isFinite(run.stats.renown), who).toBe(true);
      }
    }
  });

  it('is deterministic: the same seed and bot give the same reign', () => {
    for (const realm of REALMS) {
      for (const player of ['typical', 'expert'] as const) {
        const again = playReign(realm, SEEDS[2], player);
        const first = row(realm, player).runs[2];
        expect(again.hash, `${realm} ${player}`).toBe(first?.hash);
      }
    }
    // And a different seed is a different reign.
    expect(row('meadowham', 'typical').runs[0]?.hash).not.toBe(
      row('meadowham', 'typical').runs[1]?.hash,
    );
  });

  it('an idle reeve never loses before the terror, and always loses once it has come', () => {
    for (const realm of REALMS) {
      const r = row(realm, 'idle');
      expect(r.hall, realm).toBe(0);
      for (const run of r.runs) {
        const who = `${realm} ${run.stats.seed}`;
        expect(run.stats.oathsSworn, who).toBe(0);
        // Five rungs down, a last autumn's raid can beat the terror to an undefended hall
        // by a few seconds (one seed of ten): there the fall is only held to the last year.
        if (realm === 'wyrd5') {
          expect(run.result.endT, who).toBeGreaterThan(run.stats.reignSeconds - 60);
          continue;
        }
        expect(run.stats.terrorAt, who).toBeGreaterThan(0);
        expect(run.result.endT, who).toBeGreaterThanOrEqual(run.stats.terrorAt);
      }
    }
  });

  it('the typical reeve keeps the hall about as often as the design asks, shire by shire', () => {
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'typical').hall, shire).toBeGreaterThanOrEqual(HALL[shire] - TOLERANCE);
    }
    // The last shires are harder than the first.
    const late = (['twyford', 'grimsdyke', 'kingsburh'] as const).map(
      (s) => row(s, 'typical').hall,
    );
    expect(Math.max(...late)).toBeLessThan(row('meadowham', 'typical').hall);
  });

  it('the typical reeve meets the charter about as often as the design asks', () => {
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'typical').charter, shire).toBeGreaterThanOrEqual(
        CHARTER[shire] - TOLERANCE,
      );
    }
  });

  it('gold is for experts: most reigns on Meadowham, few on Kingsburh', () => {
    const gold = (shire: ShireId) => row(shire, 'expert').gold;
    expect(gold('meadowham')).toBeGreaterThanOrEqual(7 - TOLERANCE);
    expect(gold('kingsburh')).toBeGreaterThanOrEqual(2 - TOLERANCE);
    expect(gold('kingsburh')).toBeLessThanOrEqual(4 + TOLERANCE);
    // Every shire's gold has been won by somebody, and is rarer for the typical reeve.
    for (const shire of SHIRE_IDS) {
      expect(gold(shire), shire).toBeGreaterThanOrEqual(1);
      expect(row(shire, 'typical').gold, shire).toBeLessThanOrEqual(gold(shire));
    }
    // Nobody stumbles into gold.
    for (const realm of REALMS) expect(row(realm, 'novice').gold, realm).toBe(0);
  });

  it('the Wyrdmark starts within reach and climbs out of it', () => {
    expect(row('wyrd1', 'typical').hall).toBeGreaterThanOrEqual(6 - TOLERANCE);
    expect(row('wyrd5', 'typical').hall).toBeLessThanOrEqual(4 + TOLERANCE);
    expect(row('wyrd5', 'typical').hall).toBeLessThan(row('wyrd1', 'typical').hall);
    for (const realm of WYRD_REALMS) {
      expect(row(realm, 'expert').gold, realm).toBeGreaterThanOrEqual(1);
    }
  });

  it('skill shows: the expert out-builds the typical reeve, who out-builds the novice', () => {
    for (const realm of REALMS) {
      const [n, t, e] = (['novice', 'typical', 'expert'] as const).map((p) => row(realm, p));
      expect(e!.renown, realm).toBeGreaterThan(t!.renown);
      expect(t!.renown, realm).toBeGreaterThan(n!.renown);
      expect(e!.hall, realm).toBeGreaterThanOrEqual(t!.hall);
    }
  });

  it('favor moves in every reign: the typical reeve ends with a boon and seldom a bane', () => {
    for (const shire of SHIRE_IDS) {
      const r = row(shire, 'typical');
      // At least one faction at boon in half the seeds or more; none at bane in most.
      expect(r.boon, shire).toBeGreaterThanOrEqual(5);
      expect(r.bane, shire).toBeLessThanOrEqual(3 + TOLERANCE);
      for (const run of r.runs) expect(run.stats.tierMoves, shire).toBeGreaterThanOrEqual(1);
    }
    // Neglect shows: the idle reeve ends at bane, never at boon.
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'idle').boon, shire).toBe(0);
      expect(row(shire, 'idle').bane, shire).toBeGreaterThanOrEqual(9);
    }
  });

  it('oaths are sworn, mostly kept, and worth renown to those who keep them', () => {
    let sworn = 0;
    let kept = 0;
    for (const shire of SHIRE_IDS) {
      const t = row(shire, 'typical');
      const e = row(shire, 'expert');
      sworn += t.sworn;
      kept += t.kept;
      expect(t.sworn, shire).toBeGreaterThanOrEqual(SEEDS.length);
      expect(t.kept / t.sworn, shire).toBeGreaterThanOrEqual(0.5);
      // The expert swears more, and banks about a tenth of a reign's renown or more by it.
      expect(e.sworn, shire).toBeGreaterThanOrEqual(t.sworn);
      expect(e.oathRenown, shire).toBeGreaterThanOrEqual(e.renown * 0.08);
      // The novice swears on a whim and pays for it.
      expect(row(shire, 'novice').oathRenown, shire).toBeLessThan(0);
    }
    expect(kept / sworn).toBeGreaterThanOrEqual(0.6);
  });

  it('errands get done: the typical reeve finishes most of Meadowham’s chain', () => {
    expect(row('meadowham', 'typical').errands).toBeGreaterThanOrEqual(10);
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'typical').errands, shire).toBeGreaterThanOrEqual(2);
      expect(row(shire, 'typical').errandRenown, shire).toBeGreaterThan(0);
    }
  });
});
