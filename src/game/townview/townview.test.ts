import { describe, expect, it } from 'vitest';
import '../../art';
import { BUILD_SECONDS } from '../../content/buildings';
import { FOES } from '../../content/foes';
import { HEROES } from '../../content/heroes';
import type { Renderer } from '../../gfx/renderer';
import { hasSprite } from '../../gfx/sprite';
import { damageBuilding } from '../../sim/combat';
import { tileCx, tileIndex } from '../../sim/grid';
import {
  BUILDING_KINDS,
  FOE_KINDS,
  HERO_KINDS,
  LAIR_KINDS,
  MAP_H,
  MAP_W,
  MAP_X,
  MAP_Y,
  TILE,
  type Building,
  type Foe,
  type FoeKind,
  type Hero,
  type HeroKind,
  type Season,
} from '../../sim/types';
import { createWorld, placeBuilding, type World } from '../../sim/world';
import { createGame, type Game } from '../game';
import { landModule } from '../land';
import { viewOf } from '../view';
import { D_BUILDING, D_FOE, D_HERO, createDrawList, pushSorted } from './drawlist';
import { FOLK_CAP, FOLK_SPEED, FYRD_HURRY } from './folk';
import {
  AIR_LIFT,
  D_BOAT,
  D_LAIR,
  D_RUBBLE,
  HIT_SECONDS,
  PERCH_LIFT,
  RUBBLE_SECONDS,
  buildDrawList,
  buildingFrame,
  buildingSprite,
  fireCount,
  foeSprite,
  folkWanted,
  heroSprite,
  lairSprite,
  pickAt,
  previewTouches,
  showsSmoke,
  showsZzz,
  townviewModule,
  walkerCount,
} from './index';

const DT = 1 / 60;
const SEASONS: readonly Season[] = [0, 1, 2, 3];

function foot(ty: number): number {
  return MAP_Y + (ty + 1) * TILE;
}

function spawnFoe(w: World, kind: FoeKind, x: number, y: number, patch: Partial<Foe> = {}): Foe {
  const f = w.foes.spawn()!;
  const def = FOES[kind];
  Object.assign(f, {
    id: w.nextId(),
    kind,
    x,
    y,
    prevX: x,
    prevY: y,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    state: 'approach',
    stateT: 0,
    targetTile: -1,
    targetHero: 0,
    attackT: 0,
    lairId: 1,
    loot: 0,
    flashT: 0,
    facing: 1,
    t: 0,
    ...patch,
  });
  return f;
}

function spawnHero(
  w: World,
  kind: HeroKind,
  x: number,
  y: number,
  patch: Partial<Hero> = {},
): Hero {
  const h = w.heroes.spawn()!;
  const def = HEROES[kind];
  Object.assign(h, {
    id: w.nextId(),
    kind,
    name: 'Hild',
    level: 1,
    x,
    y,
    prevX: x,
    prevY: y,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    state: 'idle',
    targetFoe: 0,
    targetLair: 0,
    attackT: 0,
    flashT: 0,
    facing: 1,
    t: 0,
    ...patch,
  });
  return h;
}

interface Drawn {
  id: string;
  x: number;
  y: number;
  frame: number;
  flash: boolean;
  flipX: boolean;
}

/** A renderer that only writes down what it was asked to draw. */
function recorder(): { r: Renderer; sprites: Drawn[]; rects: number[][]; texts: string[] } {
  const sprites: Drawn[] = [];
  const rects: number[][] = [];
  const texts: string[] = [];
  const fake: Omit<Renderer, 'ctx'> = {
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    sprite(id, x, y, o) {
      sprites.push({
        id,
        x,
        y,
        frame: o?.frame ?? 0,
        flash: o?.flash ?? false,
        flipX: o?.flipX ?? false,
      });
    },
    rect(x, y, w, h) {
      rects.push([x, y, w, h]);
    },
    text(str) {
      texts.push(str);
    },
    circle() {},
  };
  // The town view never reaches for the raw context.
  const r = fake as unknown as Renderer;
  return { r, sprites, rects, texts };
}

/** The town view alone on Meadowham: nothing moves unless the test moves it. */
function town(folk = 0): Game {
  const game = createGame({ seed: 'tv', modules: [landModule, townviewModule] });
  game.world.town.folk = folk;
  return game;
}

