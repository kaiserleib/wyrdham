import { describe, expect, it } from 'vitest';
import { FAVOR } from '../../content/economy';
import { FOES, LAIRS } from '../../content/foes';
import { HEIRLOOM_RULES } from '../../content/heirlooms';
import { HEROES, HERO_RULES, MAX_HEROES } from '../../content/heroes';
import { DOOM_RULES } from '../../content/moot';
import { BYNAMES, HERO_NAMES } from '../../content/names';
import { damageHero, findFoe } from '../../sim/combat';
import { tileCx, tileCy } from '../../sim/grid';
import { countHeroes, heroPrice } from '../../sim/queries';
import type { Foe, FoeKind, Hero, HeirloomId, Lair } from '../../sim/types';
import { issue, placeBuilding, removeBuilding, type World } from '../../sim/world';
import { commandsModule } from '../commands';
import { createGame, createHeadlessGame, type Game } from '../game';
import { towersModule } from '../towers';
import {
  bountyOn,
  HERO_STATUS_MAX,
  heroDamage,
  heroesModule,
  heroStatus,
  reignRecords,
  shortName,
} from './index';

const DT = 1 / 60;

// Meadowham: the hall is at (3..4, 5..6), the den at (1, 1), the river down x = 6..7.
const LODGE = [2, 7] as const;
const HIDE = [1, 7] as const;
const FARM = [1, 9] as const;
/** More than `defendPlots` from the hall and from everything these tests build. */
const FAR = [9, 11] as const;

