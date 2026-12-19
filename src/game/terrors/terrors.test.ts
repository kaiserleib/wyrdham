import { describe, expect, it } from 'vitest';
import { CAL, SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { reignYears } from '../../sim/world';
import { FOES, TERROR_RULES } from '../../content/foes';
import { HEROES } from '../../content/heroes';
import { SHIRES } from '../../content/shires';
import { damageFoe } from '../../sim/combat';
import { tileCx, tileCy, tileIndex } from '../../sim/grid';
import {
  MAP_Y,
  SHIRE_IDS,
  type Building,
  type BuildingKind,
  type Foe,
  type Hero,
  type HeroKind,
  type ShireId,
} from '../../sim/types';
import { placeBuilding, type World, type WorldOptions } from '../../sim/world';
import { calendarModule } from '../calendar';
import { foesModule, partyLanding } from '../foes';
import { createGame, createHeadlessGame, type Game } from '../game';
import { heroesModule } from '../heroes';
import type { GameModule } from '../module';
import { terrorOf, terrorsModule } from './index';

const DT = 1 / 60;
/** The start of the terror's season in the last year, and the moment it comes. */
const reignEnd = (s: ShireId): number => reignYears(SHIRES[s]) * YEAR_SECONDS;
const terrorSeason = (s: ShireId): number =>
  reignEnd(s) - YEAR_SECONDS + TERROR_RULES.season * SEASON_SECONDS;
const arrival = (s: ShireId): number => terrorSeason(s) + TERROR_RULES.day * CAL.daySeconds;
/** Seconds the terror has before the last Yule. */
const windowOf = (s: ShireId): number => reignEnd(s) - arrival(s);

/**
 * The calendar, the foes and the terrors only: nothing staffs, mends or fights back, and
 * (with no rules module) nothing ends the reign, so a test may watch a terror for longer
 * than the reign lasts.
 */
function setup(
  shire: ShireId,
  startT = arrival(shire) - 0.5,
  extra: GameModule[] = [],
  opts: WorldOptions = {},
) {
  const game = createGame({
    seed: 'terrors',
    shire,
    ...opts,
    modules: [calendarModule, foesModule, terrorsModule, ...extra],
  });
  const w = game.world;
  w.run.time = startT;
  const log: string[] = [];
  w.events.on('terrorArrived', (e) => log.push(`arrived ${e.kind} ${e.id}`));
  w.events.on('terrorSlain', (e) => log.push(`slain ${e.kind} by ${e.byHero}`));
  w.events.on('folkLeft', (e) => log.push(`folk -${e.count} ${e.cause}`));
  w.events.on('foeStruck', (e) => log.push(`${e.kind} ${e.what} ${e.tx},${e.ty}`));
  w.events.on('foeFled', (e) => log.push(`${e.kind} fled`));
  w.events.on('buildingDestroyed', (e) => log.push(`${e.kind} destroyed`));
  w.events.on('chronicle', () => log.push('chronicle'));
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

function put(w: World, kind: BuildingKind, tx: number, ty: number): Building {
  const b = placeBuilding(w, kind, tx, ty);
  b.staff = 2;
  return b;
}

function hero(w: World, kind: HeroKind, x: number, y: number, home = 0): Hero {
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
    homeTile: home,
    attackT: 0,
    flashT: 0,
    facing: 1,
    lifeT: 0,
    t: 0,
  });
  return h;
}

const hallOf = (w: World) => w.buildings.find((b) => b.kind === 'hall')!;
const foesOf = (w: World, kind: Foe['kind']) =>
  w.foes.items.slice(0, w.foes.count).filter((f) => f.active && f.kind === kind);
const centre = (b: Building) => ({
  x: tileCx(b.tx) + (b.kind === 'hall' ? 12 : 0),
  y: tileCy(b.ty) + (b.kind === 'hall' ? 12 : 0),
});
const distTo = (f: Foe, b: Building) => Math.hypot(f.x - centre(b).x, f.y - centre(b).y);
const terror = (w: World) => terrorOf(w)!;