function draw(game: Game): ReturnType<typeof recorder> {
  // Only this module's layers: the land's ground and cursor are somebody else's test.
  const rec = recorder();
  for (const layer of townviewModule.layers ?? []) layer.draw(game.world, rec.r, 1);
  return rec;
}

describe('the draw list', () => {
  it('sorts by feet, and equal feet keep their push order', () => {
    const l = createDrawList(8);
    pushSorted(l, D_BUILDING, 0, 100);
    pushSorted(l, D_BUILDING, 1, 52);
    pushSorted(l, D_HERO, 0, 100);
    pushSorted(l, D_FOE, 0, 76.5);
    pushSorted(l, D_FOE, 1, 100);
    const order = Array.from(l.order.subarray(0, l.n), (e) => [l.type[e], l.ref[e]]);
    expect(order).toEqual([
      [D_BUILDING, 1],
      [D_FOE, 0],
      [D_BUILDING, 0],
      [D_HERO, 0],
      [D_FOE, 1],
    ]);
  });

  it('a full list drops what does not fit', () => {
    const l = createDrawList(2);
    for (let i = 0; i < 5; i++) pushSorted(l, D_FOE, i, 10 - i);
    expect(l.n).toBe(2);
    expect(Array.from(l.order)).toEqual([1, 0]);
  });

  it('orders a small scene back to front', () => {
    const game = town();
    const w = game.world;
    // Meadowham: the hall stands on rows 5 and 6, the den on row 1.
    const hall = w.buildings[0] as Building;
    const cot = placeBuilding(w, 'cot', 1, 4);
    const front = placeBuilding(w, 'cot', 1, 8);
    const behind = spawnHero(w, 'huscarl', 40, foot(4) - 6);
    const between = spawnFoe(w, 'wolf', 90, foot(6) + 5);
    const atDoor = spawnHero(w, 'hunter', 36, foot(8));
    spawnFoe(w, 'hrimfang', 100, foot(5), { state: 'air' });

    const l = buildDrawList(w);
    const order = Array.from(l.order.subarray(0, l.n), (e) => {
      const ref = l.ref[e] as number;
      if (l.type[e] === D_BUILDING) return (w.buildings[ref] as Building).id;
      if (l.type[e] === D_HERO) return (w.heroes.items[ref] as Hero).id;
      if (l.type[e] === D_FOE) return (w.foes.items[ref] as Foe).id;
      return l.type[e] === D_LAIR ? 'lair' : 'other';
    });
    // The flying wyrm is not in the list: the sky layer draws it.
    expect(order).toEqual(['lair', behind.id, cot.id, hall.id, between.id, front.id, atDoor.id]);
  });

  it('keeps rubble for ten seconds where a building fell, unless something is raised there', () => {
    const game = town();
    const w = game.world;
    const cot = placeBuilding(w, 'cot', 1, 8);
    const count = (): number => {
      const l = buildDrawList(w);
      let n = 0;
      for (let i = 0; i < l.n; i++) if (l.type[i] === D_RUBBLE) n++;
      return n;
    };
    damageBuilding(w, cot, 999);
    expect(count()).toBe(1);
    expect(draw(game).sprites.some((s) => s.id === 'bld_rubble' && s.y === foot(8))).toBe(true);
    for (let i = 0; i < (RUBBLE_SECONDS - 1) * 60; i++) game.step(DT);
    expect(count()).toBe(1);
    placeBuilding(w, 'well', 1, 8);
    expect(count()).toBe(0);
    w.map.building[tileIndex(1, 8)] = null;
    for (let i = 0; i < 70; i++) game.step(DT);
    expect(count()).toBe(0);
  });
});