function setup(heirlooms: HeirloomId[] = []) {
  const game = createGame({
    seed: 'heroes',
    heirlooms,
    modules: [commandsModule, heroesModule, towersModule],
  });
  const w = game.world;
  const log: string[] = [];
  const ev = w.events;
  ev.on('heroArrived', (e) => log.push(`arrived ${e.kind} ${e.name}`));
  ev.on('heroLeveled', (e) => log.push(`leveled ${e.name} ${e.level}`));
  ev.on('heroDied', (e) => log.push(`died ${e.name}`));
  ev.on('bountyPosted', (e) => log.push(`posted ${e.target} ${e.silver}`));
  ev.on('bountyPaid', (e) => log.push(`paid ${e.name} ${e.silver}`));
  ev.on('commandRejected', (e) => log.push(`rejected ${e.reason}`));
  ev.on('lairCleared', (e) => log.push(`cleared ${e.kind} by ${e.byHero}`));
  const sfx: string[] = [];
  ev.on('sfx', (e) => sfx.push(e.id));
  const lines: string[] = [];
  ev.on('chronicle', (e) => lines.push(e.text));
  let shots = 0;
  ev.on('shot', () => shots++);
  let paid = 0;
  ev.on('bountyPaid', (e) => (paid += e.silver));
  return { game, w, log, sfx, lines, shots: () => shots, paid: () => paid };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

function foeAt(w: World, kind: FoeKind, x: number, y: number, hp = FOES[kind].hp): Foe {
  const f = w.foes.spawn() as Foe;
  f.id = w.nextId();
  f.x = x;
  f.y = y;
  f.prevX = x;
  f.prevY = y;
  f.vx = 0;
  f.vy = 0;
  f.r = FOES[kind].r;
  f.kind = kind;
  f.hp = hp;
  f.maxHp = hp;
  f.state = 'act';
  f.stateT = 0;
  f.targetTile = -1;
  f.targetHero = 0;
  f.attackT = 0;
  f.lairId = 0;
  f.loot = 0;
  f.flashT = 0;
  f.facing = 1;
  f.t = 0;
  return f;
}

function foeOn(w: World, kind: FoeKind, plot: readonly [number, number], hp?: number): Foe {
  return foeAt(w, kind, tileCx(plot[0]), tileCy(plot[1]), hp);
}

function heroes(w: World): Hero[] {
  return w.heroes.items.slice(0, w.heroes.count).filter((h) => h.active);
}

/** A town with one finished lodge or hide whose hero has already arrived. */
function withHero(kind: 'lodge' | 'hide', heirlooms: HeirloomId[] = []) {
  const s = setup(heirlooms);
  const at = kind === 'lodge' ? LODGE : HIDE;
  const home = placeBuilding(s.w, kind, at[0], at[1]);
  run(s.game, HERO_RULES.arriveSeconds + 0.1);
  const hero = heroes(s.w)[0] as Hero;
  return { ...s, home, hero };
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Silver in the hoard plus silver held on bounties. */
function held(w: World): number {
  return w.town.silver + w.bounties.reduce((n, b) => n + b.silver, 0);
}

describe('arrivals', () => {
  it('a lodge brings a huscarl after 4 seconds, and a hide a hunter', () => {
    const { game, w, log, lines } = setup();
    const lodge = placeBuilding(w, 'lodge', LODGE[0], LODGE[1]);
    const hide = placeBuilding(w, 'hide', HIDE[0], HIDE[1]);
    run(game, HERO_RULES.arriveSeconds - 0.1);
    expect(countHeroes(w)).toBe(0);
    expect(lodge.heroT).toBeGreaterThan(0);
    run(game, 0.2);
    const [a, b] = heroes(w) as [Hero, Hero];
    expect(a).toMatchObject({ kind: 'huscarl', level: 1, hp: 60, maxHp: 60, state: 'idle' });
    expect(b).toMatchObject({ kind: 'hunter', level: 1, hp: 35, maxHp: 35 });
    expect(lodge.heroId).toBe(a.id);
    expect(hide.heroId).toBe(b.id);
    expect(HERO_NAMES.huscarl).toContain(a.name);
    expect(HERO_NAMES.hunter).toContain(b.name);
    expect(log).toEqual([`arrived huscarl ${a.name}`, `arrived hunter ${b.name}`]);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain(a.name);
  });

  it('a site under construction brings nobody', () => {
    const { game, w } = setup();
    placeBuilding(w, 'lodge', LODGE[0], LODGE[1], 99);
    run(game, 10);
    expect(countHeroes(w)).toBe(0);
  });

  it('a replacement with a new name comes 30 seconds after a death', () => {
    const { game, w, home, hero, log } = withHero('lodge');
    const first = hero.name;
    damageHero(w, hero, 999);
    expect(home.heroId).toBe(0);
    expect(home.heroT).toBe(HERO_RULES.replaceSeconds);
    run(game, HERO_RULES.replaceSeconds - 0.2);
    expect(countHeroes(w)).toBe(0);
    run(game, 0.4);
    const next = heroes(w)[0] as Hero;
    expect(next.name).not.toBe(first);
    expect(home.heroId).toBe(next.id);
    expect(log).toEqual([
      `arrived huscarl ${first}`,
      `died ${first}`,
      `arrived huscarl ${next.name}`,
    ]);
  });

  it('names never repeat in a reign, and run to "II" when the list is spent', () => {
    const { game, w, hero } = withHero('lodge');
    const names = [hero.name];
    for (let i = 0; i < HERO_NAMES.huscarl.length; i++) {
      damageHero(w, heroes(w)[0] as Hero, 999);
      run(game, HERO_RULES.replaceSeconds + 0.1);
      names.push((heroes(w)[0] as Hero).name);
    }
    expect(new Set(names).size).toBe(names.length);
    expect([...names.slice(0, -1)].sort()).toEqual([...HERO_NAMES.huscarl].sort());
    expect(names.at(-1)).toMatch(/ II$/);
  });

  it('a razed or wrecked lodge sends its hero away without a death', () => {
    const { game, w, home, log } = withHero('lodge');
    removeBuilding(w, home);
    game.step(DT);
    game.step(DT);
    expect(w.heroes.count).toBe(0);
    expect(log.filter((l) => l.startsWith('died'))).toEqual([]);
  });

  it('the Old Sword: the first hero of the reign arrives at level 2, the next does not', () => {
    const { game, w, hero } = withHero('lodge', ['oldsword']);
    expect(hero).toMatchObject({ level: 2, xp: HERO_RULES.levelXp[0], maxHp: 78, hp: 78 });
    placeBuilding(w, 'hide', HIDE[0], HIDE[1]);
    run(game, HERO_RULES.arriveSeconds + 0.1);
    expect(heroes(w)[1]).toMatchObject({ kind: 'hunter', level: 1 });
  });

  it('lodges beyond eight wait, so a full fyrd always fits in the pool', () => {
    const { game, w } = setup();
    for (let i = 0; i < 10; i++) placeBuilding(w, 'lodge', i, 8);
    run(game, HERO_RULES.arriveSeconds + 1);
    expect(countHeroes(w)).toBe(MAX_HEROES - DOOM_RULES.fyrdMax);
    w.town.folk = 60;
    w.events.emit('doomProclaimed', { id: 'fyrd' });
    run(game, 1);
    expect(heroes(w)).toHaveLength(MAX_HEROES);
    expect(w.heroes.droppedSpawns).toBe(0);
  });
});

describe('defending', () => {
  it('a huscarl kills a wolf near a farm and gains xp', () => {
    const { game, w, hero } = withHero('lodge');
    placeBuilding(w, 'farm', FARM[0], FARM[1]);
    const wolf = foeOn(w, 'wolf', FARM);
    run(game, 0.5);
    expect(hero.state).toBe('defend');
    expect(hero.targetFoe).toBe(wolf.id);
    run(game, 6);
    expect(wolf.active).toBe(false);
    expect(hero).toMatchObject({ xp: 1, kills: 1, level: 1 });
    run(game, 0.5);
    expect(hero.state).toBe('idle');
  });

  it('ignores a foe more than 4 plots from every building', () => {
    const { game, w, hero } = withHero('lodge');
    const wolf = foeOn(w, 'wolf', FAR);
    run(game, 3);
    expect(hero.state).toBe('idle');
    expect(wolf.hp).toBe(FOES.wolf.hp);
  });

  it('three kills make level 2 with more hp; nine make level 3 with a byname', () => {
    const { game, w, hero, log, sfx, lines } = withHero('lodge');
    const short = hero.name;
    placeBuilding(w, 'farm', FARM[0], FARM[1]);
    for (let i = 0; i < 3; i++) foeOn(w, 'wolf', FARM, 1);
    hero.hp = 40;
    run(game, 8);
    expect(hero).toMatchObject({ level: 2, xp: 3, kills: 3, maxHp: 78, hp: 78, name: short });
    expect(log).toContain(`leveled ${short} 2`);
    expect(sfx).toContain('level_up');
    expect(reignRecords(w)).toEqual([]);

    for (let i = 0; i < 6; i++) foeOn(w, 'wolf', FARM, 1);
    run(game, 10);
    expect(hero).toMatchObject({ level: 3, xp: 9, kills: 9, maxHp: 96, hp: 96 });
    const byname = BYNAMES.find((b) => hero.name === `${short} ${b}`);
    expect(byname).toBeDefined();
    expect(shortName(hero)).toBe(short);
    expect(log).toContain(`leveled ${hero.name} 3`);
    expect(lines.at(-1)).toBe(`Now they say ${hero.name}.`);
    expect(reignRecords(w)).toEqual([
      { id: hero.id, name: hero.name, kind: 'huscarl', kills: 9, year: 1 },
    ]);

    // The record keeps counting, and outlives the hero.
    foeOn(w, 'wolf', FARM, 1);
    run(game, 3);
    damageHero(w, hero, 999);
    expect(reignRecords(w)[0]).toMatchObject({ kills: 10 });
  });

  it('a hunter shoots from range, and backs off from a foe at its feet', () => {
    const { game, w, hero, shots, sfx } = withHero('hide');
    const ettin = foeAt(w, 'ettin', hero.x + 100, hero.y, 9999);
    run(game, 5);
    expect(dist(hero, ettin)).toBeCloseTo(HEROES.hunter.reach * 0.8, 0);
    expect(shots()).toBeGreaterThanOrEqual(3);
    expect(sfx).toContain('arrow');
    expect(ettin.hp).toBe(9999 - shots() * HEROES.hunter.dmg);

    const wolf = foeAt(w, 'wolf', hero.x + 6, hero.y, 9999);
    const x = hero.x;
    run(game, 0.5);
    expect(hero.x).toBeLessThan(x - 8);
    run(game, 1);
    expect(dist(hero, wolf)).toBeGreaterThanOrEqual(14);
  });

  it('only a hunter goes for a foe in the air', () => {
    const lodge = withHero('lodge');
    const wyrm = foeOn(lodge.w, 'hrimfang', [2, 9]);
    wyrm.state = 'air';
    run(lodge.game, 4);
    expect(lodge.hero.state).toBe('idle');
    expect(wyrm.hp).toBe(FOES.hrimfang.hp);

    const hide = withHero('hide');
    const other = foeOn(hide.w, 'hrimfang', [2, 9]);
    other.state = 'air';
    run(hide.game, 4);
    expect(other.hp).toBeLessThan(FOES.hrimfang.hp);
  });

  it('a badly hurt hero goes home, heals, and only then fights again', () => {
    const { game, w, hero } = withHero('lodge');
    placeBuilding(w, 'farm', FARM[0], FARM[1]);
    const wolf = foeOn(w, 'wolf', FARM, 9999);
    run(game, 3);
    expect(wolf.hp).toBeLessThan(9999);
    hero.hp = hero.maxHp * HERO_RULES.retreatAt - 1;
    game.step(DT);
    expect(hero.state).toBe('rest');
    expect(heroStatus(hero)).toBe('Hurt. Resting at home.');
    run(game, 3);
    const struck = wolf.hp;
    const hp = hero.hp;
    run(game, 2);
    expect(wolf.hp).toBe(struck);
    expect(hero.hp).toBeCloseTo(hp + 2 * HERO_RULES.healHome, 0);
    run(game, 6);
    expect(hero.state).toBe('defend');
    expect(hero.hp).toBeGreaterThanOrEqual(hero.maxHp * HERO_RULES.rested);
    run(game, 3);
    expect(wolf.hp).toBeLessThan(struck);
  });

  it('an idle hero ambles at half speed and mends slowly', () => {
    const { game, hero } = withHero('lodge');
    hero.hp = 30;
    let fastest = 0;
    for (let i = 0; i < 20 * 60; i++) {
      game.step(DT);
      fastest = Math.max(fastest, Math.hypot(hero.x - hero.prevX, hero.y - hero.prevY) / DT);
    }
    expect(fastest).toBeCloseTo(HEROES.huscarl.speed / 2, 3);
    expect(hero.hp).toBeCloseTo(30 + 20 * HERO_RULES.healIdle, 0);
  });
});

describe('bounties', () => {
  it('a hero ignores a bounty below its price and takes one at or above it', () => {
    const { game, w, hero, log, paid } = withHero('lodge');
    w.town.silver = 100;
    w.town.favor.thegns = FAVOR.bane;
    expect(heroPrice(w, 1)).toBe(40);
    const wolf = foeOn(w, 'wolf', FAR);
    issue(w, { type: 'bounty', target: 'foe', targetId: wolf.id });
    run(game, 3);
    expect(bountyOn(w, 'foe', wolf.id)).toBe(20);
    expect(w.town.silver).toBe(80);
    expect(hero.state).toBe('idle');

    issue(w, { type: 'bounty', target: 'foe', targetId: wolf.id });
    run(game, 0.5);
    expect(bountyOn(w, 'foe', wolf.id)).toBe(40);
    expect(hero.state).toBe('bounty');
    expect(heroStatus(hero)).toBe('Out after a bounty.');
    run(game, 12);
    expect(wolf.active).toBe(false);
    expect(log).toEqual([
      `arrived huscarl ${hero.name}`,
      'posted foe 20',
      'posted foe 40',
      `paid ${hero.name} 40`,
    ]);
    expect(w.bounties).toEqual([]);
    expect(w.town.silver).toBe(60);
    expect(paid() + held(w)).toBe(100);
  });

  it('heroes go for the richest bounty they would take', () => {
    const { game, w, hero } = withHero('lodge');
    w.town.silver = 100;
    const poor = foeOn(w, 'wolf', FAR, 9999);
    const rich = foeOn(w, 'wolf', [9, 0], 9999);
    issue(w, { type: 'bounty', target: 'foe', targetId: poor.id });
    issue(w, { type: 'bounty', target: 'foe', targetId: rich.id });
    issue(w, { type: 'bounty', target: 'foe', targetId: rich.id });
    run(game, 1);
    expect(hero.targetFoe).toBe(rich.id);
  });

  it('defending comes before a bounty', () => {
    const { game, w, hero } = withHero('lodge');
    w.town.silver = 100;
    const far = foeOn(w, 'wolf', FAR, 9999);
    issue(w, { type: 'bounty', target: 'foe', targetId: far.id });
    run(game, 1);
    expect(hero.state).toBe('bounty');
    const near = foeOn(w, 'wolf', [2, 9]);
    run(game, 0.5);
    expect(hero.state).toBe('defend');
    expect(hero.targetFoe).toBe(near.id);
  });

  it('clearing a lair pays out', () => {
    const { game, w, hero, log, paid, sfx } = withHero('lodge');
    w.town.silver = 50;
    const den = w.lairs[0] as Lair;
    issue(w, { type: 'bounty', target: 'lair', targetId: den.id });
    run(game, 1);
    expect(hero).toMatchObject({ state: 'bounty', targetLair: den.id });
    expect(heroStatus(hero)).toBe('Out to clear a lair, for silver.');
    run(game, 8 + (LAIRS.den.hp / HEROES.huscarl.dmg) * HEROES.huscarl.attackEvery);
    expect(den.cleared).toBe(true);
    expect(w.lairsCleared).toBe(1);
    expect(log.slice(1)).toEqual([
      'posted lair 20',
      `paid ${hero.name} 20`,
      `cleared den by ${hero.id}`,
    ]);
    expect(sfx.filter((s) => s === 'coins')).toHaveLength(2);
    expect(w.bounties).toEqual([]);
    expect(paid() + held(w)).toBe(50);
    run(game, 1);
    expect(hero.state).toBe('idle');
  });

  it('a hunter clears a lair with arrows', () => {
    const { game, w, shots } = withHero('hide');
    w.town.silver = 50;
    const den = w.lairs[0] as Lair;
    issue(w, { type: 'bounty', target: 'lair', targetId: den.id });
    run(game, 20);
    expect(den.cleared).toBe(true);
    expect(shots()).toBe(LAIRS.den.hp / HEROES.hunter.dmg);
  });

  it('the silver comes back if a tower gets the kill', () => {
    const { game, w, paid, log } = setup();
    w.town.silver = 50;
    const tower = placeBuilding(w, 'tower', 5, 8);
    tower.staff = 1;
    const wolf = foeOn(w, 'wolf', [5, 10]);
    issue(w, { type: 'bounty', target: 'foe', targetId: wolf.id });
    game.step(DT);
    expect(w.town.silver).toBe(30);
    run(game, 4);
    expect(wolf.active).toBe(false);
    expect(w.town.silver).toBe(50);
    expect(w.bounties).toEqual([]);
    expect(paid()).toBe(0);
    expect(log).toEqual(['posted foe 20']);
  });

  it('the silver comes back if the target flees or simply vanishes', () => {
    const { game, w, paid } = setup();
    w.town.silver = 50;
    const a = foeOn(w, 'raider', FAR);
    const b = foeOn(w, 'wolf', FAR);
    issue(w, { type: 'bounty', target: 'foe', targetId: a.id });
    issue(w, { type: 'bounty', target: 'foe', targetId: b.id });
    game.step(DT);
    expect(w.town.silver).toBe(10);
    w.foes.release(a);
    w.events.emit('foeFled', { id: a.id, kind: 'raider', loot: 0 });
    expect(w.town.silver).toBe(30);
    w.foes.release(b);
    game.step(DT);
    expect(w.town.silver).toBe(50);
    expect(w.bounties).toEqual([]);
    expect(paid()).toBe(0);
  });

  it('rejects a missing target, an empty hoard and a fifth head', () => {
    const { game, w, log, sfx } = setup();
    const den = w.lairs[0] as Lair;
    w.town.silver = 10;
    issue(w, { type: 'bounty', target: 'foe', targetId: 999 });
    issue(w, { type: 'bounty', target: 'lair', targetId: 999 });
    issue(w, { type: 'bounty', target: 'lair', targetId: den.id });
    game.step(DT);
    expect(log).toEqual(['rejected noTarget', 'rejected noTarget', 'rejected cost']);
    expect(sfx).toEqual(['reject', 'reject', 'reject']);
    expect(w.town.silver).toBe(10);

    log.length = 0;
    w.town.silver = 200;
    const foes = [0, 1, 2, 3, 4].map(() => foeOn(w, 'wolf', FAR));
    for (const f of foes) issue(w, { type: 'bounty', target: 'foe', targetId: f.id });
    // Adding to a head already on the board is still allowed.
    issue(w, { type: 'bounty', target: 'foe', targetId: (foes[0] as Foe).id });
    game.step(DT);
    expect(w.bounties).toHaveLength(HERO_RULES.maxBounties);
    expect(log.filter((l) => l.startsWith('rejected'))).toEqual(['rejected noTarget']);
    expect(bountyOn(w, 'foe', (foes[0] as Foe).id)).toBe(40);
    expect(bountyOn(w, 'foe', (foes[4] as Foe).id)).toBe(0);
    expect(held(w)).toBe(200);

    den.cleared = true;
    issue(w, { type: 'bounty', target: 'lair', targetId: den.id });
    game.step(DT);
    expect(log.at(-1)).toBe('rejected noTarget');
  });
});

describe('the fyrd', () => {
  it('musters one fyrdman per so many folk, up to the cap, for a while', () => {
    const { fyrdPerFolk, fyrdMax } = DOOM_RULES;
    for (const [folk, want] of [
      [fyrdPerFolk - 1, 0],
      [fyrdPerFolk * (fyrdMax - 2) + 1, fyrdMax - 2],
      [fyrdPerFolk * fyrdMax, fyrdMax],
      [fyrdPerFolk * fyrdMax * 4, fyrdMax],
    ] as const) {
      const { game, w, log } = setup();
      w.town.folk = folk;
      w.events.emit('doomProclaimed', { id: 'fyrd' });
      const fyrd = heroes(w);
      expect(fyrd).toHaveLength(want);
      for (const h of fyrd) {
        expect(h).toMatchObject({
          kind: 'fyrd',
          name: HEROES.fyrd.name,
          hp: HEROES.fyrd.hp,
          level: 1,
        });
      }
      expect(countHeroes(w)).toBe(0);
      run(game, DOOM_RULES.fyrdSeconds - 0.5);
      expect(heroes(w)).toHaveLength(want);
      run(game, 1);
      expect(w.heroes.count).toBe(0);
      expect(log).toEqual([]);
    }
  });

  it('fyrdmen defend, keep no tally, and neither rest nor hunt bounties', () => {
    const { game, w } = setup();
    w.town.folk = 9;
    w.town.silver = 100;
    w.events.emit('doomProclaimed', { id: 'fyrd' });
    const far = foeOn(w, 'wolf', FAR);
    issue(w, { type: 'bounty', target: 'foe', targetId: far.id });
    const fyrd = heroes(w);
    (fyrd[0] as Hero).hp = 1;
    run(game, 2);
    expect(fyrd.map((h) => h.state)).toEqual(['idle', 'idle', 'idle']);
    expect(heroStatus(fyrd[0] as Hero)).toBe('Standing ready at the hall.');

    const wolf = foeOn(w, 'wolf', [2, 8]);
    run(game, 0.5);
    expect(fyrd.map((h) => h.state)).toEqual(['defend', 'defend', 'defend']);
    run(game, 6);
    expect(wolf.active).toBe(false);
    for (const h of fyrd) expect(h).toMatchObject({ xp: 0, kills: 0, level: 1 });
    expect(far.active).toBe(true);
  });

  it('the other doom ids muster nobody', () => {
    const { w } = setup();
    w.town.folk = 30;
    w.events.emit('doomProclaimed', { id: 'feast' });
    expect(w.heroes.count).toBe(0);
  });
});

describe('heroDamage', () => {
  it('multiplies base damage by level, the smithy and the thegns', () => {
    const { w, hero } = withHero('lodge');
    expect(heroDamage(w, hero)).toBe(8);
    hero.level = 2;
    expect(heroDamage(w, hero)).toBeCloseTo(8 * 1.3);
    hero.level = 1;
    const smithy = placeBuilding(w, 'smithy', 2, 9);
    expect(heroDamage(w, hero)).toBe(8);
    smithy.staff = 1;
    expect(heroDamage(w, hero)).toBe(8 * HERO_RULES.smithyMul);
    w.town.favor.thegns = FAVOR.boon;
    expect(heroDamage(w, hero)).toBeCloseTo(8 * HERO_RULES.smithyMul * FAVOR.thegnsBoon);
    w.perks.anvil = true;
    expect(heroDamage(w, hero)).toBeCloseTo(8 * HEIRLOOM_RULES.anvilMul * FAVOR.thegnsBoon);
  });

  it('is what a blow actually does', () => {
    const { game, w, hero } = withHero('lodge');
    placeBuilding(w, 'smithy', 2, 9).staff = 1;
    const ettin = foeOn(w, 'ettin', [1, 9], 9999);
    let blows = 0;
    w.events.on('hit', (e) => {
      blows++;
      expect(e.dmg).toBe(10);
    });
    run(game, 6);
    expect(blows).toBeGreaterThan(2);
    expect(ettin.hp).toBe(9999 - blows * 10);
    expect(hero.attackT).toBeGreaterThan(0);
  });
});

describe('heroStatus', () => {
  it('fits the card in every state', () => {
    const { hero } = withHero('lodge');
    for (const state of ['idle', 'defend', 'bounty', 'rest'] as const) {
      for (const kind of ['huscarl', 'fyrd'] as const) {
        for (const targetLair of [0, 5]) {
          const line = heroStatus({ ...hero, state, kind, targetLair });
          expect(line.length).toBeGreaterThan(0);
          expect(line.length).toBeLessThanOrEqual(HERO_STATUS_MAX);
        }
      }
    }
  });
});

describe('a town with a lodge, a hide and a tower', () => {
  it('beats a party of four wolves without losing a hero', () => {
    const { game, w, log } = setup();
    placeBuilding(w, 'lodge', LODGE[0], LODGE[1]);
    placeBuilding(w, 'hide', HIDE[0], HIDE[1]);
    placeBuilding(w, 'tower', 2, 9).staff = 1;
    placeBuilding(w, 'farm', FARM[0], FARM[1]);
    run(game, HERO_RULES.arriveSeconds + 0.1);
    const wolves = [0, 1, 2, 3].map((i) => foeAt(w, 'wolf', tileCx(0) + i * 5, tileCy(10)));
    // The foes module is another ticket: these wolves stand on the farm's doorstep and
    // bite whichever hero is within reach, as its design says they will.
    for (let i = 0; i < 30 * 60 && w.foes.count > 0; i++) {
      for (const f of wolves) {
        if (!f.active) continue;
        f.attackT -= DT;
        const prey = heroes(w).find((h) => dist(h, f) <= 12);
        if (prey && f.attackT <= 0) {
          f.attackT = FOES.wolf.attackEvery;
          damageHero(w, prey, FOES.wolf.dmg);
        }
      }
      game.step(DT);
    }
    expect(wolves.map((f) => f.active)).toEqual([false, false, false, false]);
    expect(log.filter((l) => l.startsWith('died'))).toEqual([]);
    expect(countHeroes(w)).toBe(2);
    expect(w.heroes.droppedSpawns).toBe(0);
  });
});

describe('the whole sim', () => {
  it('wires heroes and towers into a headless reign', () => {
    const game = createHeadlessGame({ seed: 'heroes-whole' });
    const w = game.world;
    const lodge = placeBuilding(w, 'lodge', LODGE[0], LODGE[1]);
    placeBuilding(w, 'tower', 2, 9);
    run(game, HERO_RULES.arriveSeconds + 0.2);
    expect(countHeroes(w)).toBe(1);
    const hero = heroes(w)[0] as Hero;
    expect(lodge.heroId).toBe(hero.id);
    const wolf = foeOn(w, 'wolf', [2, 10], 9999);
    run(game, 8);
    expect(findFoe(w, wolf.id)?.hp).toBeLessThan(9999);
    expect(w.heroes.droppedSpawns).toBe(0);
  });

  it('is deterministic', () => {
    const play = () => {
      const { game, w } = withHero('lodge');
      placeBuilding(w, 'hide', HIDE[0], HIDE[1]);
      for (let i = 0; i < 9; i++) foeOn(w, 'wolf', FARM, 1);
      run(game, 20);
      return heroes(w).map((h: Hero) => [h.name, h.level, h.x, h.y, h.hp]);
    };
    expect(play()).toEqual(play());
  });
});
