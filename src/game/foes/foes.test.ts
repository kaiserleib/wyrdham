import { describe, expect, it } from 'vitest';
import { SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { FOE_RULES, FOES } from '../../content/foes';
import { HEROES } from '../../content/heroes';
import { damageFoe } from '../../sim/combat';
import { tileAtPx, tileCx, tileCy, tileIndex } from '../../sim/grid';
import type {
  Building,
  BuildingKind,
  Foe,
  HeirloomId,
  Hero,
  HeroKind,
  ShireId,
} from '../../sim/types';
import { placeBuilding, removeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { skipErrands } from '../errands';
import { createGame, createHeadlessGame, type Game } from '../game';
import { startRun } from '../rules';
import {
  foesModule,
  joinParty,
  nearestBuilding,
  newParty,
  partyLanding,
  setRelentless,
  spawnFoe,
} from './index';
import { buildingCx, doorY } from './targets';

const DT = 1 / 60;
const WINTER = SEASON_SECONDS * 3;

/** The calendar and the foes only: nothing staffs, mends, eats or fights back by itself. */
function setup(shire: ShireId, startT = 0, heirlooms: HeirloomId[] = []) {
  const game = createGame({
    seed: 'foes',
    shire,
    heirlooms,
    modules: [calendarModule, foesModule],
  });
  const w = game.world;
  w.run.time = startT;
  const log: string[] = [];
  w.events.on('foeStruck', (e) => log.push(`${e.kind} ${e.what} ${e.tx},${e.ty}`));
  w.events.on('foeFled', (e) => log.push(`${e.kind} fled with ${e.loot}`));
  w.events.on('foeDied', (e) => log.push(`${e.kind} died`));
  w.events.on('heroDied', () => log.push('hero died'));
  w.events.on('buildingDestroyed', (e) => log.push(`${e.kind} destroyed`));
  w.events.on('sfx', (e) => log.push(`sfx ${e.id}`));
  game.step(DT);
  return { game, w, log };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

/** Steps until `done()`; fails after `limit` seconds. Returns the seconds it took. */
function until(game: Game, done: () => boolean, limit = 60): number {
  let ticks = 0;
  while (!done()) {
    if (ticks++ > limit / DT) throw new Error('never happened');
    game.step(DT);
  }
  return ticks * DT;
}

/** A finished building, staffed as if the works module had been by. */
function put(w: World, kind: BuildingKind, tx: number, ty: number): Building {
  const b = placeBuilding(w, kind, tx, ty);
  b.staff = 2;
  return b;
}

function hero(w: World, kind: HeroKind, x: number, y: number): Hero {
  const h = w.heroes.spawn() as Hero;
  const def = HEROES[kind];
  Object.assign(h, {
    id: w.nextId(),
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    r: def.r,
    kind,
    name: 'Test',
    level: 1,
    xp: 0,
    kills: 0,
    hp: def.hp,
    maxHp: def.hp,
    state: 'idle',
    stateT: 0,
    targetFoe: 0,
    targetLair: 0,
    homeTile: 0,
    attackT: 0,
    flashT: 0,
    facing: 1,
    lifeT: 0,
    t: 0,
  });
  return h;
}

function fromLair(w: World, kind: 'wolf' | 'wight' | 'ettin'): Foe {
  const lair = w.lairs.find(
    (l) => l.kind === { wolf: 'den', wight: 'barrow', ettin: 'cave' }[kind],
  )!;
  return spawnFoe(w, kind, tileCx(lair.tx), tileCy(lair.ty), lair.id) as Foe;
}

function landing(w: World, i = 0): { x: number; y: number; tile: number } {
  const tile = w.map.landings[i]!;
  return { tile, x: tileCx(tile % 10), y: tileCy(Math.floor(tile / 10)) };
}

const dist = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

/** A foe at a building stands in front of it: just below its plot, a few px either side of its middle. */
function expectAtDoor(f: Foe, b: Building): void {
  expect(Math.abs(f.x - buildingCx(b))).toBeLessThanOrEqual(5);
  expect(f.y).toBeGreaterThanOrEqual(doorY(b));
  expect(f.y).toBeLessThanOrEqual(doorY(b) + 3);
  // Below the plot's bottom edge, so the town view draws it in front.
  expect(tileAtPx(f.x, f.y)).toBe(tileIndex(b.tx, b.ty + (b.kind === 'hall' ? 2 : 1)));
}

describe('spawnFoe', () => {
  it('fills every field of a recycled foe and says so', () => {
    const { w } = setup('meadowham');
    const seen: number[] = [];
    w.events.on('foeSpawned', (e) => seen.push(e.id));
    const stale = w.foes.spawn()!;
    Object.assign(stale, { hp: -3, loot: 9, state: 'flee', targetHero: 5, flashT: 1, t: 44 });
    w.foes.clear();
    const f = spawnFoe(w, 'ettin', 50, 60, 7)!;
    expect(f).toBe(stale);
    expect(f).toMatchObject({
      active: true,
      kind: 'ettin',
      x: 50,
      y: 60,
      prevX: 50,
      prevY: 60,
      vx: 0,
      vy: 0,
      r: FOES.ettin.r,
      hp: FOES.ettin.hp,
      maxHp: FOES.ettin.hp,
      state: 'approach',
      stateT: 0,
      targetTile: -1,
      targetHero: 0,
      attackT: 0,
      lairId: 7,
      loot: 0,
      flashT: 0,
      facing: 1,
      t: 0,
    });
    expect(seen).toEqual([f.id]);
    expect(partyLanding(w, f.id)).toBe(-1);
  });

  it('returns null when the pool is full', () => {
    const { w } = setup('meadowham');
    while (w.foes.spawn()) {
      // fill the pool
    }
    expect(spawnFoe(w, 'wolf', 0, 0, 0)).toBeNull();
  });

  it('leaves terror kinds to the terrors module', () => {
    const { game, w } = setup('meadowham');
    put(w, 'farm', 3, 2);
    const g = spawnFoe(w, 'greyback', 36, 66, 0)!;
    run(game, 2);
    expect(g).toMatchObject({ x: 36, y: 66, t: 0, state: 'approach' });
  });
});

describe('nearestBuilding', () => {
  it('finds the nearest building, with or without a filter', () => {
    const { w } = setup('meadowham');
    const hall = w.buildings[0]!;
    expect(nearestBuilding(w, 0, 0)).toBe(hall);
    const cot = put(w, 'cot', 0, 3);
    const farm = put(w, 'farm', 8, 10);
    expect(nearestBuilding(w, 0, 0)).toBe(cot);
    expect(nearestBuilding(w, 0, 0, (b) => b.kind === 'farm')).toBe(farm);
    expect(nearestBuilding(w, 0, 0, (b) => b.kind === 'well')).toBeNull();
  });

  it('breaks a dead heat with the world rng, the same way for the same seed', () => {
    const pick = () => {
      const { w } = setup('meadowham');
      put(w, 'cot', 0, 9);
      put(w, 'cot', 2, 9);
      return nearestBuilding(w, tileCx(1), tileCy(9), (b) => b.kind === 'cot')!.tx;
    };
    expect([0, 2]).toContain(pick());
    expect(pick()).toBe(pick());
  });
});

describe('wolves', () => {
  it('steals food, scares the workers off, and goes home at spring', () => {
    const { steal } = FOE_RULES.wolf;
    const { game, w, log } = setup('meadowham', WINTER + 5);
    const farm = put(w, 'farm', 3, 2);
    w.town.food = 40;
    const wolf = fromLair(w, 'wolf');
    const den = { x: wolf.x, y: wolf.y };

    const walked = until(game, () => wolf.state === 'act');
    expect(walked).toBeGreaterThan(1);
    expect(walked).toBeLessThan(2);
    expect(wolf.targetTile).toBe(tileIndex(3, 2));
    expectAtDoor(wolf, farm);
    expect(farm.scaredT).toBe(0);

    run(game, FOE_RULES.wolf.harrySeconds - 0.1);
    expect(w.town.food).toBe(40);
    run(game, 0.2);
    expect(w.town.food).toBe(40 - steal);
    expect(wolf.loot).toBe(steal);
    expect(farm.scaredT).toBe(FOE_RULES.wolf.scareSeconds);
    expect(w.town.fear).toBe(FOES.wolf.fear);
    expect(log).toEqual(['wolf steal 3,2']);

    // Nothing else is working, so it waits where it is until the season turns.
    run(game, 1);
    expect(wolf.state).toBe('approach');
    expectAtDoor(wolf, farm);
    until(game, () => w.cal.season === 0);
    run(game, 0.1);
    expect(wolf.state).toBe('flee');
    until(game, () => !wolf.active);
    expect(dist(wolf, den.x, den.y)).toBe(0);
    expect(log).toEqual(['wolf steal 3,2', `wolf fled with ${steal}`]);
    expect(w.foes.count).toBe(0);
  });

  it('takes only what food there is, then goes on to the next working building', () => {
    const { game, w, log } = setup('meadowham', WINTER);
    put(w, 'woodcutter', 3, 1);
    put(w, 'fisher', 5, 2);
    put(w, 'cot', 2, 2);
    w.town.food = 3;
    const wolf = fromLair(w, 'wolf');
    until(game, () => log.length === 2);
    expect(log).toEqual(['wolf steal 3,1', 'wolf steal 5,2']);
    expect(w.town.food).toBe(0);
    expect(wolf.loot).toBe(3);
    expect(w.town.fear).toBe(2);
  });

  it('ignores buildings nobody is working', () => {
    const { game, w } = setup('meadowham', WINTER);
    put(w, 'farm', 3, 2).staff = 0;
    put(w, 'farm', 1, 6).buildT = 2;
    put(w, 'well', 2, 2);
    const wolf = fromLair(w, 'wolf');
    run(game, 3);
    expect(wolf.targetTile).toBe(-1);
    expect(dist(wolf, wolf.prevX, wolf.prevY)).toBe(0);
  });

  it('moves in a straight line at its speed and faces the way it goes', () => {
    const { game, w } = setup('meadowham', WINTER);
    put(w, 'farm', 8, 1);
    const wolf = fromLair(w, 'wolf');
    const x0 = wolf.x;
    const y0 = wolf.y;
    run(game, 1);
    expect(dist(wolf, x0, y0)).toBeCloseTo(FOES.wolf.speed, 0);
    expect(Math.hypot(wolf.vx, wolf.vy)).toBeCloseTo(FOES.wolf.speed, 5);
    expect(wolf.facing).toBe(1);
    expect(dist(wolf, wolf.prevX, wolf.prevY)).toBeCloseTo(FOES.wolf.speed * DT, 5);
    expect(wolf.t).toBeCloseTo(1, 1);
  });

  it('a relentless wolf stays when the winter ends', () => {
    const { game, w } = setup('meadowham', WINTER + 14);
    const stays = fromLair(w, 'wolf');
    const goes = fromLair(w, 'wolf');
    setRelentless(w, stays);
    run(game, 3);
    expect(w.cal.season).toBe(0);
    expect(stays.active).toBe(true);
    expect(goes.active).toBe(false);
  });
});

describe('wights', () => {
  // Barrowdown: the barrow is at (7,5), the hall at (2..3, 6..7).
  it('haunts an unwarded house and goes back under the hill', () => {
    const { game, w, log } = setup('barrowdown', YEAR_SECONDS);
    const cot = put(w, 'cot', 5, 5);
    put(w, 'farm', 6, 5);
    const wight = fromLair(w, 'wight');
    const barrow = { x: wight.x, y: wight.y };

    until(game, () => wight.state === 'act');
    expect(log).toEqual(['sfx wight']);
    expect(wight.targetTile).toBe(tileIndex(5, 5));
    run(game, FOE_RULES.wight.hauntSeconds - 0.1);
    expect(cot.hauntT).toBe(0);
    run(game, 0.2);
    expect(cot.hauntT).toBe(FOE_RULES.wight.hauntedFor);
    expect(w.town.fear).toBe(FOES.wight.fear);
    expect(wight.state).toBe('flee');

    const back = until(game, () => !wight.active);
    // Home at 1.3 times its walking speed.
    expect(back).toBeLessThan(48 / FOES.wight.speed / 1.2);
    expect(dist(wight, barrow.x, barrow.y)).toBe(0);
    expect(log).toEqual(['sfx wight', 'wight haunt 5,5', 'wight fled with 0']);
  });

  it('will not go for a house under a minster, and fades with nowhere to go', () => {
    const { game, w, log } = setup('barrowdown', YEAR_SECONDS);
    put(w, 'minster', 1, 4);
    const warded = put(w, 'cot', 4, 5);
    const wight = fromLair(w, 'wight');
    run(game, FOE_RULES.wight.fadeSeconds - 0.2);
    expect(wight.active).toBe(true);
    expect(wight.targetTile).toBe(-1);
    expect(dist(wight, wight.prevX, wight.prevY)).toBe(0);
    run(game, 0.4);
    expect(wight.active).toBe(false);
    expect(warded.hauntT).toBe(0);
    expect(log).toEqual(['wight fled with 0']);
  });

  it('passes a warded house by for one further off', () => {
    const { game, w, log } = setup('barrowdown', YEAR_SECONDS);
    put(w, 'minster', 1, 4);
    put(w, 'cot', 4, 5);
    const open = put(w, 'cot', 9, 9);
    fromLair(w, 'wight');
    until(game, () => open.hauntT > 0);
    expect(log).toContain('wight haunt 9,9');
  });

  it('prefers a house that is not haunted already', () => {
    const { game, w } = setup('barrowdown', YEAR_SECONDS);
    put(w, 'cot', 6, 5).hauntT = 15;
    put(w, 'cot', 5, 3);
    const wight = fromLair(w, 'wight');
    run(game, 0.1);
    expect(wight.targetTile).toBe(tileIndex(5, 3));
  });

  it('is turned by a minster that starts working over it', () => {
    const { game, w, log } = setup('barrowdown', YEAR_SECONDS);
    const minster = put(w, 'minster', 4, 3);
    minster.staff = 0;
    const cot = put(w, 'cot', 5, 5);
    const wight = fromLair(w, 'wight');
    until(game, () => wight.state === 'act');
    run(game, 2);
    minster.staff = 1;
    run(game, 0.1);
    expect(wight.state).toBe('flee');
    expect(log).toEqual(['sfx wight', 'sfx bell']);
    until(game, () => !wight.active);
    expect(cot.hauntT).toBe(0);
    expect(w.town.fear).toBe(0);
    expect(log.at(-1)).toBe('wight fled with 0');
  });

  it('picks again when a ward comes up over the house it is heading for', () => {
    const { game, w } = setup('barrowdown', YEAR_SECONDS);
    // Covers (4,9) but not the barrow or the road to it.
    const minster = put(w, 'minster', 1, 11);
    minster.staff = 0;
    put(w, 'cot', 4, 9);
    const far = put(w, 'cot', 9, 11);
    const wight = fromLair(w, 'wight');
    run(game, 1);
    expect(wight.targetTile).toBe(tileIndex(4, 9));
    minster.staff = 1;
    run(game, 1);
    expect(wight.state).toBe('approach');
    expect(wight.targetTile).toBe(tileIndex(far.tx, far.ty));
  });

  it("the Bell widens the ward, and the monks' bane ends it", () => {
    const plain = setup('barrowdown', YEAR_SECONDS);
    put(plain.w, 'minster', 1, 5);
    put(plain.w, 'cot', 5, 5);
    const a = fromLair(plain.w, 'wight');
    run(plain.game, 1);
    expect(a.targetTile).toBe(tileIndex(5, 5));

    const bell = setup('barrowdown', YEAR_SECONDS, ['bell']);
    put(bell.w, 'minster', 1, 5);
    put(bell.w, 'cot', 5, 5);
    const b = fromLair(bell.w, 'wight');
    run(bell.game, 1);
    expect(b.targetTile).toBe(-1);

    bell.w.town.favor.monks = 20;
    run(bell.game, 1);
    expect(b.targetTile).toBe(tileIndex(5, 5));
  });
});

describe('raiders', () => {
  // Saltmere: landings at (2,10) and (8,10); the hall at (3..4, 5..6).
  it('wrecks a cot, takes its loot in silver and rows away with it', () => {
    const { game, w, log } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    const { loot } = FOE_RULES.raider;
    const cot = put(w, 'cot', 2, 8);
    w.town.silver = 40;
    const at = landing(w);
    const raider = spawnFoe(w, 'raider', at.x, at.y, 0)!;
    expect(partyLanding(w, raider.id)).toBe(at.tile);

    until(game, () => raider.state === 'act');
    expect(raider.targetTile).toBe(tileIndex(2, 8));
    expectAtDoor(raider, cot);
    run(game, 0.6);
    expect(cot.hp).toBe(cot.maxHp - FOES.raider.dmg);
    expect(cot.sinceHit).toBe(0);
    until(game, () => raider.state === 'flee');
    expect(w.buildings).not.toContain(cot);
    expect(w.town.silver).toBe(40 - loot);
    expect(raider.loot).toBe(loot);
    expect(w.town.fear).toBe(FOES.raider.fear);
    until(game, () => !raider.active);
    expect(dist(raider, at.x, at.y)).toBe(0);
    expect(log).toEqual(['cot destroyed', 'raider loot 2,8', `raider fled with ${loot}`]);
    // The silver is gone.
    expect(w.town.silver).toBe(40 - loot);
  });

  it('takes what it can at the hall after a while without wrecking it', () => {
    const { game, w, log } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    const { loot, lootSeconds, hallDmgMul } = FOE_RULES.raider;
    const hall = w.buildings[0]!;
    // Less than a raider's full loot: it takes the whole coins and leaves the clippings.
    w.town.silver = loot - 0.5;
    const at = landing(w);
    const raider = spawnFoe(w, 'raider', at.x, at.y, 0)!;
    until(game, () => raider.state === 'act');
    run(game, FOE_RULES.raider.lootSeconds - 0.1);
    expect(raider.loot).toBe(0);
    run(game, 0.2);
    expect(raider.loot).toBe(loot - 1);
    expect(w.town.silver).toBe(0.5);
    // Its blows on the hall are softened: sea-wolves come for the silver, not the roof.
    const blows = Math.round(lootSeconds / FOES.raider.attackEvery);
    expect(hall.maxHp - hall.hp).toBeCloseTo(blows * FOES.raider.dmg * hallDmgMul, 5);
    expect(hallDmgMul).toBeLessThan(1);
    expect(log).toEqual(['raider loot 3,5']);
    expect(raider.state).toBe('flee');
  });

  it('goes home after its time ashore', () => {
    const { game, w, log } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    removeBuilding(w, w.buildings[0]!);
    const at = landing(w, 1);
    const raider = spawnFoe(w, 'raider', at.x, at.y, 0)!;
    run(game, FOE_RULES.raider.ashoreSeconds - 0.1);
    expect(raider.active).toBe(true);
    run(game, 0.2);
    expect(raider.active).toBe(false);
    expect(log).toEqual(['raider fled with 0']);
  });

  it('the party leaves once half of it is dead, and a dead raider drops its loot', () => {
    const { game, w, log } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    w.god = true;
    w.town.silver = 100;
    const at = landing(w);
    const party = newParty(w);
    const four = [0, 1, 2, 3].map((i) => {
      const f = spawnFoe(w, 'raider', at.x + i * 3, at.y, 0)!;
      joinParty(w, f, party);
      return f;
    });
    const loner = spawnFoe(w, 'raider', at.x, at.y + 4, 0)!;
    run(game, 3);
    damageFoe(w, four[0]!, 999, 0);
    run(game, 0.1);
    expect(four.slice(1).every((f) => f.state !== 'flee')).toBe(true);

    four[1]!.loot = 15;
    w.town.silver = 85;
    damageFoe(w, four[1]!, 999, 0);
    expect(w.town.silver).toBe(100);
    run(game, 0.1);
    expect(four[2]!.state).toBe('flee');
    expect(four[3]!.state).toBe('flee');
    expect(loner.state).not.toBe('flee');
    until(game, () => !four[3]!.active && !four[2]!.active);
    expect(log.filter((l) => l === 'raider fled with 0')).toHaveLength(2);
  });

  it('the geld sends every raider home and the hoard gets its silver back', () => {
    const { game, w, log } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    const { loot } = FOE_RULES.raider;
    put(w, 'cot', 2, 8);
    w.town.silver = 40;
    const at = landing(w);
    const looter = spawnFoe(w, 'raider', at.x, at.y, 0)!;
    until(game, () => looter.loot > 0);
    const late = spawnFoe(w, 'raider', at.x, at.y, 0)!;
    const crew = spawnFoe(w, 'raider', at.x + 4, at.y, 0)!;
    setRelentless(w, crew);
    const wolf = spawnFoe(w, 'wolf', 30, 60, 0)!;
    run(game, 1);
    expect(w.town.silver).toBe(40 - loot);

    w.events.emit('doomProclaimed', { id: 'feast' });
    expect(late.state).toBe('approach');
    w.events.emit('doomProclaimed', { id: 'geld' });
    expect(w.town.silver).toBe(40);
    expect(looter.loot).toBe(0);
    expect(late.state).toBe('flee');
    expect(crew.state).not.toBe('flee');
    expect(wolf.state).not.toBe('flee');
    until(game, () => !looter.active && !late.active);
    expect(log.filter((l) => l.startsWith('raider fled'))).toEqual([
      'raider fled with 0',
      'raider fled with 0',
    ]);
    // The crew of a terror outstays the time ashore too, and strikes again and again,
    // but it came to burn, not to carry: it takes no silver.
    const before = log.filter((l) => l.startsWith('raider loot')).length;
    run(game, FOE_RULES.raider.ashoreSeconds);
    expect(crew.active).toBe(true);
    expect(log.filter((l) => l.startsWith('raider loot')).length).toBeGreaterThan(before + 1);
    expect(crew.loot).toBe(0);
    expect(w.town.silver).toBe(40);
  });
});

describe('ettins', () => {
  // Ettinmoor: the cave is at (3,0), the hall at (4..5, 6..7).
  it('wrecks the costliest building, not the nearest, and wanders home', () => {
    const { game, w, log } = setup('ettinmoor', YEAR_SECONDS);
    put(w, 'cot', 3, 2);
    const minster = put(w, 'minster', 7, 4);
    put(w, 'alehouse', 2, 4);
    const ettin = fromLair(w, 'ettin');
    const cave = { x: ettin.x, y: ettin.y };
    run(game, 0.1);
    expect(ettin.targetTile).toBe(tileIndex(7, 4));
    until(game, () => ettin.state === 'act');
    // 60 hp at 15 a blow: the fourth blow, 0.75 + 3 × 1.5 s in.
    const smashing = until(game, () => ettin.state === 'flee');
    expect(smashing).toBeCloseTo(5.25, 0);
    expect(w.buildings).not.toContain(minster);
    expect(w.town.fear).toBe(FOES.ettin.fear);
    until(game, () => !ettin.active, 120);
    expect(dist(ettin, cave.x, cave.y)).toBe(0);
    expect(log).toEqual(['minster destroyed', 'ettin smash 7,4', 'ettin fled with 0']);
    expect(w.buildings.map((b) => b.kind)).toEqual(['hall', 'cot', 'alehouse']);
  });

  it('picks again if its mark is razed, never takes the hall, and goes home with nothing else standing', () => {
    const { game, w, log } = setup('ettinmoor', YEAR_SECONDS);
    const hall = w.buildings[0]!;
    const cot = put(w, 'cot', 3, 2);
    const other = put(w, 'cot', 7, 4);
    const ettin = fromLair(w, 'ettin');
    run(game, 0.1);
    expect(ettin.targetTile).toBe(tileIndex(3, 2));
    removeBuilding(w, cot);
    run(game, 0.6);
    expect(ettin.targetTile).toBe(tileIndex(7, 4));
    // Only the hall is left: that is the terror's to take. It looks about, then goes home.
    removeBuilding(w, other);
    run(game, 0.6);
    expect(ettin.targetTile).toBe(-1);
    run(game, FOE_RULES.ettin.waitSeconds - 1);
    expect(ettin.state).toBe('approach');
    expect(dist(ettin, ettin.prevX, ettin.prevY)).toBe(0);
    run(game, 1);
    expect(ettin.state).toBe('flee');
    until(game, () => !ettin.active, 120);
    expect(log).toEqual(['ettin fled with 0']);
    expect(hall.hp).toBe(hall.maxHp);
    expect(w.town.fear).toBe(0);
  });
});

describe('fighting heroes', () => {
  it('turns on a hero beside it and goes back to its business when the hero dies', () => {
    const { game, w, log } = setup('meadowham', WINTER);
    put(w, 'farm', 3, 2);
    const wolf = fromLair(w, 'wolf');
    const h = hero(w, 'huscarl', wolf.x + 10, wolf.y);
    h.hp = 3;
    run(game, 0.1);
    expect(wolf.state).toBe('fight');
    expect(wolf.targetHero).toBe(h.id);
    expect(wolf.facing).toBe(1);
    // Stands and fights: no walking toward the farm.
    expect(dist(wolf, wolf.prevX, wolf.prevY)).toBe(0);
    run(game, FOES.wolf.attackEvery / 2);
    expect(h.hp).toBe(1);
    expect(h.flashT).toBeGreaterThan(0);
    run(game, FOES.wolf.attackEvery);
    expect(h.active).toBe(false);
    expect(log).toEqual(['hero died']);
    run(game, 0.1);
    expect(wolf.state).toBe('approach');
    expect(wolf.targetHero).toBe(0);
    expect(wolf.targetTile).toBe(tileIndex(3, 2));
    until(game, () => log.includes('wolf steal 3,2'));
  });

  it('follows the hero it is fighting, and lets one go who walks off', () => {
    const { game, w } = setup('meadowham', WINTER);
    const wolf = fromLair(w, 'wolf');
    const h = hero(w, 'huscarl', wolf.x + 10, wolf.y);
    run(game, 0.1);
    expect(wolf.state).toBe('fight');
    h.x += 30;
    h.targetFoe = wolf.id;
    const x0 = wolf.x;
    run(game, 0.5);
    expect(wolf.x - x0).toBeCloseTo(FOES.wolf.speed * 0.5, 0);
    expect(wolf.state).toBe('fight');
    // Out of reach and no longer after it.
    h.x += 200;
    h.targetFoe = 0;
    run(game, 0.1);
    expect(wolf.state).toBe('approach');
    expect(wolf.targetHero).toBe(0);
  });

  it('a wolf goes for the hunter shooting it; a raider keeps to its business', () => {
    const { game, w } = setup('saltmere', YEAR_SECONDS + SEASON_SECONDS);
    const wolf = spawnFoe(w, 'wolf', 40, 200, 0)!;
    const raider = spawnFoe(w, 'raider', 40, 220, 0)!;
    const hunter = hero(w, 'hunter', 95, 210);
    run(game, 0.2);
    expect(wolf.state).toBe('approach');

    hunter.targetFoe = wolf.id;
    damageFoe(w, wolf, 1, hunter.id);
    run(game, 0.1);
    expect(wolf.state).toBe('fight');
    expect(wolf.targetHero).toBe(hunter.id);
    expect(wolf.flashT).toBeLessThan(0.1);
    until(game, () => hunter.hp < hunter.maxHp, 5);
    expect(dist(wolf, hunter.x, hunter.y)).toBeLessThanOrEqual(FOE_RULES.meleePx);

    hunter.targetFoe = raider.id;
    damageFoe(w, raider, 1, hunter.id);
    run(game, 0.1);
    expect(raider.state).not.toBe('fight');
  });

  it('a fleeing foe does not stop to fight', () => {
    const { game, w } = setup('meadowham', WINTER + 14.5);
    const wolf = spawnFoe(w, 'wolf', 120, 200, 0)!;
    put(w, 'farm', 8, 10);
    run(game, 1);
    expect(wolf.state).toBe('flee');
    hero(w, 'huscarl', wolf.x + 5, wolf.y);
    run(game, 0.2);
    expect(wolf.state).toBe('flee');
  });
});

describe('the whole game', () => {
  function reign(shire: ShireId, seed: string, startT: number) {
    const game = createHeadlessGame({ seed, shire });
    // No errand holds the calendar or keeps a building back.
    skipErrands(game.world);
    // The clock alone: a skip through `startRun` would have a bot build a town on the way.
    game.world.run.time = startT;
    startRun(game.world);
    return game;
  }

  it('a Meadowham winter: wolves from the den every 8 s, and the food goes', () => {
    const game = reign('meadowham', 'winter', WINTER - 1);
    const w = game.world;
    put(w, 'farm', 3, 2);
    put(w, 'fisher', 5, 2);
    w.town.food = 200;
    const den = w.lairs[0]!;
    const arrivals: number[] = [];
    let stolen = 0;
    let thefts = 0;
    let fear = 0;
    w.events.on('foeSpawned', (e) => {
      expect(e.kind).toBe('wolf');
      expect(tileAtPx(e.x, e.y)).toBe(tileIndex(den.tx, den.ty));
      arrivals.push(Math.round((w.run.time - WINTER) * 10) / 10);
    });
    w.events.on('foeStruck', (e) => {
      if (e.what !== 'steal') return;
      stolen += FOE_RULES.wolf.steal;
      thefts++;
      fear = w.town.fear;
    });
    w.events.on('foeFled', (e) => {
      stolen -= e.loot;
    });
    run(game, 1 + SEASON_SECONDS + 6);
    expect(arrivals).toEqual([4, 4, 12, 12]);
    // Every sack stolen left with a wolf.
    expect(stolen).toBe(0);
    const eaten = w.town.folk * 0.1 * (SEASON_SECONDS + 7) + 1;
    expect(thefts).toBeGreaterThanOrEqual(2);
    expect(w.town.food).toBeLessThan(200 - thefts * FOE_RULES.wolf.steal);
    expect(w.town.food).toBeGreaterThan(200 - thefts * FOE_RULES.wolf.steal - eaten);
    expect(fear).toBeGreaterThan(0);
    expect(w.foes.count).toBe(0);
  });

  it('is deterministic: the same seed gives the same foes in the same places after 60 s', () => {
    const play = (seed: string) => {
      // Ends ten seconds into the second winter, with wolves and a wight out.
      const game = reign('wyrmfell', seed, YEAR_SECONDS - 5);
      const w = game.world;
      put(w, 'cot', 3, 3);
      put(w, 'cot', 6, 3);
      put(w, 'farm', 2, 4);
      put(w, 'farm', 2, 6);
      put(w, 'market', 7, 5);
      w.town.silver = 200;
      // The autumn petition would freeze the clock: answer it at once.
      for (let i = 0; i < 60 * 60; i++) {
        if (w.moot.pending !== null) w.commands.push({ type: 'petition', choice: 1 });
        if (w.moot.oathOffer !== null) w.commands.push({ type: 'oath', choice: -1 });
        game.step(1 / 60);
      }
      const foes = w.foes.items.slice(0, w.foes.count).map((f) => [f.kind, f.state, f.x, f.y]);
      return JSON.stringify([foes, w.town.food, w.town.silver, w.buildings.length]);
    };
    const a = play('same');
    expect(play('same')).toBe(a);
    expect(a).toContain('wolf');
    expect(a).toContain('wight');
  });

  it('never overflows the foes pool in a 300 s Wyrmfell reign', () => {
    for (const god of [false, true]) {
      const game = reign('wyrmfell', 'pool', 0);
      const w = game.world;
      w.god = god;
      put(w, 'farm', 2, 4);
      put(w, 'cot', 3, 3);
      let peak = 0;
      let spawned = 0;
      w.events.on('foeSpawned', () => spawned++);
      for (let i = 0; i < 310 / DT && w.phase === 'play'; i++) {
        // The spring moot would hold the clock: swear nothing at once.
        if (w.moot.oathOffer !== null) w.commands.push({ type: 'oath', choice: -1 });
        game.step(DT);
        peak = Math.max(peak, w.foes.count);
      }
      expect(spawned).toBeGreaterThan(30);
      expect(w.foes.droppedSpawns).toBe(0);
      expect(peak).toBeLessThan(w.foes.capacity);
    }
  });
});