describe('sprite selection', () => {
  it('every id it can return is drawn', () => {
    for (const kind of BUILDING_KINDS) {
      for (const level of [1, 2, 3]) {
        for (const season of SEASONS) {
          expect(hasSprite(buildingSprite(kind, level, season, false))).toBe(true);
          expect(hasSprite(buildingSprite(kind, level, season, true))).toBe(true);
        }
      }
    }
    for (const kind of HERO_KINDS) {
      for (const level of [1, 2, 3]) {
        expect(hasSprite(heroSprite(kind, level, false))).toBe(true);
        expect(hasSprite(heroSprite(kind, level, true))).toBe(true);
      }
    }
    for (const kind of FOE_KINDS) {
      expect(hasSprite(foeSprite(kind, false))).toBe(true);
      expect(hasSprite(foeSprite(kind, true))).toBe(true);
    }
    for (const kind of LAIR_KINDS) {
      expect(hasSprite(lairSprite(kind, false))).toBe(true);
      expect(hasSprite(lairSprite(kind, true))).toBe(true);
    }
  });

  it('houses show their level, and only houses', () => {
    expect(buildingSprite('cot', 1, 1, false)).toBe('bld_cot');
    expect(buildingSprite('cot', 2, 1, false)).toBe('bld_cot_2');
    expect(buildingSprite('cot', 3, 1, false)).toBe('bld_cot_3');
    expect(buildingSprite('well', 3, 1, false)).toBe('bld_well');
  });

  it('roofs are white in winter; the field and the site have no snow twin', () => {
    expect(buildingSprite('cot', 2, 3, false)).toBe('bld_cot_2_snow');
    expect(buildingSprite('hall', 1, 3, false)).toBe('bld_hall_snow');
    expect(buildingSprite('minster', 1, 2, false)).toBe('bld_minster');
    expect(buildingSprite('farm', 1, 3, false)).toBe('bld_farm');
    expect(buildingSprite('cot', 2, 3, true)).toBe('bld_site');
  });

  it("the field's frame is its season; a site's is its progress", () => {
    const w = createWorld();
    const farm = placeBuilding(w, 'farm', 1, 8);
    for (const season of SEASONS) expect(buildingFrame(farm, season, true, 1)).toBe(season);
    const site = placeBuilding(w, 'farm', 2, 8, BUILD_SECONDS);
    expect(buildingFrame(site, 3, false, 1)).toBe(0);
    site.buildT = BUILD_SECONDS * 0.4;
    expect(buildingFrame(site, 3, false, 1)).toBe(1);
    const smithy = placeBuilding(w, 'smithy', 3, 8);
    expect(buildingFrame(smithy, 1, false, 1)).toBe(0);
    expect(buildingFrame(smithy, 1, true, 1)).toBe(1);
    expect(buildingFrame(w.buildings[0] as Building, 1, true, 1)).toBe(1);
  });

  it('heroes show their level and their blow; the fyrd has one look', () => {
    expect(heroSprite('huscarl', 1, false)).toBe('hero_huscarl');
    expect(heroSprite('hunter', 3, false)).toBe('hero_hunter_3');
    expect(heroSprite('huscarl', 2, true)).toBe('hero_huscarl_2_hit');
    expect(heroSprite('fyrd', 3, false)).toBe('hero_fyrd');
    expect(heroSprite('fyrd', 1, true)).toBe('hero_fyrd_hit');
  });

  it('only the foes that swing something have a hit sprite', () => {
    expect(foeSprite('raider', true)).toBe('foe_raider_hit');
    expect(foeSprite('grumgrim', true)).toBe('foe_grumgrim_hit');
    expect(foeSprite('wolf', true)).toBe('foe_wolf');
    expect(foeSprite('wight', true)).toBe('foe_wight');
    expect(lairSprite('den', true)).toBe('lair_den_cleared');
  });
});