describe('arrival', () => {
  it.each(SHIRE_IDS)('%s: its terror comes on its day of the last year, once', (shire) => {
    const { game, w, log } = setup(shire);
    expect(w.terror).toEqual({ foeId: 0, arrived: false, slain: false });
    expect(terrorOf(w)).toBeNull();
    run(game, 0.4);
    expect(w.terror.arrived).toBe(false);
    run(game, 0.2);
    const f = terror(w);
    expect(f.kind).toBe(SHIRES[shire].terror);
    expect(w.terror).toEqual({ foeId: f.id, arrived: true, slain: false });
    expect(w.cal).toMatchObject({
      year: reignYears(SHIRES[shire]),
      season: TERROR_RULES.season,
      day: TERROR_RULES.day,
    });
    run(game, 3);
    expect(log.filter((l) => l.startsWith('arrived'))).toEqual([`arrived ${f.kind} ${f.id}`]);
    expect(foesOf(w, f.kind)).toHaveLength(1);
    // The chronicle and the horn are other modules' to sound.
    expect(log).not.toContain('chronicle');
    expect(log).not.toContain('sfx horn');
  });

  it('not in an earlier year, and not before its day', () => {
    // The same days a year early: through its day and well past it.
    const early = setup('meadowham', arrival('meadowham') - YEAR_SECONDS - 1);
    run(early.game, 5);
    expect(early.w.terror.arrived).toBe(false);
    const eve = setup('meadowham', terrorSeason('meadowham') + 0.5);
    run(eve.game, 1);
    expect(eve.w.terror.arrived).toBe(false);
  });

  it('a reign joined after that day gets it on the first tick', () => {
    const { w, log } = setup('ettinmoor', arrival('ettinmoor') + 4);
    expect(w.terror.arrived).toBe(true);
    expect(terror(w).kind).toBe('grumgrim');
    expect(log.filter((l) => l.startsWith('arrived'))).toHaveLength(1);
  });

  it('comes from its lair, or from the edge if that was cleared', () => {
    const a = setup('ettinmoor', arrival('ettinmoor'));
    const cave = a.w.lairs.find((l) => l.kind === 'cave')!;
    expect(terror(a.w)).toMatchObject({ lairId: cave.id, prevX: tileCx(cave.tx) });
    expect(terror(a.w).prevY).toBe(tileCy(cave.ty));

    const game = createGame({
      seed: 'terrors',
      shire: 'ettinmoor',
      modules: [calendarModule, foesModule, terrorsModule],
    });
    const w = game.world;
    w.lairs.find((l) => l.kind === 'cave')!.cleared = true;
    w.run.time = arrival('ettinmoor');
    game.step(DT);
    const f = terror(w);
    expect(f.lairId).toBe(0);
    const tx = Math.floor(f.prevX / 24);
    const ty = Math.floor((f.prevY - MAP_Y) / 24);
    expect(w.map.terrain[tileIndex(tx, ty)]).toBe('rock');
    expect(tx === 0 || ty === 0 || tx === 9 || ty === 11).toBe(true);
  });

  it('waits for room in a full pool rather than dropping a spawn', () => {
    const game = createGame({
      seed: 'terrors',
      shire: 'meadowham',
      modules: [calendarModule, terrorsModule],
    });
    const w = game.world;
    while (w.foes.count < w.foes.capacity) Object.assign(w.foes.spawn()!, { kind: 'wolf', id: 0 });
    w.run.time = arrival('meadowham');
    game.step(DT);
    expect(w.terror.arrived).toBe(false);
    w.foes.clear();
    game.step(DT);
    expect(w.terror.arrived).toBe(true);
    expect(w.foes.droppedSpawns).toBe(0);
  });
});

