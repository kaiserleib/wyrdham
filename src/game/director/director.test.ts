import { describe, expect, it } from 'vitest';
import { SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { SHIRES, type ThreatRule } from '../../content/shires';
import { tileAtPx, tileCx, tileCy } from '../../sim/grid';
import type { Foe, FoeKind, ShireId } from '../../sim/types';
import { calendarModule } from '../calendar';
import { partyLanding } from '../foes';
import { createGame, type Game } from '../game';
import { directorModule, partySize } from './index';

const DT = 1 / 60;

/** The calendar and the director only: what is sent stays where it appeared. */
function setup(shire: ShireId, startT: number) {
  const game = createGame({ seed: 'director', shire, modules: [calendarModule, directorModule] });
  const w = game.world;
  w.run.time = startT;
  const spawned: { t: number; kind: FoeKind; x: number; y: number }[] = [];
  const sfx: string[] = [];
  w.events.on('foeSpawned', (e) => spawned.push({ t: w.run.time, kind: e.kind, x: e.x, y: e.y }));
  w.events.on('sfx', (e) => sfx.push(e.id));
  return { game, w, spawned, sfx };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

function foes(game: Game): Foe[] {
  return game.world.foes.items.slice(0, game.world.foes.count).filter((f) => f.active);
}

const WINTER = SEASON_SECONDS * 3;
const rule = (shire: ShireId, kind: ThreatRule['kind']): ThreatRule =>
  SHIRES[shire].threats.find((r) => r.kind === kind) as ThreatRule;

describe('party size', () => {
  it('grows by the year up to the cap, rounding down', () => {
    const wolves = rule('meadowham', 'wolf');
    expect([1, 2, 3, 4, 5].map((y) => partySize(wolves, y))).toEqual([2, 3, 4, 5, 5]);
    const wights = rule('barrowdown', 'wight');
    expect([2, 3, 4, 5].map((y) => partySize(wights, y))).toEqual([1, 1, 2, 2]);
    expect(partySize(rule('ettinmoor', 'ettin'), 5)).toBe(1);
  });
});

describe('director', () => {
  it('sends wolves from the den every 8 s of winter, the first 4 s in', () => {
    const { game, w, spawned, sfx } = setup('meadowham', WINTER - 2);
    run(game, 2 + 3.9);
    expect(spawned).toHaveLength(0);
    run(game, 0.2);
    expect(spawned.map((s) => s.kind)).toEqual(['wolf', 'wolf']);
    expect(spawned[0]?.t).toBeCloseTo(WINTER + 4, 1);
    run(game, 7.7);
    expect(spawned).toHaveLength(2);
    run(game, 0.4);
    expect(spawned).toHaveLength(4);
    expect(spawned[2]?.t).toBeCloseTo(WINTER + 12, 1);
    // One howl a party.
    expect(sfx.filter((id) => id === 'wolf')).toHaveLength(2);

    const den = w.lairs[0]!;
    for (const f of foes(game)) {
      expect(f.lairId).toBe(den.id);
      expect(tileAtPx(f.x, f.y)).toBe(tileAtPx(tileCx(den.tx), tileCy(den.ty)));
      expect(f.state).toBe('approach');
      expect(f.hp).toBe(f.maxHp);
    }
    // Nothing more once the winter is over.
    run(game, 20);
    expect(spawned).toHaveLength(4);
  });

  it('sends bigger parties in later years', () => {
    const { game, spawned } = setup('meadowham', YEAR_SECONDS * 3 + WINTER);
    run(game, 4.1);
    expect(spawned).toHaveLength(5);
    // Each stands a little apart.
    expect(new Set(spawned.map((s) => `${s.x},${s.y}`)).size).toBe(5);
  });

  it('holds a rule back until its year and season', () => {
    const y1 = setup('saltmere', SEASON_SECONDS);
    run(y1.game, SEASON_SECONDS);
    expect(y1.spawned).toHaveLength(0);

    const { game, w, spawned, sfx } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    run(game, 7.1);
    expect(spawned.map((s) => s.kind)).toEqual(['raider', 'raider']);
    expect(sfx.filter((id) => id === 'horn')).toHaveLength(1);
    // The whole party at one landing.
    const [a, b] = foes(game);
    const landing = partyLanding(w, a!.id);
    expect(w.map.landings).toContain(landing);
    expect(partyLanding(w, b!.id)).toBe(landing);
    expect(tileAtPx(a!.x, a!.y)).toBe(landing);
    expect(a!.lairId).toBe(0);
    expect(partyLanding(w, 9999)).toBe(-1);
  });

  it('picks the landing with the world rng: the same for a seed, not the same for all', () => {
    const landingFor = (seed: string): number => {
      const game = createGame({
        seed,
        shire: 'saltmere',
        modules: [calendarModule, directorModule],
      });
      game.world.run.time = YEAR_SECONDS + SEASON_SECONDS;
      run(game, 7.1);
      return partyLanding(game.world, foes(game)[0]!.id);
    };
    const seeds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const first = seeds.map(landingFor);
    expect(seeds.map(landingFor)).toEqual(first);
    expect(new Set(first).size).toBe(2);
  });

  it('sends nothing from a cleared lair', () => {
    const { game, w, spawned } = setup('meadowham', WINTER);
    w.lairs[0]!.cleared = true;
    run(game, SEASON_SECONDS);
    expect(spawned).toHaveLength(0);
  });

  /** Which of `lairs` each party of `kind` came from (one entry per party of `size`). */
  const cameFrom = (
    spawned: { kind: FoeKind; x: number; y: number }[],
    kind: FoeKind,
    size: number,
    lairs: { tx: number; ty: number }[],
  ): number[] =>
    spawned
      .filter((s) => s.kind === kind)
      .filter((_, i) => i % size === 0)
      .map((s) =>
        lairs.findIndex((d) => tileAtPx(s.x, s.y) === tileAtPx(tileCx(d.tx), tileCy(d.ty))),
      );

  it('two dens send their packs turn about, and the one left sends them all', () => {
    // Year 1: autumn and winter, two packs of two in each.
    const { game, w, spawned } = setup('holloway', SEASON_SECONDS * 2);
    const dens = w.lairs.filter((l) => l.kind === 'den');
    expect(dens).toHaveLength(2);
    const wolves = rule('holloway', 'wolf');
    expect(wolves.seasons).toEqual([2, 3]);
    expect(partySize(wolves, 1)).toBe(2);
    run(game, SEASON_SECONDS * 2 - 0.1);
    expect(cameFrom(spawned, 'wolf', 2, dens)).toEqual([0, 1, 0, 1]);
    for (const f of foes(game)) expect(dens.map((d) => d.id)).toContain(f.lairId);
    // One den cleared: every pack of the next year from the other.
    dens[0]!.cleared = true;
    spawned.length = 0;
    w.foes.clear();
    w.run.time = YEAR_SECONDS + SEASON_SECONDS * 2;
    run(game, SEASON_SECONDS * 2 - 0.1);
    expect(cameFrom(spawned, 'wolf', 3, dens)).toEqual([1, 1, 1, 1]);
    // Both cleared: nothing.
    dens[1]!.cleared = true;
    spawned.length = 0;
    w.foes.clear();
    w.run.time = YEAR_SECONDS * 2 + SEASON_SECONDS * 2;
    run(game, SEASON_SECONDS * 2 - 0.1);
    expect(spawned.filter((s) => s.kind === 'wolf')).toHaveLength(0);
  });

  it('an ettin comes from each of two caves in turn', () => {
    const { game, w, spawned } = setup('grimsdyke', YEAR_SECONDS + SEASON_SECONDS * 2);
    const caves = w.lairs.filter((l) => l.kind === 'cave');
    expect(caves).toHaveLength(2);
    run(game, SEASON_SECONDS - 0.1);
    expect(cameFrom(spawned, 'ettin', 1, caves)).toEqual([0, 1]);
    // The next autumn starts where the last left off, and a cleared cave is passed over.
    caves[0]!.cleared = true;
    spawned.length = 0;
    w.foes.clear();
    w.run.time = YEAR_SECONDS * 2 + SEASON_SECONDS * 2;
    run(game, SEASON_SECONDS - 0.1);
    expect(cameFrom(spawned, 'ettin', 1, caves)).toEqual([1, 1]);
  });

  it('where the shire has no cave, the ettin walks in over the edge', () => {
    const { game, w, spawned } = setup('holloway', YEAR_SECONDS * 2 + SEASON_SECONDS * 2);
    expect(w.lairs.some((l) => l.kind === 'cave')).toBe(false);
    run(game, SEASON_SECONDS - 0.1);
    const ettins = spawned.filter((s) => s.kind === 'ettin');
    expect(ettins).toHaveLength(1);
    const plot = tileAtPx(ettins[0]!.x, ettins[0]!.y);
    expect(plot % 10 === 0 || plot % 10 === 9 || plot < 10 || plot >= 110).toBe(true);
  });

  it('sends nothing once the terror has arrived, and does not save parties up', () => {
    const { game, w, spawned } = setup('meadowham', WINTER);
    w.terror.arrived = true;
    run(game, 10);
    expect(spawned).toHaveLength(0);
    w.terror.arrived = false;
    run(game, 1.9);
    expect(spawned).toHaveLength(0);
    run(game, 0.2);
    expect(spawned).toHaveLength(2);
  });

  it('wolves come out of the forest edge where the shire has no den', () => {
    const { game, w, spawned } = setup('meadowham', WINTER);
    const den = w.lairs[0]!;
    w.map.lair.fill(null);
    w.lairs.length = 0;
    run(game, 4.1);
    expect(spawned).toHaveLength(2);
    const plot = tileAtPx(spawned[0]!.x, spawned[0]!.y);
    expect(w.map.terrain[plot]).toBe('forest');
    expect(plot % 10 === 0 || plot % 10 === 9 || plot < 10 || plot >= 110).toBe(true);
    expect(foes(game)[0]!.lairId).toBe(0);
    expect(den.cleared).toBe(false);
  });

  it('a reign joined mid-season skips the parties already due', () => {
    const { game, spawned } = setup('meadowham', WINTER + 10);
    run(game, 1.9);
    expect(spawned).toHaveLength(0);
    run(game, 0.2);
    expect(spawned).toHaveLength(2);
  });

  it('a skipped spawn on a full pool is not an error', () => {
    const { game, w, spawned } = setup('meadowham', WINTER);
    while (w.foes.spawn()) {
      // fill the pool
    }
    const dropped = w.foes.droppedSpawns;
    run(game, 4.1);
    expect(spawned).toHaveLength(0);
    expect(w.foes.droppedSpawns).toBeGreaterThan(dropped);
  });
});