describe('overlay rules', () => {
  it('one fire below 60% hp, two below 30%', () => {
    expect(fireCount(100, 100)).toBe(0);
    expect(fireCount(60, 100)).toBe(0);
    expect(fireCount(59, 100)).toBe(1);
    expect(fireCount(30, 100)).toBe(1);
    expect(fireCount(29, 100)).toBe(2);
    expect(fireCount(0, 0)).toBe(0);
  });

  it('zzz over a finished workplace with nobody in it, but not during the fyrd', () => {
    const w = createWorld();
    const farm = placeBuilding(w, 'farm', 1, 8);
    expect(showsZzz(farm, false)).toBe(true);
    expect(showsZzz(farm, true)).toBe(false);
    farm.staff = 1;
    expect(showsZzz(farm, false)).toBe(false);
    farm.staff = 0;
    farm.buildT = 1;
    expect(showsZzz(farm, false)).toBe(false);
    expect(showsZzz(placeBuilding(w, 'cot', 2, 8), false)).toBe(false);
  });

  it('smoke from the hall always and from finished houses in winter', () => {
    const w = createWorld();
    const hall = w.buildings[0] as Building;
    const cot = placeBuilding(w, 'cot', 1, 8);
    expect(showsSmoke(hall, 1)).toBe(true);
    expect(showsSmoke(cot, 1)).toBe(false);
    expect(showsSmoke(cot, 3)).toBe(true);
    cot.buildT = 1;
    expect(showsSmoke(cot, 3)).toBe(false);
    expect(showsSmoke(placeBuilding(w, 'well', 2, 8), 3)).toBe(false);
  });

  it('draws the fires, the wisp, the zzz and the hp bar on the buildings that earn them', () => {
    const game = town();
    const w = game.world;
    const cot = placeBuilding(w, 'cot', 1, 8);
    const farm = placeBuilding(w, 'farm', 3, 8);
    let rec = draw(game);
    expect(rec.sprites.filter((s) => s.id === 'fx_fire')).toHaveLength(0);
    expect(rec.sprites.filter((s) => s.id === 'fx_zzz')).toHaveLength(1);
    expect(rec.sprites.filter((s) => s.id === 'fx_smoke')).toHaveLength(3);
    expect(rec.rects).toHaveLength(0);

    cot.hp = cot.maxHp * 0.5;
    cot.hauntT = 5;
    farm.staff = 2;
    rec = draw(game);
    expect(rec.sprites.filter((s) => s.id === 'fx_fire')).toHaveLength(1);
    expect(rec.sprites.filter((s) => s.id === 'fx_haunt')).toHaveLength(1);
    expect(rec.sprites.filter((s) => s.id === 'fx_zzz')).toHaveLength(0);
    // The bar: its bed and its fill, under the cot.
    expect(rec.rects).toHaveLength(2);
    expect(rec.rects[0]?.[1]).toBe(foot(8) - 3);

    cot.hp = cot.maxHp * 0.2;
    expect(draw(game).sprites.filter((s) => s.id === 'fx_fire')).toHaveLength(2);
  });

  it('a hit building flashes white for two ticks, and a finished one pops for three', () => {
    const game = town();
    const w = game.world;
    const cot = placeBuilding(w, 'cot', 1, 8);
    const seen = (): Drawn => draw(game).sprites.find((s) => s.id === 'bld_cot')!;
    expect(seen().flash).toBe(false);
    damageBuilding(w, cot, 1);
    expect(seen().flash).toBe(true);
    game.step(DT);
    expect(seen().flash).toBe(true);
    game.step(DT);
    expect(seen().flash).toBe(false);

    w.events.emit('buildingFinished', { id: cot.id, kind: 'cot', tx: 1, ty: 8 });
    expect(seen().y).toBe(foot(8) - 2);
    for (let i = 0; i < 3; i++) game.step(DT);
    expect(seen().y).toBe(foot(8));
  });

  it('roofs follow the sweep line', () => {
    const game = createGame({ seed: 'tv', modules: [landModule, townviewModule] });
    const w = game.world;
    placeBuilding(w, 'cot', 1, 3);
    placeBuilding(w, 'cot', 1, 10);
    w.events.emit('seasonChanged', { year: 1, season: 2 });
    w.events.emit('seasonChanged', { year: 1, season: 3 });
    // A third of the way down the map: the upper cot is under snow, the lower not yet.
    for (let i = 0; i < 0.5 * 60; i++) game.step(DT);
    let cots = draw(game).sprites.filter((s) => s.id.startsWith('bld_cot'));
    expect(cots.map((s) => s.id)).toEqual(['bld_cot_snow', 'bld_cot']);
    for (let i = 0; i < 60; i++) game.step(DT);
    cots = draw(game).sprites.filter((s) => s.id.startsWith('bld_cot'));
    expect(cots.map((s) => s.id)).toEqual(['bld_cot_snow', 'bld_cot_snow']);
  });
});