describe('Greyback', () => {
  it('brings his pack, harries what is on his way taking folk, and ends at the hall', () => {
    const { game, w, log } = setup('meadowham');
    const { pack, folkEvery, stops } = TERROR_RULES.greyback;
    const farm = put(w, 'farm', 2, 3);
    const cot = put(w, 'cot', 2, 4);
    const far = put(w, 'cot', 8, 10);
    const hall = hallOf(w);
    w.town.folk = 10;
    run(game, 0.6);
    const g = terror(w);
    expect(log).toContain('sfx wolf');
    expect(foesOf(w, 'wolf')).toHaveLength(pack);

    // The nearest building first, then the next toward the hall, `stops` of them in all;
    // he stays `folkEvery` seconds beside each and takes one of the folk.
    const onWay = [farm, cot].slice(0, stops);
    let folk = 10;
    for (const b of onWay) {
      until(game, () => g.state === 'act');
      expect(g.targetTile).toBe(tileIndex(b.tx, b.ty));
      expect(distTo(g, b)).toBeLessThanOrEqual(14);
      expect(w.town.folk).toBe(folk);
      const stayed = until(game, () => w.town.folk < folk);
      expect(stayed).toBeCloseTo(folkEvery, 0);
      folk--;
      expect(w.town.fear).toBeGreaterThanOrEqual(FOES.greyback.fear);
    }
    expect(log.filter((l) => l === 'folk -1 slain')).toHaveLength(onWay.length);

    // Then the hall itself: nothing more on the way, and never the cot behind it.
    until(game, () => g.state === 'act');
    expect(g.targetTile).toBe(tileIndex(hall.tx, hall.ty));
    expect(g.targetTile).not.toBe(tileIndex(far.tx, far.ty));
    expect(w.town.folk).toBe(folk);
    until(game, () => hall.hp < hall.maxHp);
    expect(g.targetTile).toBe(tileIndex(hall.tx, hall.ty));
    // His pack never goes home.
    run(game, 20);
    expect(foesOf(w, 'wolf')).toHaveLength(pack);
    expect(log).not.toContain('wolf fled');
    expect(w.terror).toEqual({ foeId: g.id, arrived: true, slain: false });
  });

  it('unopposed, he brings the hall down before Yule, with fewer folk in it', () => {
    const { game, w, log } = setup('meadowham');
    w.town.folk = 6;
    const hall = hallOf(w);
    until(game, () => w.run.time >= reignEnd('meadowham') || log.includes('hall destroyed'));
    expect(log).toContain('hall destroyed');
    expect(hall.hp).toBeLessThanOrEqual(0);
    expect(w.run.time).toBeLessThan(reignEnd('meadowham'));
    expect(w.town.folk).toBeLessThan(6);
  });

  it('never takes the folk below none', () => {
    const { game, w, log } = setup('meadowham');
    w.town.folk = 1;
    run(game, 30);
    expect(w.town.folk).toBe(0);
    expect(log.filter((l) => l === 'folk -1 slain')).toHaveLength(1);
  });

  it('fights a hero who comes close, and goes back to his business after', () => {
    const { game, w } = setup('meadowham', arrival('meadowham'));
    const g = terror(w);
    const h = hero(w, 'huscarl', g.x + 8, g.y);
    run(game, 0.1);
    expect(g).toMatchObject({ state: 'fight', targetHero: h.id });
    until(game, () => !h.active);
    run(game, 0.1);
    expect(g.state).toBe('approach');
    expect(g.targetHero).toBe(0);
    // One far off is let be.
    hero(w, 'hunter', g.x + 60, g.y);
    run(game, 0.5);
    expect(g.state).not.toBe('fight');
  });
});

describe('The Barrow-King', () => {
  it('walks through a ward to the hall and raises a wight every few seconds', () => {
    const { game, w, log } = setup('barrowdown');
    // On his road: a working minster turns wights, not him.
    put(w, 'minster', 5, 6);
    run(game, 0.6);
    const k = terror(w);
    const hall = hallOf(w);
    const took = until(game, () => hall.hp < hall.maxHp);
    expect(took).toBeLessThan(windowOf('barrowdown'));
    expect(k.state).toBe('act');
    expect(log.filter((l) => l === 'sfx wight').length).toBeGreaterThanOrEqual(1);
    // His wights obey the ward: they rise inside it and are turned at once.
    expect(log).toContain('sfx bell');
  });

  it('his wights haunt the houses and the pool never overflows', () => {
    const { game, w, log } = setup('barrowdown');
    put(w, 'cot', 8, 8);
    put(w, 'cot', 1, 2);
    run(game, 0.6 + TERROR_RULES.barrowking.summonEvery + 0.1);
    expect(foesOf(w, 'wight')).toHaveLength(1);
    run(game, TERROR_RULES.barrowking.summonEvery);
    expect(foesOf(w, 'wight')).toHaveLength(2);
    until(game, () => log.some((l) => l.startsWith('wight haunt')), 40);
    until(game, () => !w.buildings.some((b) => b.kind === 'hall'), 120);
    run(game, 200);
    expect(w.foes.droppedSpawns).toBe(0);
    expect(w.foes.count).toBeLessThanOrEqual(w.foes.capacity);
    expect(terror(w).kind).toBe('barrowking');
  });
});

