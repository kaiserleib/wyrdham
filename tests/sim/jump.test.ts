import { describe, expect, it } from 'vitest';
import { countHouses } from '../../src/sim/queries';
import { createSimGame, DT } from './harness';

// The dev jump (`?shire=&t=`): `startRun(w, startT)` has the expert bot play the world it
// is given up to that second. docs/design.md → "Dev moments" names the five that tools use.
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

  // Wave 0 of 1.1: ten shires and ten heirlooms; T30 rewrites this and removes the skip.

  it.skip('the five Dev moments show what they are named for', () => {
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
    // The terrors, out and alive.
    for (const [shire, t, kind] of [
      ['saltmere', 280, 'skarde'],
      ['wyrmfell', 278, 'hrimfang'],
    ] as const) {
      const w = createSimGame('moment', { shire, startT: t }).world;
      expect(w.phase).toBe('play');
      expect(w.terror.arrived).toBe(true);
      expect(w.foes.items.some((f) => f.active && f.kind === kind)).toBe(true);
    }
  });
});