describe('walkers, foes and the sky', () => {
  it('draws heroes by level, flipped by facing, flashing when hit, named from level 2', () => {
    const game = town();
    const w = game.world;
    spawnHero(w, 'huscarl', 50, 250, { level: 1 });
    spawnHero(w, 'hunter', 80, 250, { level: 3, name: 'Tola', facing: -1, flashT: 0.1 });
    const rec = draw(game);
    const carl = rec.sprites.find((s) => s.id === 'hero_huscarl')!;
    const hunter = rec.sprites.find((s) => s.id === 'hero_hunter_3')!;
    expect([carl.x, carl.y, carl.flipX, carl.flash]).toEqual([50, 250, false, false]);
    expect([hunter.flipX, hunter.flash]).toEqual([true, true]);
    expect(rec.texts).toEqual(['Tola']);
  });

  it('holds the hit pose for 0.2 s after a blow', () => {
    const game = town();
    const w = game.world;
    const raider = spawnFoe(w, 'raider', 50, 250, { state: 'fight', attackT: 0.5 });
    const wolf = spawnFoe(w, 'wolf', 90, 250, { state: 'fight', attackT: 0.5 });
    const ids = (): string[] => draw(game).sprites.map((s) => s.id);
    game.step(DT);
    expect(ids()).toContain('foe_raider');
    // The cooldown jumps back up: a blow was struck.
    raider.attackT = 1;
    wolf.attackT = 1;
    game.step(DT);
    expect(ids()).toContain('foe_raider_hit');
    expect(ids()).toContain('foe_wolf');
    expect(draw(game).sprites.find((s) => s.id === 'foe_raider_hit')?.frame).toBe(1);
    for (let i = 0; i < HIT_SECONDS * 60 + 1; i++) {
      raider.attackT -= DT;
      game.step(DT);
    }
    expect(ids()).toContain('foe_raider');
    expect(ids()).not.toContain('foe_raider_hit');
  });

  it('a recycled pool slot does not inherit the last foe’s pose', () => {
    const game = town();
    const w = game.world;
    const a = spawnFoe(w, 'raider', 50, 250, { attackT: 0.1 });
    game.step(DT);
    w.foes.release(a);
    w.foes.compact();
    spawnFoe(w, 'raider', 50, 250, { attackT: 1 });
    game.step(DT);
    expect(draw(game).sprites.map((s) => s.id)).not.toContain('foe_raider_hit');
  });

  it('shows hp bars on the hurt, and a terror’s as one bar with its name', () => {
    const game = town();
    const w = game.world;
    spawnFoe(w, 'wolf', 50, 250);
    let rec = draw(game);
    expect(rec.rects).toHaveLength(0);
    spawnFoe(w, 'wolf', 90, 250, { hp: 3 });
    spawnHero(w, 'huscarl', 120, 250, { hp: 10 });
    rec = draw(game);
    expect(rec.rects).toHaveLength(4);
    expect(rec.texts).toEqual([]);

    // At half his hp: half the bar.
    spawnFoe(w, 'greyback', 150, 250, { hp: FOES.greyback.hp / 2 });
    rec = draw(game);
    expect(rec.texts).toEqual(['GREYBACK']);
    // Two small bars as before, plus the terror's bed, trough and two fill strips.
    expect(rec.rects).toHaveLength(8);
    expect(rec.rects.filter((q) => q[2] === 30)).toHaveLength(2);
  });

  it('marks what has silver on its head', () => {
    const game = town();
    const w = game.world;
    const wolf = spawnFoe(w, 'wolf', 50, 250);
    expect(draw(game).texts).toEqual([]);
    w.bounties.push({ target: 'foe', targetId: wolf.id, silver: 20 });
    w.bounties.push({ target: 'lair', targetId: w.lairs[0]!.id, silver: 40 });
    expect(draw(game).texts.sort()).toEqual(['20', '40']);
    w.lairs[0]!.cleared = true;
    const rec = draw(game);
    expect(rec.texts).toEqual(['20']);
    expect(rec.sprites.map((s) => s.id)).toContain('lair_den_cleared');
  });

  it('Hrimfang flies above its shadow, and perches on a roof in the sorted list', () => {
    const game = town();
    const w = game.world;
    const wyrm = spawnFoe(w, 'hrimfang', 100, 200, { state: 'air' });
    let rec = draw(game);
    const shadowAt = rec.sprites.findIndex((s) => s.id === 'fx_shadow');
    const wyrmAt = rec.sprites.findIndex((s) => s.id === 'foe_hrimfang');
    expect(shadowAt).toBeGreaterThan(-1);
    expect(wyrmAt).toBeGreaterThan(shadowAt);
    expect(rec.sprites[wyrmAt]?.y).toBe(200 - AIR_LIFT);
    // In the sky: drawn after every building.
    expect(wyrmAt).toBeGreaterThan(rec.sprites.findIndex((s) => s.id === 'bld_hall'));

    const tower = placeBuilding(w, 'tower', 1, 8);
    Object.assign(wyrm, {
      state: 'act',
      x: tileCx(1),
      y: foot(8),
      prevX: tileCx(1),
      prevY: foot(8),
      targetTile: tileIndex(tower.tx, tower.ty),
    });
    rec = draw(game);
    expect(rec.sprites.map((s) => s.id)).not.toContain('foe_hrimfang');
    const perchAt = rec.sprites.findIndex((s) => s.id === 'foe_hrimfang_perch');
    expect(perchAt).toBeGreaterThan(rec.sprites.findIndex((s) => s.id === 'bld_tower'));
    expect(rec.sprites[perchAt]?.y).toBe(foot(8) - PERCH_LIFT);
  });

  it('a boat lies at the landing a party came ashore at while any of it lives', () => {
    const game = createGame({
      seed: 'tv',
      shire: 'saltmere',
      modules: [landModule, townviewModule],
    });
    const w = game.world;
    expect(w.map.landings.length).toBeGreaterThan(1);
    const boats = (): number[] => {
      const l = buildDrawList(w);
      const out: number[] = [];
      for (let i = 0; i < l.n; i++) if (l.type[i] === D_BOAT) out.push(l.ref[i] as number);
      return out.sort();
    };
    expect(boats()).toEqual([]);
    const tile = w.map.landings[1] as number;
    const x = tileCx(tile % 10);
    const y = MAP_Y + Math.floor(tile / 10) * TILE + 12;
    const a = spawnFoe(w, 'raider', x, y, { lairId: 0 });
    const b = spawnFoe(w, 'raider', x + 4, y, { lairId: 0 });
    w.events.emit('foeSpawned', { id: a.id, kind: 'raider', x, y });
    w.events.emit('foeSpawned', { id: b.id, kind: 'raider', x: x + 4, y });
    expect(boats()).toEqual([1]);
    w.foes.release(a);
    expect(boats()).toEqual([1]);
    w.foes.release(b);
    expect(boats()).toEqual([]);
    // One nobody announced: a boat at every landing rather than none.
    spawnFoe(w, 'skarde', 100, 200, { lairId: 0 });
    expect(boats()).toEqual(w.map.landings.map((_, i) => i));
  });

  it('eyes in the trees round the den in the last three days of autumn', () => {
    const game = town();
    const w = game.world;
    const eyes = (): number => draw(game).sprites.filter((s) => s.id === 'fx_eyes').length;
    w.cal.season = 2;
    w.cal.day = 11;
    expect(eyes()).toBe(0);
    w.cal.day = 12;
    // Meadowham's den at (1, 1) has forest on seven of its eight sides.
    expect(eyes()).toBe(7);
    w.lairs[0]!.cleared = true;
    expect(eyes()).toBe(0);
    w.lairs[0]!.cleared = false;
    w.cal.season = 3;
    expect(eyes()).toBe(0);
  });
});