describe('Skarde Redsail', () => {
  it('lands his boats one after another and goes for the hall', () => {
    const { game, w } = setup('saltmere');
    const { boats, perBoat, boatGap } = TERROR_RULES.skarde;
    run(game, 0.6);
    const s = terror(w);
    expect(w.map.landings).toContain(partyLanding(w, foesOf(w, 'raider')[0]!.id));
    expect(foesOf(w, 'raider')).toHaveLength(perBoat);
    // Each later boat comes `boatGap` seconds after the one before.
    for (let n = 2; n <= boats; n++) {
      run(game, boatGap - 0.5);
      expect(foesOf(w, 'raider')).toHaveLength(perBoat * (n - 1));
      run(game, 0.5);
      expect(foesOf(w, 'raider')).toHaveLength(perBoat * n);
    }
    // And then no more.
    run(game, boatGap);
    const crew = foesOf(w, 'raider');
    expect(crew).toHaveLength(perBoat * boats);
    // The boats take Saltmere's landings in turn; the first is the one nearer the hall.
    const used = new Set(crew.map((r) => partyLanding(w, r.id)));
    expect(used.size).toBe(Math.min(boats, w.map.landings.length));
    for (const tile of used) expect(w.map.landings).toContain(tile);
    expect(partyLanding(w, crew[0]!.id)).toBe(tileIndex(2, 10));
    // Skarde himself makes for the hall; his crew, being sea-wolves, for whatever is nearest.
    const hall = hallOf(w);
    until(game, () => s.state === 'act');
    expect(s.targetTile).toBe(tileIndex(hall.tx, hall.ty));
    until(game, () => !w.buildings.includes(hall));
    expect(foesOf(w, 'raider')).toHaveLength(perBoat * boats);
    expect(w.foes.droppedSpawns).toBe(0);
  });

  it('reaches the hall and hurts it before Yule', () => {
    const { game, w, log } = setup('saltmere');
    const hall = hallOf(w);
    until(game, () => w.run.time >= reignEnd('saltmere') || log.includes('hall destroyed'));
    expect(hall.hp).toBeLessThan(hall.maxHp);
  });

  it('his crew ignore the geld and the time ashore, and take no silver', () => {
    const { game, w, log } = setup('saltmere');
    // By the first landing, for the crew to wreck.
    put(w, 'cot', 2, 8);
    w.town.silver = 500;
    run(game, 10);
    const crew = foesOf(w, 'raider');
    w.events.emit('doomProclaimed', { id: 'geld' });
    run(game, 0.1);
    expect(crew.every((r) => r.active && r.state !== 'flee')).toBe(true);
    run(game, 40);
    expect(log).not.toContain('raider fled');
    expect(terror(w).state).not.toBe('flee');
    // They came to burn, not to carry: what they wreck and loot costs the hoard nothing.
    expect(log).toContain('cot destroyed');
    expect(log).toContain('raider loot 2,8');
    expect(w.town.silver).toBe(500);
  });
});

describe('Grum-and-Grim', () => {
  it('smashes what stands in his way, then the hall', () => {
    const { game, w, log } = setup('ettinmoor');
    // (4, 3) is on the straight line from the cave to the hall door; (8, 3) is not.
    const inWay = put(w, 'well', 4, 3);
    const aside = put(w, 'cot', 8, 3);
    run(game, 0.6);
    const g = terror(w);
    until(game, () => g.state === 'act');
    expect(g.targetTile).toBe(tileIndex(4, 3));
    expect(w.buildings).toContain(inWay);
    until(game, () => !w.buildings.includes(inWay));
    expect(log).toContain('well destroyed');
    expect(log).toContain('grumgrim smash 4,3');
    expect(w.town.fear).toBeGreaterThanOrEqual(FOES.grumgrim.fear);
    run(game, 0.1);
    expect(g.state).toBe('approach');
    // Unopposed, the hall falls. (Without the rules module nothing stops the test at Yule.)
    const took = until(game, () => log.includes('hall destroyed'), 90);
    expect(took).toBeLessThan(40);
    expect(aside.hp).toBe(aside.maxHp);
    run(game, 5);
    expect(terror(w)).toBe(g);
    expect(w.terror).toEqual({ foeId: g.id, arrived: true, slain: false });
  });
});

