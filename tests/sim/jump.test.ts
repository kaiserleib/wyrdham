import { describe, expect, it } from 'vitest';
import { countHouses } from '../../src/sim/queries';
import { generateWyrdmark, wyrdRunSeed } from '../../src/wyrd';
import { createSimGame, DT } from './harness';

// The dev jump (`?shire=&t=`): `startRun(w, startT)` has the expert bot play the world it
// is given up to that second. docs/design.md → "Dev moments" names the ones that tools use.
describe('the dev jump', () => {
  it('lands on the second with a town a reeve would have built by then', () => {
    const w = createSimGame('moment', { shire: 'meadowham', startT: 150 }).world;
    expect(w.run.time).toBeCloseTo(150, 1);
    expect(w.cal.year).toBe(3);
    expect(w.cal.season).toBe(2);
    expect(w.phase).toBe('play');
    expect(w.moot.pending).toBeNull();
    expect(w.town.folk).toBeGreaterThan(15);
    expect(countHouses(w, 2)).toBeGreaterThanOrEqual(3);
    expect(w.buildings.length).toBeGreaterThan(10);
  });

  it('is the same town every time for a seed, and the reign carries on from it', () => {
    const a = createSimGame('moment', { shire: 'saltmere', startT: 140 });
    const b = createSimGame('moment', { shire: 'saltmere', startT: 140 });
    const shape = (g: typeof a) =>
      JSON.stringify([g.world.town, g.world.buildings.map((x) => [x.kind, x.tx, x.ty, x.level])]);
    expect(shape(a)).toBe(shape(b));
    for (let i = 0; i < 600; i++) a.step(DT);
    expect(a.world.run.time).toBeCloseTo(150, 1);
  });

  // Reigns are 5 to 8 years in 1.1, so the terrors come later: day 4 of the last autumn is
  // (years - 1) x 60 + 34 seconds in.
  it('the Dev moments show what they are named for', () => {
    // The first winter falling: the last second of the first autumn.
    expect(createSimGame('moment', { startT: 44 }).world.cal).toMatchObject({ year: 1, season: 2 });
    // A summer raid landing on Saltmere within ten seconds.
    const raid = createSimGame('moment', { shire: 'saltmere', startT: 140 });
    let landed = false;
    raid.world.events.on('foeSpawned', (e) => {
      if (e.kind === 'raider') landed = true;
    });
    for (let i = 0; i < 600; i++) raid.step(DT);
    expect(landed).toBe(true);
    // The terrors, out and alive: two old shires on their longer reigns, and a new one.
    for (const [shire, t, kind] of [
      ['saltmere', 336, 'skarde'],
      ['wyrmfell', 336, 'hrimfang'],
      ['grimsdyke', 396, 'grumgrim'],
    ] as const) {
      const w = createSimGame('moment', { shire, startT: t }).world;
      expect(w.phase, shire).toBe('play');
      expect(w.terror.arrived, shire).toBe(true);
      expect(
        w.foes.items.some((f) => f.active && f.kind === kind),
        shire,
      ).toBe(true);
    }
  });

  it('a Wyrdmark shire can be jumped into like any other', () => {
    const shireDef = generateWyrdmark(271828, 3);
    const w = createSimGame(wyrdRunSeed(271828, 3), {
      shire: 'wyrdmark',
      shireDef,
      startT: 200,
    }).world;
    expect(w.run.time).toBeCloseTo(200, 1);
    expect(w.phase).toBe('play');
    expect(w.shire).toBe(shireDef);
    expect(w.cal.year).toBe(4);
    expect(w.town.folk).toBeGreaterThan(10);
    expect(w.buildings.length).toBeGreaterThan(8);
  });
});