describe('preview rings', () => {
  it('a well rings the houses in its reach; a cot rings what would serve it', () => {
    const game = town();
    const w = game.world;
    const near = placeBuilding(w, 'cot', 1, 8);
    const far = placeBuilding(w, 'cot', 5, 8);
    const well = placeBuilding(w, 'well', 0, 10);
    const minster = placeBuilding(w, 'minster', 4, 10);
    const farm = placeBuilding(w, 'farm', 2, 8);

    expect(previewTouches(w, 'well', near, 2, 9)).toBe(true);
    expect(previewTouches(w, 'well', far, 2, 9)).toBe(false);
    expect(previewTouches(w, 'alehouse', far, 2, 9)).toBe(true);
    expect(previewTouches(w, 'well', farm, 2, 9)).toBe(false);
    expect(previewTouches(w, 'cot', well, 2, 9)).toBe(true);
    expect(previewTouches(w, 'cot', well, 3, 9)).toBe(false);
    expect(previewTouches(w, 'cot', minster, 1, 9)).toBe(true);
    expect(previewTouches(w, 'cot', near, 2, 9)).toBe(false);
    expect(previewTouches(w, 'tower', near, 2, 9)).toBe(false);

    const view = viewOf(w);
    view.selected = tileIndex(2, 9);
    expect(draw(game).rects).toHaveLength(0);
    view.preview = 'well';
    // One ring, four sides.
    const rects = draw(game).rects;
    expect(rects).toHaveLength(4);
    expect(rects[0]).toEqual([MAP_X + TILE, MAP_Y + 8 * TILE, TILE, 1]);
    view.preview = 'cot';
    expect(draw(game).rects).toHaveLength(8);
  });
});