describe('Hrimfang', () => {
  it('flies in from above the map, perches and breathes, and takes off again', () => {
    const { game, w } = setup('wyrmfell');
    const shots: { x1: number; y1: number }[] = [];
    w.events.on('shot', (e) => {
      if (e.kind === 'frost') shots.push(e);
    });
    run(game, 0.6);
    const h = terror(w);
    const hall = hallOf(w);
    expect(h.state).toBe('air');
    expect(h.y).toBeLessThan(MAP_Y - 30);
    expect(shots).toHaveLength(0);

    until(game, () => h.state === 'act');
    // At the foot of the hall, as the town view wants it.
    expect(h.x).toBe(centre(hall).x);
    expect(h.y).toBe(MAP_Y + (hall.ty + 2) * 24);
    expect(h.targetTile).toBe(tileIndex(hall.tx, hall.ty));
    const perched = until(game, () => h.state === 'air');
    expect(perched).toBeCloseTo(TERROR_RULES.hrimfang.perchSeconds, 1);
    const { breathPerSec, perchSeconds, puffEvery } = TERROR_RULES.hrimfang;
    expect(hall.maxHp - hall.hp).toBeCloseTo(breathPerSec * perchSeconds, -1);
    expect(shots.length).toBe(Math.round(perchSeconds / puffEvery));
    expect(shots[0]!.x1).toBe(centre(hall).x);

    const hpThen = hall.hp;
    const aloft = until(game, () => h.state === 'act');
    expect(aloft).toBeGreaterThanOrEqual(TERROR_RULES.hrimfang.airSeconds);
    expect(aloft).toBeLessThan(TERROR_RULES.hrimfang.airSeconds + 2);
    expect(hall.hp).toBe(hpThen);
  });

  it('perches on the hall first and every few perches after, on the dearest building between, and leaves a fallen perch early', () => {
    const { game, w, log } = setup('wyrmfell');
    const { hallEvery } = TERROR_RULES.hrimfang;
    const stone = put(w, 'runestone', 2, 4);
    const cot = put(w, 'cot', 7, 3);
    const picks: string[] = [];
    /** What each perch should have been, by the rule, from what stood when he chose it. */
    const wanted: string[] = ['hall'];
    const standing = (b: Building) => w.buildings.includes(b);
    const dearest = () => (standing(stone) ? 'runestone' : standing(cot) ? 'cot' : null);
    run(game, 0.6);
    const h = terror(w);
    let was = h.state;
    let early = 0;
    for (let i = 0; i < 120 / DT && (standing(stone) || standing(cot)); i++) {
      // He chooses his next perch as he takes off; note what stands then.
      if (h.targetTile < 0) {
        const hall = w.buildings.some((b) => b.kind === 'hall') ? 'hall' : null;
        const turn = picks.length % hallEvery === 0;
        wanted[picks.length] = ((turn ? hall : null) ?? dearest() ?? hall)!;
      }
      game.step(DT);
      if (h.state === 'act' && was !== 'act') picks.push(w.map.building[h.targetTile]!.kind);
      if (h.state === 'air' && was === 'act' && h.stateT === 0) early++;
      was = h.state;
    }
    // The hall first, then the stone (the dearest thing standing); the cot only once the stone is down.
    expect(picks[0]).toBe('hall');
    expect(picks).toEqual(wanted.slice(0, picks.length));
    expect(picks).toContain('runestone');
    expect(picks).toContain('cot');
    expect(picks.indexOf('runestone')).toBeLessThan(picks.indexOf('cot'));
    expect(picks.lastIndexOf('runestone')).toBeLessThan(picks.indexOf('cot'));
    expect(w.buildings).not.toContain(stone);
    expect(log).toContain('runestone destroyed');
    expect(log).toContain('cot destroyed');
    expect(early).toBeGreaterThan(0);
  });

  /** A lodge or hide by the hall that he can't bring down, with its hero arrived and hard to kill. */
  function withHero(kind: 'lodge' | 'hide') {
    const s = setup('wyrmfell', arrival('wyrmfell') - 5, [heroesModule]);
    const home = put(s.w, kind, 3, 7);
    home.maxHp = home.hp = 100000;
    run(s.game, 5.1);
    const mine = s.w.heroes.items[0] as Hero;
    mine.maxHp = mine.hp = 100000;
    return { ...s, home, mine, h: terror(s.w) };
  }

  it('is out of a huscarl’s reach in the air and in it on a roof, and snaps back', () => {
    const { game, w, h, mine } = withHero('lodge');
    const { perchSeconds, airSeconds } = TERROR_RULES.hrimfang;
    expect(mine.kind).toBe('huscarl');
    const full = h.hp;
    // His first perch is the hall, a short walk from the lodge: untouched until he lands.
    const hall = hallOf(w);
    until(game, () => h.state === 'act');
    expect(h.targetTile).toBe(tileIndex(hall.tx, hall.ty));
    expect(h.hp).toBe(full);
    until(game, () => h.hp < full, perchSeconds);
    expect(h.state).toBe('act');
    until(game, () => h.state === 'air');
    // What the huscarl had from him while he sat on that roof being hit.
    const snapped = mine.maxHp - mine.hp;
    run(game, 0.5);
    const inAir = h.hp;
    run(game, airSeconds - 1);
    expect(h.state).toBe('air');
    expect(h.hp).toBe(inAir);
    expect(w.terror.slain).toBe(false);
    expect(snapped).toBeGreaterThan(0);
  });

  it('falls to a hunter’s arrows in the air', () => {
    const { game, w, h, mine, log } = withHero('hide');
    expect(mine.kind).toBe('hunter');
    const full = h.hp;
    until(game, () => h.hp < full, 12);
    expect(h.state).toBe('air');
    h.hp = 3;
    until(game, () => !h.active, 12);
    expect(w.terror).toEqual({ foeId: h.id, arrived: true, slain: true });
    expect(log).toContain(`slain hrimfang by ${mine.id}`);
    expect(terrorOf(w)).toBeNull();
  });
});

