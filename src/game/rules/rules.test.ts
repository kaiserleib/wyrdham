import { describe, expect, it } from 'vitest';
import { FAVOR, REIGN_SECONDS, RENOWN } from '../../content/economy';
import { SHIRES } from '../../content/shires';
import { damageBuilding } from '../../sim/combat';
import type { Building, HeroKind, ShireId } from '../../sim/types';
import { placeBuilding, removeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { createGame, createHeadlessGame } from '../game';
import { renownOf, rulesModule, startRun, summary } from './index';

const DT = 1 / 60;

function setup(shire: ShireId = 'meadowham', modules = [calendarModule, rulesModule]) {
  const game = createGame({ seed: 'rules', shire, modules });
  const log: string[] = [];
  const ev = game.world.events;
  ev.on('runStarted', (e) => log.push(`started ${e.time}`));
  ev.on('songRequested', (e) => log.push(`song ${e.id}`));
  ev.on('charterGoalMet', (e) => log.push(`goal ${e.index}`));
  ev.on('chronicle', (e) => log.push(`chronicle ${e.tone} ${e.text}`));
  ev.on('scoreChanged', (e) => log.push(`score ${e.score} ${e.delta}`));
  ev.on('sfx', (e) => log.push(`sfx ${e.id}`));
  ev.on('reignEnded', (e) => log.push(`ended ${e.cause} ${e.victory} ${e.renown}`));
  ev.on('runOver', (e) => log.push(`over ${e.victory}`));
  return { game, w: game.world, log };
}

/** Steps a whole day (and one tick, so the day's recount has certainly run). */
function day(game: { step(dt: number): void }, days = 1): void {
  for (let i = 0; i < days * 60 + 1; i++) game.step(DT);
}

function house(w: World, tx: number, level: 1 | 2 | 3, buildT = 0): Building {
  const b = placeBuilding(w, 'cot', tx, 0, buildT);
  b.level = level;
  return b;
}

function hero(w: World, kind: HeroKind, level: 1 | 2 | 3): void {
  const h = w.heroes.spawn();
  if (!h) throw new Error('hero pool full');
  h.id = w.nextId();
  h.kind = kind;
  h.level = level;
}

/** A town worth nothing: every term is then tested on its own. */
function bare(shire: ShireId = 'meadowham'): World {
  const { w } = setup(shire);
  w.town.folk = 0;
  w.town.silver = 0;
  return w;
}

describe('renownOf', () => {
  it('is 0 for a town with nothing', () => {
    expect(renownOf(bare())).toBe(0);
  });

  it('counts folk', () => {
    const w = bare();
    w.town.folk = 7;
    expect(renownOf(w)).toBe(7 * RENOWN.perFolk);
  });

  it('counts crofts and longhouses, not cots or houses still being built', () => {
    const w = bare();
    house(w, 0, 1);
    house(w, 1, 2);
    house(w, 2, 2);
    house(w, 3, 3);
    house(w, 4, 3, 5);
    expect(renownOf(w)).toBe(2 * RENOWN.croft + RENOWN.longhouse);
  });

  it('counts the hoard and floors the half silver', () => {
    const w = bare();
    w.town.silver = 41;
    expect(renownOf(w)).toBe(20);
    w.town.silver = 41.9;
    expect(renownOf(w)).toBe(20);
  });

  it('counts charter goals met', () => {
    const w = bare();
    w.charterMet[1] = true;
    expect(renownOf(w)).toBe(RENOWN.charterGoal);
    w.charterMet[0] = true;
    expect(renownOf(w)).toBe(2 * RENOWN.charterGoal);
  });

  it('counts the terror slain', () => {
    const w = bare();
    w.terror.slain = true;
    expect(renownOf(w)).toBe(RENOWN.terrorSlain);
  });

  it('counts living heroes’ levels above 1, and no fyrd', () => {
    const w = bare();
    hero(w, 'huscarl', 1);
    hero(w, 'hunter', 3);
    hero(w, 'huscarl', 2);
    hero(w, 'fyrd', 3);
    expect(renownOf(w)).toBe(3 * RENOWN.heroLevel);
    w.heroes.release(w.heroes.items[1] as (typeof w.heroes.items)[number]);
    expect(renownOf(w)).toBe(RENOWN.heroLevel);
  });

  it('counts lairs cleared', () => {
    const w = bare();
    w.lairsCleared = 2;
    expect(renownOf(w)).toBe(2 * RENOWN.lairCleared);
  });

  it('counts factions at their boon', () => {
    const w = bare();
    w.town.favor.ceorls = FAVOR.boon;
    w.town.favor.monks = FAVOR.boon - 1;
    w.town.favor.thegns = 100;
    expect(renownOf(w)).toBe(2 * RENOWN.favorBoon);
  });

  it('counts finished rune stones', () => {
    const w = bare();
    placeBuilding(w, 'runestone', 0, 0);
    placeBuilding(w, 'runestone', 1, 0, 3);
    expect(renownOf(w)).toBe(RENOWN.runestone);
  });
});

describe('daily recount', () => {
  it('writes run.score every day and says so only when it changed', () => {
    const { game, w, log } = setup();
    startRun(w);
    w.town.folk = 5;
    w.town.silver = 0;
    day(game);
    expect(w.run.score).toBe(50);
    expect(log).toContain('score 50 50');
    day(game, 2);
    expect(log.filter((l) => l.startsWith('score'))).toEqual(['score 50 50']);
    w.town.folk = 4;
    day(game);
    expect(log.filter((l) => l.startsWith('score'))).toEqual(['score 50 50', 'score 40 -10']);
  });

  it('a goal can be met, lost and met again, and is announced once', () => {
    const { game, w, log } = setup();
    startRun(w);
    w.town.silver = 0;
    w.town.folk = 20;
    day(game);
    expect(w.charterMet).toEqual([true, false]);
    expect(w.run.score).toBe(200 + RENOWN.charterGoal);
    w.town.folk = 19;
    day(game);
    expect(w.charterMet).toEqual([false, false]);
    expect(w.run.score).toBe(190);
    w.town.folk = 21;
    day(game);
    expect(w.charterMet).toEqual([true, false]);
    expect(log.filter((l) => l.startsWith('goal'))).toEqual(['goal 0']);
    expect(log.filter((l) => l === 'sfx goal')).toHaveLength(1);
    expect(log).toContain('chronicle good Charter met: 20 folk.');
  });

  it('does not count between days', () => {
    const { game, w } = setup();
    startRun(w);
    day(game);
    w.town.folk = 30;
    game.step(DT);
    expect(w.charterMet[0]).toBe(false);
  });
});

describe('endings', () => {
  it('startRun announces the reign, asks for the song and can skip ahead', () => {
    const { w, log } = setup();
    startRun(w, 90);
    expect(w.run.time).toBe(90);
    expect(log).toEqual(['started 90', 'song hearth']);
  });

  it('the reign ends in victory at the last Yule, once, after a last count', () => {
    const { game, w, log } = setup('meadowham', [rulesModule]);
    w.town.folk = 20;
    w.town.silver = 0;
    w.run.time = REIGN_SECONDS;
    game.step(DT);
    expect(w.phase).toBe('over');
    expect(w.run).toMatchObject({ victory: true, cause: 'yule', score: 350 });
    const ended = [
      'goal 0',
      'sfx goal',
      'chronicle good Charter met: 20 folk.',
      'score 350 350',
      'ended yule true 350',
      'sfx victory',
      'over true',
    ];
    expect(log).toEqual(ended);
    // Nothing that happens afterwards reopens it.
    const hall = w.buildings.find((b) => b.kind === 'hall') as Building;
    w.events.emit('buildingDestroyed', { id: hall.id, kind: 'hall', tx: hall.tx, ty: hall.ty });
    w.town.folk = 0;
    w.events.emit('dayPassed', { year: 5, season: 3, day: 14 });
    game.step(DT);
    game.step(DT);
    expect(log).toEqual(ended);
    expect(w.run).toMatchObject({ victory: true, cause: 'yule', score: 350 });
  });

  it('the reign is lost when the hall is destroyed', () => {
    const { game, w, log } = setup('meadowham', [rulesModule]);
    w.town.silver = 0;
    const renown = w.town.folk * RENOWN.perFolk;
    const hall = w.buildings.find((b) => b.kind === 'hall') as Building;
    w.events.emit('buildingDestroyed', { id: hall.id, kind: 'cot', tx: 0, ty: 0 });
    expect(w.phase).toBe('play');
    damageBuilding(w, hall, hall.hp);
    expect(w.phase).toBe('over');
    expect(w.run).toMatchObject({ victory: false, cause: 'hallBurned' });
    const ended = [
      `score ${renown} ${renown}`,
      `ended hallBurned false ${renown}`,
      'sfx defeat',
      'over false',
    ];
    expect(log).toEqual(ended);
    w.run.time = REIGN_SECONDS;
    game.step(DT);
    expect(log).toEqual(ended);
    expect(w.run.cause).toBe('hallBurned');
  });

  it('the reign is lost when the last of the folk are gone', () => {
    const { game, w, log } = setup('meadowham', [rulesModule]);
    w.town.silver = 10;
    game.step(DT);
    expect(w.phase).toBe('play');
    w.town.folk = 0;
    game.step(DT);
    game.step(DT);
    expect(w.run).toMatchObject({ victory: false, cause: 'abandoned', score: 5 });
    expect(log).toEqual(['score 5 5', 'ended abandoned false 5', 'sfx defeat', 'over false']);
  });

  it('under god an empty town is not abandoned', () => {
    const { game, w } = setup('meadowham', [rulesModule]);
    w.god = true;
    w.town.folk = 0;
    game.step(DT);
    expect(w.phase).toBe('play');
  });

  it('the hall falling at the last Yule is a defeat', () => {
    const { game, w, log } = setup('meadowham', [rulesModule]);
    const hall = w.buildings.find((b) => b.kind === 'hall') as Building;
    w.run.time = REIGN_SECONDS;
    removeBuilding(w, hall);
    w.events.emit('buildingDestroyed', { id: hall.id, kind: 'hall', tx: hall.tx, ty: hall.ty });
    game.step(DT);
    expect(w.run).toMatchObject({ victory: false, cause: 'hallBurned' });
    expect(log.filter((l) => l.startsWith('ended'))).toHaveLength(1);
  });
});

describe('summary', () => {
  it('matches the world while the reign runs', () => {
    const { game, w } = setup('saltmere');
    startRun(w);
    w.town.folk = 31;
    w.town.silver = 151;
    house(w, 0, 2);
    hero(w, 'hunter', 2);
    w.lairsCleared = 1;
    w.terror.slain = true;
    day(game);
    const s = summary(w);
    expect(s).toMatchObject({
      shire: 'saltmere',
      victory: null,
      cause: null,
      renown: w.run.score,
      goalsMet: 2,
      goldRenown: SHIRES.saltmere.goldRenown,
      terrorSlain: true,
      folk: 31,
      lairsCleared: 1,
    });
    expect(s.goals).toEqual([
      { text: '30 folk', met: true },
      { text: '150 silver in the hoard', met: true },
      { text: '2 heroes', met: false },
    ]);
    expect(s.parts).toEqual([
      { label: 'Folk', amount: 310 },
      { label: 'Crofts', amount: 10 },
      { label: 'Hoard', amount: 75 },
      { label: 'Charter', amount: 300 },
      { label: 'Terror slain', amount: 200 },
      { label: 'Heroes', amount: 20 },
      { label: 'Lairs cleared', amount: 50 },
    ]);
    expect(s.parts.reduce((n, p) => n + p.amount, 0)).toBe(s.renown);
  });

  it('carries how the reign ended', () => {
    const { game, w } = setup('meadowham', [rulesModule]);
    w.run.time = REIGN_SECONDS;
    game.step(DT);
    const s = summary(w);
    expect(s).toMatchObject({ victory: true, cause: 'yule', renown: w.run.score });
    expect(s.goals.map((g) => g.text)).toEqual(SHIRES.meadowham.charter.map((g) => g.text));
  });
});

describe('the whole game', () => {
  it('an idle reign ends at the last Yule with its renown counted', () => {
    const game = createHeadlessGame({ seed: 'idle' });
    const w = game.world;
    const ends: string[] = [];
    w.events.on('reignEnded', (e) => ends.push(`${e.cause} ${e.renown}`));
    w.events.on('runOver', (e) => ends.push(`over ${e.victory}`));
    startRun(w);
    // Nobody answers the four petitions: each waits out its 20 frozen seconds.
    for (let i = 0; i < (REIGN_SECONDS + 90) * 60 && w.phase === 'play'; i++) game.step(DT);
    for (let i = 0; i < 10; i++) game.step(DT);
    expect(w.run).toMatchObject({ victory: true, cause: 'yule' });
    expect(w.run.score).toBe(renownOf(w));
    expect(w.run.score).toBeGreaterThan(0);
    expect(ends).toEqual([`yule ${w.run.score}`, 'over true']);
    expect(summary(w).renown).toBe(w.run.score);
  });
});