describe('pickAt', () => {
  it('picks the nearest foe or hero within 10 px of its body, foes first', () => {
    const w = createWorld();
    expect(pickAt(w, 100, 200)).toBeNull();
    const hero = spawnHero(w, 'huscarl', 100, 206);
    expect(pickAt(w, 100, 200)).toEqual({ type: 'hero', id: hero.id });
    expect(pickAt(w, 112, 200)).toBeNull();
    const far = spawnFoe(w, 'wolf', 108, 205);
    const near = spawnFoe(w, 'wolf', 103, 205);
    expect(pickAt(w, 100, 200)).toEqual({ type: 'foe', id: near.id });
    expect(pickAt(w, 112, 200)).toEqual({ type: 'foe', id: far.id });
    w.foes.release(near);
    w.foes.release(far);
    expect(pickAt(w, 100, 200)).toEqual({ type: 'hero', id: hero.id });
  });

  it('big foes are easier to hit, and a flying wyrm is picked in the air', () => {
    const w = createWorld();
    const ettin = spawnFoe(w, 'ettin', 100, 220);
    // 13 px from the middle of its body: too far for a wolf, not for an ettin.
    expect(pickAt(w, 113, 212)).toEqual({ type: 'foe', id: ettin.id });
    w.foes.release(ettin);
    const wyrm = spawnFoe(w, 'hrimfang', 60, 200, { state: 'air' });
    expect(pickAt(w, 60, 200 - AIR_LIFT - 12)).toEqual({ type: 'foe', id: wyrm.id });
    expect(pickAt(w, 60, 195)).toBeNull();
  });
});