describe('the end of a terror', () => {
  it('its following carries on, and no second terror comes', () => {
    const { game, w, log } = setup('meadowham');
    put(w, 'farm', 2, 3);
    run(game, 0.6);
    const g = terror(w);
    damageFoe(w, g, 9999, 0);
    expect(log).toContain('slain greyback by 0');
    expect(w.terror).toEqual({ foeId: g.id, arrived: true, slain: true });
    run(game, 5);
    expect(foesOf(w, 'wolf')).toHaveLength(TERROR_RULES.greyback.pack);
    expect(foesOf(w, 'greyback')).toHaveLength(0);
    expect(terrorOf(w)).toBeNull();
    expect(log.filter((l) => l.startsWith('arrived'))).toHaveLength(1);
    expect(log.filter((l) => l.startsWith('slain'))).toHaveLength(1);
  });
});

describe('a shire’s stronger terror (terrorMul, terrorName)', () => {
  it('has its hit points multiplied, and its following left as it was', () => {
    for (const shire of ['fenwick', 'holloway', 'grimsdyke', 'kingsburh'] as const) {
      const { game, w } = setup(shire);
      run(game, 0.6);
      const f = terror(w);
      const mul = SHIRES[shire].terrorMul?.hp as number;
      expect(mul, shire).toBeGreaterThan(1);
      expect(f.maxHp, shire).toBe(Math.round(FOES[f.kind].hp * mul));
      expect(f.hp, shire).toBe(f.maxHp);
    }
    const { game, w } = setup('holloway');
    run(game, 0.6);
    const pack = foesOf(w, 'wolf');
    expect(pack).toHaveLength(TERROR_RULES.greyback.pack);
    for (const wolf of pack) expect(wolf.maxHp).toBe(FOES.wolf.hp);
  });

  it('a shire without one leaves the terror as it is in the table', () => {
    const { game, w } = setup('meadowham');
    run(game, 0.6);
    expect(terror(w).maxHp).toBe(FOES.greyback.hp);
  });

  it('hits buildings and heroes that much harder', () => {
    const mul = SHIRES.grimsdyke.terrorMul?.dmg as number;
    expect(mul).toBeGreaterThan(1);
    const { game, w, log } = setup('grimsdyke');
    const hall = hallOf(w);
    const hits: number[] = [];
    let hp = hall.hp;
    until(
      game,
      () => {
        if (hall.hp < hp) hits.push(hp - hall.hp);
        hp = hall.hp;
        return hits.length >= 2 || log.includes('hall destroyed');
      },
      90,
    );
    expect(hits[0]).toBeCloseTo(FOES.grumgrim.dmg * mul, 5);

    // Greyback's Dam bites a huscarl harder than Greyback does; her pack bites as wolves do.
    const bites = (shire: ShireId): number[] => {
      const s = setup(shire);
      run(s.game, 0.6);
      const g = terror(s.w);
      const dealt: number[] = [];
      s.w.events.on('hit', (e) => {
        if (e.on === 'hero') dealt.push(e.dmg);
      });
      hero(s.w, 'huscarl', g.x + 6, g.y);
      run(s.game, 3);
      return dealt;
    };
    const dam = FOES.greyback.dmg * (SHIRES.holloway.terrorMul?.dmg as number);
    expect(Math.max(...bites('meadowham'))).toBe(FOES.greyback.dmg);
    expect(Math.max(...bites('holloway'))).toBeCloseTo(dam, 5);
    expect(bites('holloway')).toContain(FOES.wolf.dmg);
  });

  it('Hrimfang’s breath is not multiplied where only his hit points are', () => {
    expect(SHIRES.kingsburh.terrorMul?.dmg).toBeUndefined();
    const { game, w } = setup('kingsburh');
    const hall = hallOf(w);
    until(game, () => hall.hp < hall.maxHp, 60);
    const { breathPerSec, puffEvery } = TERROR_RULES.hrimfang;
    expect(hall.maxHp - hall.hp).toBeCloseTo(breathPerSec * puffEvery, 5);
  });

  it('Skarde lands one boat more in Twyford, the third back at the first landing', () => {
    const { game, w } = setup('twyford');
    const { boats, perBoat, boatGap } = TERROR_RULES.skarde;
    const extra = SHIRES.twyford.terrorMul?.boats as number;
    expect(extra).toBe(1);
    run(game, 0.6 + boatGap * (boats + extra) + 1);
    const crew = foesOf(w, 'raider');
    expect(crew).toHaveLength(perBoat * (boats + extra));
    const at = crew.map((r) => partyLanding(w, r.id));
    expect(new Set(at).size).toBe(2);
    expect(at[perBoat * boats]).toBe(at[0]);
    expect(w.foes.droppedSpawns).toBe(0);
  });
});

