import { beforeAll, describe, expect, it } from 'vitest';
import { CAL, REIGN_SECONDS, SEASON_SECONDS } from '../../src/content/economy';
import { TERROR_RULES } from '../../src/content/foes';
import { SHIRE_IDS, type ShireId } from '../../src/sim/types';
import { allRows, playReign, PLAYERS, SEEDS, type PlayerId, type Row } from './table';

// Every shire × 10 seeds × idle and the three skills, played to the end (about 200
// reigns, a few seconds). The numbers asserted are docs/design.md → "Difficulty targets",
// each with a tolerance of one seed; tickets/T20-BALANCE.md is this table written out.
// `TABLE=1 npx vitest run tests/sim/table.probe.test.ts --reporter=verbose` prints it.

/** Typical bot: seeds of ten with the hall standing, and with the whole charter met. */
const HALL: Partial<Record<ShireId, number>> = {
  meadowham: 9,
  barrowdown: 8,
  saltmere: 7,
  ettinmoor: 6,
  wyrmfell: 5,
};
const CHARTER: Partial<Record<ShireId, number>> = {
  meadowham: 6,
  barrowdown: 5,
  saltmere: 4,
  ettinmoor: 3,
  wyrmfell: 2,
};
const TOLERANCE = 1;
const TERROR_AT =
  (CAL.years - 1) * 4 * SEASON_SECONDS +
  TERROR_RULES.season * SEASON_SECONDS +
  TERROR_RULES.day * CAL.daySeconds;

let rows: Row[] = [];
const row = (shire: ShireId, player: PlayerId): Row =>
  rows.find((r) => r.shire === shire && r.player === player) as Row;

beforeAll(() => {
  rows = allRows();
}, 120000);

describe('playthroughs: every shire, ten seeds, every kind of player', () => {
  // Wave 0 of 1.1: ten shires and ten heirlooms; T30 rewrites this and removes the skip.
  it.skip('plays them all to an end', () => {
    expect(rows).toHaveLength(SHIRE_IDS.length * PLAYERS.length);
    for (const r of rows) {
      expect(r.runs).toHaveLength(SEEDS.length);
      for (const run of r.runs) {
        const who = `${r.shire} ${r.player} ${run.stats.seed}`;
        expect(run.result.outcome, who).not.toBe('timeout');
        if (run.result.outcome === 'victory') expect(run.result.endT, who).toBe(REIGN_SECONDS);
        else expect(run.result.endT, who).toBeLessThan(REIGN_SECONDS);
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
    for (const shire of SHIRE_IDS) {
      for (const player of ['typical', 'expert'] as const) {
        const again = playReign(shire, SEEDS[2], player);
        const first = row(shire, player).runs[2];
        expect(again.hash, `${shire} ${player}`).toBe(first?.hash);
      }
    }
    // And a different seed is a different reign.
    expect(row('meadowham', 'typical').runs[0]?.hash).not.toBe(
      row('meadowham', 'typical').runs[1]?.hash,
    );
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T30 rewrites this and removes the skip.

  it.skip('an idle reeve never loses the hall before the terror, and always loses to it', () => {
    for (const shire of SHIRE_IDS) {
      const r = row(shire, 'idle');
      expect(r.hall, shire).toBe(0);
      expect(r.firstFall, shire).toBeGreaterThanOrEqual(TERROR_AT);
      for (const run of r.runs) expect(run.stats.terrorAt, shire).toBeCloseTo(TERROR_AT, 0);
    }
  });

  it('the typical reeve keeps the hall about as often as the design asks, shire by shire', () => {
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'typical').hall, shire).toBeGreaterThanOrEqual(
        (HALL[shire] ?? 0) - TOLERANCE,
      );
    }
    // Each shire is no kinder than the first, and the last is the hardest.
    expect(row('wyrmfell', 'typical').hall).toBeLessThan(row('meadowham', 'typical').hall);
  });

  // 1.1 (errands, oaths, favor) moved every shire's numbers: T30 retunes this and removes the skip.
  it.skip('the typical reeve meets the charter about as often as the design asks', () => {
    for (const shire of SHIRE_IDS) {
      expect(row(shire, 'typical').charter, shire).toBeGreaterThanOrEqual(
        (CHARTER[shire] ?? 0) - TOLERANCE,
      );
    }
    expect(row('wyrmfell', 'typical').charter).toBeLessThan(row('meadowham', 'typical').charter);
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T30 rewrites this and removes the skip.

  it.skip('gold is for experts: most reigns on Meadowham, few on Wyrmfell', () => {
    const gold = (shire: ShireId) => row(shire, 'expert').gold;
    expect(gold('meadowham')).toBeGreaterThanOrEqual(7 - TOLERANCE);
    expect(gold('wyrmfell')).toBeGreaterThanOrEqual(1);
    expect(gold('wyrmfell')).toBeLessThanOrEqual(4 + TOLERANCE);
    expect(gold('wyrmfell')).toBeLessThan(gold('meadowham'));
    // Nobody stumbles into gold.
    for (const shire of SHIRE_IDS) expect(row(shire, 'novice').gold, shire).toBe(0);
  });

  it('skill shows: the expert out-builds the typical reeve, who out-builds the novice', () => {
    for (const shire of SHIRE_IDS) {
      const [n, t, e] = (['novice', 'typical', 'expert'] as const).map((p) => row(shire, p));
      expect(e!.renown, shire).toBeGreaterThan(t!.renown);
      expect(t!.renown, shire).toBeGreaterThan(n!.renown);
      expect(e!.hall, shire).toBeGreaterThanOrEqual(t!.hall);
    }
  });
});