describe('decorative folk', () => {
  it('one walker per three folk, twelve at most', () => {
    expect(folkWanted(0)).toBe(0);
    expect(folkWanted(1)).toBe(1);
    expect(folkWanted(6)).toBe(2);
    expect(folkWanted(7)).toBe(3);
    expect(folkWanted(200)).toBe(FOLK_CAP);
  });

  it('fills the street to match the town and thins it again', () => {
    const game = town(9);
    const w = game.world;
    placeBuilding(w, 'cot', 1, 8);
    placeBuilding(w, 'farm', 4, 3);
    for (let i = 0; i < 60; i++) game.step(DT);
    expect(walkerCount(w)).toBe(3);
    w.town.folk = 60;
    for (let i = 0; i < 60; i++) game.step(DT);
    expect(walkerCount(w)).toBe(FOLK_CAP);
    w.town.folk = 3;
    // Each goes indoors at the next door it reaches.
    for (let i = 0; i < 60 * 60; i++) game.step(DT);
    expect(walkerCount(w)).toBe(1);
    const folk = draw(game).sprites.filter((s) => s.id.startsWith('folk_'));
    expect(folk).toHaveLength(1);
  });

  it('a walker strolls at 14 px/s', () => {
    const game = town(3);
    const w = game.world;
    placeBuilding(w, 'cot', 1, 8);
    placeBuilding(w, 'farm', 4, 3);
    const one = (): Drawn => draw(game).sprites.find((s) => s.id.startsWith('folk_'))!;
    game.step(DT);
    let last = one();
    let fastest = 0;
    let walked = 0;
    for (let i = 0; i < 40 * 60; i++) {
      game.step(DT);
      const now = one();
      const d = Math.hypot(now.x - last.x, now.y - last.y);
      fastest = Math.max(fastest, d / DT);
      walked += d;
      last = now;
    }
    expect(fastest).toBeGreaterThan(FOLK_SPEED * 0.9);
    expect(fastest).toBeLessThan(FOLK_SPEED * 1.01);
    // It pauses 1 to 3 s at each door, so it is on the move well under the whole time.
    expect(walked).toBeGreaterThan(100);
    expect(walked).toBeLessThan(FOLK_SPEED * 40);
  });

  it('a full street stays on the map', () => {
    const game = town(36);
    const w = game.world;
    placeBuilding(w, 'cot', 1, 8);
    placeBuilding(w, 'cot', 8, 2);
    placeBuilding(w, 'farm', 4, 3);
    for (let i = 0; i < 40 * 60; i++) {
      game.step(DT);
      if (i % 10 !== 0) continue;
      for (const s of draw(game).sprites) {
        if (!s.id.startsWith('folk_')) continue;
        expect(s.x).toBeGreaterThanOrEqual(MAP_X);
        expect(s.x).toBeLessThanOrEqual(MAP_X + MAP_W);
        expect(s.y).toBeGreaterThanOrEqual(MAP_Y);
        expect(s.y).toBeLessThanOrEqual(MAP_Y + MAP_H);
      }
    }
  });

  it('a newcomer walks in from the edge, and one who leaves walks out', () => {
    const game = town(6);
    const w = game.world;
    for (let i = 0; i < 60; i++) game.step(DT);
    expect(walkerCount(w)).toBe(2);

    w.town.folk = 9;
    w.events.emit('folkArrived', { count: 3 });
    game.step(DT);
    expect(walkerCount(w)).toBe(3);
    const folk = draw(game).sprites.filter((s) => s.id.startsWith('folk_'));
    const outside = folk.filter(
      (s) => s.x < MAP_X || s.x > MAP_X + MAP_W || s.y < MAP_Y || s.y > MAP_Y + MAP_H,
    );
    expect(outside).toHaveLength(1);

    for (let i = 0; i < 30 * 60; i++) game.step(DT);
    w.town.folk = 6;
    w.events.emit('folkLeft', { count: 3, cause: 'mood' });
    game.step(DT);
    // Still on the map, on the way out; gone within the minute.
    expect(walkerCount(w)).toBe(3);
    for (let i = 0; i < 60 * 60; i++) game.step(DT);
    expect(walkerCount(w)).toBe(2);
  });

  it('when the fyrd is called they run to the hall and stand there', () => {
    const game = town(36);
    const w = game.world;
    placeBuilding(w, 'cot', 1, 8);
    placeBuilding(w, 'cot', 8, 2);
    placeBuilding(w, 'farm', 4, 9);
    for (let i = 0; i < 10 * 60; i++) game.step(DT);
    w.moot.fyrdT = 20;
    // The far bank is a long wade at three times a stroll.
    for (let i = 0; i < 12 * 60; i++) game.step(DT);
    const hall = w.buildings[0] as Building;
    const before = draw(game).sprites.filter((s) => s.id.startsWith('folk_'));
    expect(before).toHaveLength(FOLK_CAP);
    for (const s of before) {
      expect(s.y).toBe(foot(hall.ty + 1));
      expect(Math.abs(s.x - (MAP_X + (hall.tx + 1) * TILE))).toBeLessThanOrEqual(TILE);
    }
    for (let i = 0; i < 5 * 60; i++) game.step(DT);
    const after = draw(game).sprites.filter((s) => s.id.startsWith('folk_'));
    expect(after.map((s) => [s.x, s.y])).toEqual(before.map((s) => [s.x, s.y]));
    expect(FYRD_HURRY).toBeGreaterThan(1);

    w.moot.fyrdT = 0;
    for (let i = 0; i < 10 * 60; i++) game.step(DT);
    const later = draw(game).sprites.filter((s) => s.id.startsWith('folk_'));
    expect(later.map((s) => [s.x, s.y])).not.toEqual(before.map((s) => [s.x, s.y]));
  });

  it('never draws from the sim’s rng and never changes the town', () => {
    const a = town(36);
    const b = createGame({ seed: 'tv', modules: [landModule] });
    b.world.town.folk = 36;
    for (const g of [a, b]) {
      placeBuilding(g.world, 'cot', 1, 8);
      placeBuilding(g.world, 'minster', 4, 9);
    }
    const snapshot = (w: World): string =>
      JSON.stringify([w.town, w.moot, w.buildings, w.lairs, w.bounties, w.cal, w.run]);
    a.world.events.emit('folkArrived', { count: 1 });
    a.world.events.emit('folkLeft', { count: 1, cause: 'hunger' });
    for (let i = 0; i < 20 * 60; i++) {
      a.step(DT);
      b.step(DT);
      if (i % 60 === 0) draw(a);
    }
    expect(snapshot(a.world)).toBe(snapshot(b.world));
    expect(a.world.rng.next()).toBe(b.world.rng.next());
  });
});