describe('the whole game', () => {
  it.each(SHIRE_IDS)('%s: under god the hall stands through the last winter', (shire) => {
    const game = createHeadlessGame({ seed: 'terrors', shire, god: true });
    const w = game.world;
    w.run.time = arrival(shire) - 1;
    put(w, 'cot', 1, 4);
    until(game, () => w.phase === 'over', 60);
    const hall = hallOf(w);
    expect(hall.hp).toBe(hall.maxHp);
    expect(w.run).toMatchObject({ victory: true, cause: 'yule' });
    expect(w.terror.arrived).toBe(true);
    expect(w.foes.droppedSpawns).toBe(0);
    expect(w.town.folk).toBeGreaterThanOrEqual(SHIRES[shire].start.folk);
  });

  it.each(SHIRE_IDS)('%s: unopposed, the winter plays out with nothing overflowing', (shire) => {
    const game = createHeadlessGame({ seed: 'terrors', shire });
    const w = game.world;
    w.run.time = arrival(shire) - 1;
    put(w, 'cot', 1, 4);
    put(w, 'farm', 6, 8);
    until(game, () => w.phase === 'over', 60);
    expect(w.terror).toMatchObject({ arrived: true, slain: false });
    expect(w.foes.droppedSpawns).toBe(0);
    expect(w.heroes.droppedSpawns).toBe(0);
  });
});
