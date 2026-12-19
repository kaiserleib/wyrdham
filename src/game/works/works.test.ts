import { describe, expect, it } from 'vitest';
import { BUILD_SECONDS, BUILDINGS } from '../../content/buildings';
import { CAL, ECON, FAVOR, SEASON_SECONDS } from '../../content/economy';
import { damageBuilding } from '../../sim/combat';
import { tileIndex } from '../../sim/grid';
import { isWorking } from '../../sim/queries';
import { BUILDING_KINDS, type Building, type BuildingKind } from '../../sim/types';
import { issue, placeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { skipErrands } from '../errands';
import { createGame, createHeadlessGame, type Game } from '../game';
import { dailyOutput, STATUS_MAX, statusLine, worksModule } from './index';

const DT = 1 / 60;

// Meadowham (content/shires.ts). The hall is at (3..4, 5..6); the river runs down x = 6..7.
const RIVER_FARM = [5, 4] as const; // (6,3) (6,4) (6,5) are water
const INLAND_FARM = [1, 6] as const; // meadow all round
const FISHER = [5, 2] as const; // (6,2) is water
const WOODCUTTER = [3, 1] as const; // (2,0) (3,0) (2,1) are forest
const DIAGONAL_WATER = [5, 9] as const; // only (6,10) is water, on the diagonal

/**
 * Only the modules this ticket owns, so the numbers stay exact when folk start eating
 * and wolves start calling in the full game.
 */
function setup(startT = 0) {
  const game = createGame({
    seed: 'works',
    modules: [commandsModule, calendarModule, worksModule],
  });
  const w = game.world;
  // Every kind in the drawer from the start, whatever the shire's errands stage.
  skipErrands(w);
  w.run.time = startT;
  const log: string[] = [];
  w.events.on('commandRejected', (e) => log.push(`rejected ${e.reason} ${e.tx},${e.ty}`));
  w.events.on('buildingPlaced', (e) => log.push(`placed ${e.kind} ${e.tx},${e.ty}`));
  w.events.on('buildingFinished', (e) => log.push(`finished ${e.kind} at tick ${w.tick}`));
  w.events.on('buildingRazed', (e) => log.push(`razed ${e.kind} ${e.tx},${e.ty}`));
  w.events.on('sfx', (e) => log.push(`sfx ${e.id}`));
  // So `cal` already reads the start date (the calendar derives it on its first tick).
  if (startT > 0) game.step(DT);
  return { game, w, log };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

/** Steps until `days` more days have dawned. */
function days(game: Game, n: number): void {
  const until = game.world.cal.dayCount + n;
  for (let i = 0; game.world.cal.dayCount < until; i++) {
    if (i > (n + 2) * 70) throw new Error('the calendar is not moving');
    game.step(DT);
  }
}

function at(w: World, tx: number, ty: number): Building {
  return w.map.building[tileIndex(tx, ty)] as Building;
}

describe('build', () => {
  it('charges at once and raises a site that is finished after 3 seconds', () => {
    const { game, w, log } = setup();
    const wood = w.town.wood;
    const silver = w.town.silver;
    issue(w, { type: 'build', kind: 'well', tx: 2, ty: 4 });
    game.step(DT);
    const well = at(w, 2, 4);
    expect(well.kind).toBe('well');
    expect(well.buildT).toBeGreaterThan(0);
    expect(w.town.wood).toBe(wood - BUILDINGS.well.wood);
    expect(w.town.silver).toBe(silver - BUILDINGS.well.silver);
    expect(log).toEqual(['placed well 2,4', 'sfx build_place']);

    run(game, BUILD_SECONDS - 0.1);
    expect(well.buildT).toBeGreaterThan(0);
    expect(isWorking(well)).toBe(false);
    run(game, 0.1);
    expect(well.buildT).toBe(0);
    expect(isWorking(well)).toBe(true);
    expect(log.slice(2)).toEqual([`finished well at tick ${BUILD_SECONDS * 60}`, 'sfx build_done']);
  });

  it('works through the full headless game too', () => {
    const game = createHeadlessGame({ seed: 'works' });
    const w = game.world;
    const wood = w.town.wood;
    issue(w, { type: 'build', kind: 'cot', tx: 2, ty: 4 });
    game.step(DT);
    expect(at(w, 2, 4).kind).toBe('cot');
    expect(w.town.wood).toBe(wood - BUILDINGS.cot.wood);
  });

  it.each<[string, BuildingKind, number, number, (w: World) => void]>([
    ['terrain', 'cot', 0, 0, () => {}],
    ['terrain', 'cot', -1, 3, () => {}],
    ['occupied', 'cot', 3, 5, () => {}],
    ['needsWater', 'fisher', ...DIAGONAL_WATER, () => {}],
    ['needsForest', 'woodcutter', ...INLAND_FARM, () => {}],
    ['cost', 'farm', ...INLAND_FARM, (w) => (w.town.wood = BUILDINGS.farm.wood - 1)],
    ['cost', 'well', 2, 4, (w) => (w.town.silver = BUILDINGS.well.silver - 1)],
    ['nothing', 'hall', 2, 4, () => {}],
    // Not in Meadowham's roster.
    ['nothing', 'minster', 2, 4, () => {}],
  ])('rejects with "%s": %s at %i,%i', (reason, kind, tx, ty, prepare) => {
    const { game, w, log } = setup();
    prepare(w);
    const before = { ...w.town };
    issue(w, { type: 'build', kind, tx, ty });
    game.step(DT);
    expect(log).toEqual([`rejected ${reason} ${tx},${ty}`, 'sfx reject']);
    expect(w.buildings).toHaveLength(1);
    expect(w.town).toMatchObject({ wood: before.wood, silver: before.silver });
  });
});

describe('raze', () => {
  it('gives back half the wood, rounded down, and frees the plot', () => {
    const { game, w, log } = setup();
    placeBuilding(w, 'farm', ...INLAND_FARM);
    const wood = w.town.wood;
    const silver = w.town.silver;
    issue(w, { type: 'raze', tx: INLAND_FARM[0], ty: INLAND_FARM[1] });
    game.step(DT);
    expect(w.map.building[tileIndex(...INLAND_FARM)]).toBeNull();
    expect(w.buildings.map((b) => b.kind)).toEqual(['hall']);
    expect(w.town.wood).toBe(wood + Math.floor(BUILDINGS.farm.wood * ECON.razeRefund));
    expect(w.town.wood).toBe(wood + 7);
    expect(w.town.silver).toBe(silver);
    expect(log).toEqual(['razed farm 1,6', 'sfx raze']);
  });

  it('refuses the hall, on any of its four plots, and an empty plot', () => {
    const { game, w, log } = setup();
    issue(w, { type: 'raze', tx: 4, ty: 6 });
    issue(w, { type: 'raze', tx: 0, ty: 8 });
    issue(w, { type: 'raze', tx: 99, ty: 0 });
    game.step(DT);
    expect(log).toEqual([
      'rejected hall 4,6',
      'sfx reject',
      'rejected nothing 0,8',
      'sfx reject',
      'rejected nothing 99,0',
      'sfx reject',
    ]);
    expect(w.buildings).toHaveLength(1);
  });

  it('frees the workers of a razed building for the next in line', () => {
    const { game, w } = setup();
    w.town.folk = 2;
    placeBuilding(w, 'farm', ...INLAND_FARM);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    days(game, 1);
    expect(fisher.staff).toBe(0);
    issue(w, { type: 'raze', tx: INLAND_FARM[0], ty: INLAND_FARM[1] });
    game.step(DT);
    expect(fisher.staff).toBe(1);
    expect(w.town).toMatchObject({ jobs: 1, working: 1 });
  });
});

describe('staffing', () => {
  it('fills by staff order, then oldest first, until the folk run out', () => {
    const { game, w } = setup();
    // Raised in the wrong order on purpose.
    const ale = placeBuilding(w, 'alehouse', 2, 4);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    const farmA = placeBuilding(w, 'farm', ...INLAND_FARM);
    const farmB = placeBuilding(w, 'farm', ...RIVER_FARM);
    w.town.folk = 3;
    days(game, 1);
    expect([farmA.staff, farmB.staff, fisher.staff, ale.staff]).toEqual([2, 1, 0, 0]);
    expect(w.town).toMatchObject({ jobs: 6, working: 3 });
    expect(isWorking(ale)).toBe(false);

    w.town.folk = 5;
    days(game, 1);
    expect([farmA.staff, farmB.staff, fisher.staff, ale.staff]).toEqual([2, 2, 1, 0]);
    w.town.folk = 9;
    days(game, 1);
    expect(ale.staff).toBe(1);
    expect(w.town).toMatchObject({ jobs: 6, working: 6 });
  });

  it('skips sites and scared buildings, and staffs a building the moment it is finished', () => {
    const { game, w } = setup();
    const scared = placeBuilding(w, 'farm', ...INLAND_FARM);
    scared.scaredT = 2.5;
    const site = placeBuilding(w, 'farm', ...RIVER_FARM, BUILD_SECONDS);
    days(game, 1);
    expect([scared.staff, site.staff]).toEqual([0, 0]);
    expect(w.town).toMatchObject({ jobs: 2, working: 0 });
    run(game, BUILD_SECONDS);
    expect(scared.scaredT).toBe(0);
    expect([scared.staff, site.staff]).toEqual([2, 2]);
    expect(w.town).toMatchObject({ jobs: 4, working: 4 });
  });

  it('the fyrd empties every workplace and stops all production', () => {
    const { game, w } = setup();
    const farm = placeBuilding(w, 'farm', ...RIVER_FARM);
    placeBuilding(w, 'woodcutter', ...WOODCUTTER);
    days(game, 1);
    expect(w.town.working).toBe(3);
    const { food, wood } = w.town;
    w.moot.fyrdT = 20;
    game.step(DT);
    expect(farm.staff).toBe(0);
    expect(w.town.working).toBe(0);
    expect(statusLine(w, farm)).toBe('Gone with the fyrd.');
    days(game, 6);
    expect(w.town).toMatchObject({ food, wood, working: 0, jobs: 3 });
    w.moot.fyrdT = 0;
    days(game, 1);
    expect(w.town.working).toBe(3);
  });
});

describe('production', () => {
  it('a riverside farm makes half again as much as an inland one', () => {
    const river = setup();
    const inland = setup();
    const a = placeBuilding(river.w, 'farm', ...RIVER_FARM);
    const b = placeBuilding(inland.w, 'farm', ...INLAND_FARM);
    const food = river.w.town.food;
    days(river.game, 10);
    days(inland.game, 10);
    expect(inland.w.town.food - food).toBe(8);
    expect(river.w.town.food - food).toBe(12);
    expect(dailyOutput(river.w, a).food / dailyOutput(inland.w, b).food).toBeCloseTo(
      ECON.farmWaterMul,
    );
  });

  it('scales with staff / workers', () => {
    const { game, w } = setup();
    w.town.folk = 1;
    const farm = placeBuilding(w, 'farm', ...INLAND_FARM);
    const food = w.town.food;
    days(game, 10);
    expect(farm.staff).toBe(1);
    expect(w.town.food - food).toBe(4);
    expect(statusLine(w, farm)).toBe('1/2 workers. 0.4 food a day.');
  });

  it('farms make nothing in winter, fishers half', () => {
    const { game, w } = setup(SEASON_SECONDS * 3);
    const farm = placeBuilding(w, 'farm', ...RIVER_FARM);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    const food = w.town.food;
    days(game, 12);
    expect(w.cal.season).toBe(3);
    expect(w.town.food - food).toBe(12 * ECON.fisherFood * ECON.fisherWinterMul);
    expect(farm.carry).toBe(0);
    expect(dailyOutput(w, farm).food).toBe(0);
    expect(dailyOutput(w, fisher).food).toBe(0.25);
    expect(statusLine(w, farm)).toBe('2/2 workers. Fallow till spring.');
  });

  it('a woodcutter counts the forest plots touching it, up to four', () => {
    const { game, w } = setup();
    const three = placeBuilding(w, 'woodcutter', ...WOODCUTTER);
    days(game, 1);
    expect(dailyOutput(w, three)).toEqual({ food: 0, wood: 0.75, silver: 0 });
    const wood = w.town.wood;
    days(game, 8);
    expect(w.town.wood - wood).toBe(6);

    // Six forest plots round it: only four count.
    const many = placeBuilding(w, 'woodcutter', 1, 8);
    for (const [tx, ty] of [
      [0, 7],
      [1, 7],
      [2, 7],
      [0, 8],
      [2, 8],
      [0, 9],
    ] as const) {
      w.map.terrain[tileIndex(tx, ty)] = 'forest';
    }
    days(game, 1);
    expect(dailyOutput(w, many).wood).toBe(ECON.woodPerForest * ECON.woodForestCap);
  });

  it('a burh with no axe and no wood for one gleans a little, and stops once it can build one', () => {
    const { game, w } = setup();
    w.town.wood = 0;
    days(game, 3);
    expect(w.town.wood).toBe(3 * ECON.gleanWood);
    // Enough in the yard for a woodcutter: the rest is the reeve's to see to.
    w.town.wood = BUILDINGS.woodcutter.wood;
    days(game, 2);
    expect(w.town.wood).toBe(BUILDINGS.woodcutter.wood);
    // And never while an axe stands, staffed or not.
    w.town.wood = 0;
    placeBuilding(w, 'woodcutter', 9, 9).staff = 0;
    w.town.folk = 0;
    days(game, 2);
    expect(w.town.wood).toBe(0);
  });

  it('carries fractions: a fisher lands 7 or 8 a season and the year adds up', () => {
    const { game, w } = setup();
    placeBuilding(w, 'fisher', ...FISHER);
    const start = w.town.food;
    days(game, CAL.daysPerSeason);
    const seasons: number[] = [];
    for (let s = 0; s < 2; s++) {
      const food = w.town.food;
      days(game, CAL.daysPerSeason);
      seasons.push(w.town.food - food);
    }
    expect(seasons.sort()).toEqual([7, 8]);
    days(game, CAL.daysPerSeason);
    expect(w.cal).toMatchObject({ year: 2, season: 0, day: 0 });
    // 45 days at 0.5 and 15 winter days at 0.25 is 26.25: 26 landed, a quarter carried.
    expect(w.town.food - start).toBe(26);
    expect(at(w, ...FISHER).carry).toBeCloseTo(0.25);
    expect(Number.isInteger(w.town.food)).toBe(true);
  });

  it('a market earns silver', () => {
    const { game, w } = setup();
    placeBuilding(w, 'market', 2, 4);
    const silver = w.town.silver;
    days(game, 10);
    expect(w.town.silver - silver).toBe(2);
  });

  it("the ceorls' boon and bane move farms and fishers", () => {
    const { game, w } = setup();
    const farm = placeBuilding(w, 'farm', ...INLAND_FARM);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    const cutter = placeBuilding(w, 'woodcutter', ...WOODCUTTER);
    days(game, 1);
    w.town.favor.ceorls = FAVOR.boon;
    expect(dailyOutput(w, farm).food).toBeCloseTo(ECON.farmFood * FAVOR.ceorlsBoon);
    expect(dailyOutput(w, fisher).food).toBeCloseTo(ECON.fisherFood * FAVOR.ceorlsBoon);
    w.town.favor.ceorls = FAVOR.bane;
    expect(dailyOutput(w, farm).food).toBeCloseTo(ECON.farmFood * FAVOR.ceorlsBane);
    expect(dailyOutput(w, cutter).wood).toBe(0.75);
    const food = w.town.food;
    days(game, 10);
    // (0.8 + 0.5) × 0.8 a day.
    expect(w.town.food - food).toBeGreaterThanOrEqual(10);
    expect(w.town.food - food).toBeLessThanOrEqual(11);
  });

  it('an alehouse brews food away, and stands idle when the store is empty', () => {
    const { game, w } = setup();
    const ale = placeBuilding(w, 'alehouse', 2, 4);
    const food = w.town.food;
    days(game, 20);
    expect(isWorking(ale)).toBe(true);
    expect(dailyOutput(w, ale).food).toBeCloseTo(-ECON.aleFood);
    expect(food - w.town.food).toBe(2);
    expect(statusLine(w, ale)).toBe('1/1 workers. Brewing.');

    w.town.food = 0;
    days(game, 3);
    expect(ale.staff).toBe(0);
    expect(isWorking(ale)).toBe(false);
    expect(w.town).toMatchObject({ food: 0, jobs: 1, working: 0 });
    expect(statusLine(w, ale)).toBe('No food to brew.');

    // The day's harvest comes in before the brewer decides.
    placeBuilding(w, 'farm', ...RIVER_FARM);
    days(game, 1);
    expect(w.town.food).toBeGreaterThan(0);
    expect(isWorking(ale)).toBe(true);
  });

  it('stores never go below zero', () => {
    const { game, w } = setup();
    placeBuilding(w, 'alehouse', 2, 4);
    w.town.food = 0.05;
    days(game, 30);
    expect(w.town.food).toBeGreaterThanOrEqual(0);
  });
});

describe('mending', () => {
  it('starts 6 seconds after the last blow and stops at full', () => {
    const { game, w } = setup();
    const farm = placeBuilding(w, 'farm', ...INLAND_FARM);
    const lair = w.lairs[0]!;
    damageBuilding(w, farm, 10);
    lair.sinceHit = 0;
    expect(farm.hp).toBe(farm.maxHp - 10);
    run(game, ECON.repairAfter - 0.1);
    expect(farm.hp).toBe(farm.maxHp - 10);
    run(game, 2.1);
    expect(farm.hp).toBeCloseTo(farm.maxHp - 10 + 2 * ECON.repairPerSec, 1);
    expect(lair.sinceHit).toBeCloseTo(ECON.repairAfter + 2, 1);
    damageBuilding(w, farm, 1);
    const hurt = farm.hp;
    run(game, 3);
    expect(farm.hp).toBe(hurt);
    run(game, 30);
    expect(farm.hp).toBe(farm.maxHp);
  });

  it('restaffs the town when a building is destroyed', () => {
    const { game, w } = setup();
    w.town.folk = 2;
    const farm = placeBuilding(w, 'farm', ...INLAND_FARM);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    days(game, 1);
    expect(fisher.staff).toBe(0);
    damageBuilding(w, farm, 999);
    expect(fisher.staff).toBe(1);
  });
});

describe('statusLine', () => {
  it('covers working, understaffed, unstaffed, scared and under construction', () => {
    const { game, w } = setup();
    const farm = placeBuilding(w, 'farm', ...RIVER_FARM);
    const short = placeBuilding(w, 'farm', ...INLAND_FARM);
    const fisher = placeBuilding(w, 'fisher', ...FISHER);
    w.town.folk = 3;
    days(game, 1);
    expect(statusLine(w, farm)).toBe('2/2 workers. 1.2 food a day.');
    expect(statusLine(w, short)).toBe('1/2 workers. 0.4 food a day.');
    expect(statusLine(w, fisher)).toBe('No workers.');
    farm.scaredT = 3;
    expect(statusLine(w, farm)).toBe('Scared off by wolves.');
    expect(dailyOutput(w, farm).food).toBe(0);
    const site = placeBuilding(w, 'well', 2, 4, 1.4);
    expect(statusLine(w, site)).toBe('Building... 2s');
  });

  it('fits the card for every kind in every state', () => {
    const { game, w } = setup();
    const spots: [number, number][] = [];
    for (let ty = 7; ty <= 8; ty++) for (let tx = 0; tx < 7; tx++) spots.push([tx, ty]);
    const all = BUILDING_KINDS.filter((k) => k !== 'hall').map((kind) => {
      const [tx, ty] = spots.pop()!;
      return placeBuilding(w, kind, tx, ty);
    });
    all.push(w.buildings[0]!);
    w.town.folk = 40;
    w.town.favor.ceorls = FAVOR.boon;
    const check = () => {
      for (const b of all) {
        const line = statusLine(w, b);
        expect(line.length, `${b.kind}: ${line}`).toBeGreaterThan(0);
        expect(line.length, `${b.kind}: ${line}`).toBeLessThanOrEqual(STATUS_MAX);
      }
    };
    days(game, 1);
    check();
    for (const b of all) b.level = 3;
    check();
    for (const b of all) b.scaredT = 50;
    check();
    days(game, 1);
    check();
    w.moot.fyrdT = 20;
    game.step(DT);
    check();
    for (const b of all) b.buildT = 99.5;
    check();
  });
});

describe('a small town, played by orders', () => {
  it('two farms, a fisher, a woodcutter and three cots bring food and wood in at the designed rates', () => {
    const { game, w, log } = setup();
    w.town.wood = 100;
    const orders: [BuildingKind, number, number][] = [
      ['farm', ...RIVER_FARM],
      ['farm', ...INLAND_FARM],
      ['fisher', ...FISHER],
      ['woodcutter', ...WOODCUTTER],
      ['cot', 2, 4],
      ['cot', 2, 5],
      ['cot', 2, 6],
    ];
    for (const [kind, tx, ty] of orders) issue(w, { type: 'build', kind, tx, ty });
    game.step(DT);
    expect(w.town.wood).toBe(100 - 15 - 15 - 15 - 10 - 30);
    days(game, 5);
    expect(log.filter((l) => l.startsWith('finished'))).toHaveLength(7);
    expect(log.filter((l) => l.startsWith('rejected'))).toEqual([]);
    // Six folk: four on the farms, one fishing, one cutting.
    expect(w.town).toMatchObject({ jobs: 6, working: 6 });

    const { food, wood } = w.town;
    days(game, 20);
    // 1.2 + 0.8 + 0.5 food and 0.75 wood a day.
    expect(w.town.food - food).toBe(50);
    expect(w.town.wood - wood).toBe(15);
  });
});
