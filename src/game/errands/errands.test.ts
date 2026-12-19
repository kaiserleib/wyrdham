import { describe, expect, it } from 'vitest';
import { ERRAND_LINES, ERRAND_RULES, UNLOCK_LINES } from '../../content/errands';
import { SHIRES, type ShireDef } from '../../content/shires';
import { GOLDLEAF } from '../../gfx/palette';
import { needMet } from '../../sim/queries';
import type { Errand, Hero } from '../../sim/types';
import { createWorld, placeBuilding, type World } from '../../sim/world';
import { createHeadlessGame, type Game } from '../game';
import { currentErrand, plotLit, pulseColor, skipErrands } from './index';

const DT = 1 / 60;

const CHAIN: readonly Errand[] = [
  {
    text: 'Raise a cot',
    need: { building: { kind: 'cot', count: 1 } },
    reward: { wood: 10 },
    renown: 10,
    say: 'Folk need beds.',
    hold: true,
  },
  {
    text: 'Have 500 wood',
    need: { wood: 500 },
    reward: { silver: 5, ceorls: 5 },
    renown: 20,
    unlocks: ['well', 'fisher'],
  },
  {
    text: 'Slay a foe',
    need: { kills: 1 },
    renown: 30,
    unlocks: ['well', 'market'],
    plots: [
      [5, 3],
      [1, 1],
    ],
  },
];

function shire(errands: readonly Errand[] | undefined): ShireDef {
  return { ...SHIRES.meadowham, errands };
}

function reign(errands: readonly Errand[] | null = CHAIN) {
  const game = createHeadlessGame({ seed: 'errands', shireDef: shire(errands ?? undefined) });
  const w = game.world;
  const log: string[] = [];
  w.events.on('errandStarted', (e) => log.push(`started ${e.index}`));
  w.events.on('errandDone', (e) => log.push(`done ${e.index}`));
  w.events.on('buildingUnlocked', (e) => log.push(`unlocked ${e.kind}`));
  w.events.on('chronicle', (e) => {
    if (!/year|Yule/.test(e.text)) log.push(`${e.tone}: ${e.text}`);
  });
  w.events.on('sfx', (e) => {
    if (e.id === 'goal') log.push('sfx goal');
  });
  return { game, w, log };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

function hero(w: World, kind: Hero['kind'], level: 1 | 2 | 3): Hero {
  const h = w.heroes.spawn() as Hero;
  h.id = w.nextId();
  h.kind = kind;
  h.level = level;
  return h;
}

describe('needs', () => {
  it('wood is the store', () => {
    const w = createWorld();
    w.town.wood = 39;
    expect(needMet(w, { wood: 40 })).toBe(false);
    w.town.wood = 40;
    expect(needMet(w, { wood: 40 })).toBe(true);
  });

  it('heroLevel wants a living huscarl or hunter that good; the fyrd does not count', () => {
    const w = createWorld();
    expect(needMet(w, { heroLevel: 1 })).toBe(false);
    hero(w, 'fyrd', 3);
    expect(needMet(w, { heroLevel: 1 })).toBe(false);
    const h = hero(w, 'hunter', 2);
    expect(needMet(w, { heroLevel: 2 })).toBe(true);
    expect(needMet(w, { heroLevel: 3 })).toBe(false);
    h.active = false;
    expect(needMet(w, { heroLevel: 1 })).toBe(false);
  });

  it.each(['kills', 'bounties', 'oaths', 'dooms'] as const)('%s reads the reign counter', (k) => {
    const w = createWorld();
    expect(needMet(w, { [k]: 2 })).toBe(false);
    w.run.stats[k] = 2;
    expect(needMet(w, { [k]: 2 })).toBe(true);
    // One field per need: the other counters are not looked at.
    for (const other of ['kills', 'bounties', 'oaths', 'dooms'] as const) {
      if (other !== k) expect(needMet(w, { [other]: 1 })).toBe(false);
    }
  });
});

describe('the chain', () => {
  it('starts the first errand on the first tick, with the staged kinds held back', () => {
    const { game, w, log } = reign();
    expect(w.errand).toEqual({ index: -1, done: 0 });
    expect(currentErrand(w)).toBeNull();
    for (const k of ['well', 'fisher', 'market'] as const) expect(w.offered).not.toContain(k);
    expect(w.offered).toContain('cot');
    game.step(DT);
    expect(w.errand.index).toBe(0);
    expect(currentErrand(w)).toBe(CHAIN[0]);
    expect(log).toEqual(['started 0']);
  });

  it('a hold stops the calendar until the errand is done, and the town still builds', () => {
    const { game, w, log } = reign();
    run(game, 5);
    expect(w.clockHeld).toBe(true);
    expect(w.run.time).toBe(0);
    expect(w.cal.dayCount).toBe(0);
    const wood = w.town.wood;
    placeBuilding(w, 'cot', 1, 6, 1);
    run(game, 0.5);
    expect(w.errand.index).toBe(0);
    run(game, 1);
    expect(w.clockHeld).toBe(false);
    expect(w.errand).toEqual({ index: -1, done: 1 });
    expect(w.town.wood).toBe(wood + 10);
    expect(w.run.errandRenown).toBe(10);
    expect(log).toEqual(['started 0', 'done 0', 'sfx goal', 'good: Done: Raise a cot']);
    expect(w.run.time).toBeGreaterThan(0);
  });

  it('a hold lets go after its cap, and the errand stays', () => {
    const { game, w } = reign();
    run(game, ERRAND_RULES.holdMax - 0.5);
    expect(w.clockHeld).toBe(true);
    expect(w.run.time).toBe(0);
    run(game, 1);
    expect(w.clockHeld).toBe(false);
    expect(w.errand.index).toBe(0);
    run(game, 3);
    expect(w.run.time).toBeGreaterThan(2);
    // Done late is still done.
    placeBuilding(w, 'cot', 1, 6);
    run(game, 0.5);
    expect(w.errand.done).toBe(1);
  });

  it('the next starts a day later and brings its buildings', () => {
    const { game, w, log } = reign();
    game.step(DT);
    placeBuilding(w, 'cot', 1, 6);
    run(game, 0.5);
    log.length = 0;
    expect(w.errand.index).toBe(-1);
    run(game, ERRAND_RULES.gapDays - 0.4);
    expect(w.errand.index).toBe(-1);
    expect(w.offered).not.toContain('well');
    run(game, 0.5);
    expect(w.errand.index).toBe(1);
    expect(w.clockHeld).toBe(false);
    expect(w.offered).toContain('well');
    expect(w.offered).toContain('fisher');
    expect(w.offered).not.toContain('market');
    expect(log).toEqual([
      'unlocked well',
      `good: ${UNLOCK_LINES.well}`,
      'unlocked fisher',
      `good: ${UNLOCK_LINES.fisher}`,
      'started 1',
    ]);
  });

  it('pays the reward, banks the renown and counts it as the renown part', () => {
    const { game, w } = reign();
    game.step(DT);
    placeBuilding(w, 'cot', 1, 6);
    run(game, 2);
    expect(w.errand.index).toBe(1);
    const silver = w.town.silver;
    const favor = w.town.favor.ceorls;
    w.town.wood = 500;
    run(game, 0.5);
    expect(w.errand.done).toBe(2);
    expect(w.town.silver).toBe(silver + 5);
    expect(w.town.favor.ceorls).toBe(favor + 5);
    expect(w.run.errandRenown).toBe(30);
  });

  it('an errand a year old is let lie: no reward, and the next one starts', () => {
    const { game, w, log } = reign();
    game.step(DT);
    placeBuilding(w, 'cot', 1, 6);
    run(game, 2);
    log.length = 0;
    const silver = w.town.silver;
    run(game, ERRAND_RULES.passDays - 1);
    expect(w.errand.index).toBe(1);
    run(game, 1.5);
    expect(log).toContain(`plain: ${ERRAND_LINES.passed}`);
    expect(log).not.toContain('done 1');
    run(game, ERRAND_RULES.gapDays);
    expect(w.errand).toEqual({ index: 2, done: 1 });
    expect(w.run.errandRenown).toBe(10);
    expect(w.town.silver).toBeLessThanOrEqual(silver + 40);
    // `well` came with the errand before: it is not announced twice.
    expect(log.filter((l) => l.startsWith('unlocked'))).toEqual(['unlocked market']);
  });

  it('after the last errand nothing is active, for good', () => {
    const { game, w, log } = reign([CHAIN[2] as Errand]);
    game.step(DT);
    expect(w.errand.index).toBe(0);
    w.run.stats.kills = 1;
    run(game, 0.5);
    expect(w.errand).toEqual({ index: -1, done: 1 });
    expect(w.run.errandRenown).toBe(30);
    run(game, 10);
    expect(w.errand.index).toBe(-1);
    expect(currentErrand(w)).toBeNull();
    expect(log.filter((l) => l.startsWith('started'))).toEqual(['started 0']);
  });

  it('a shire with no errands offers everything and says nothing', () => {
    for (const none of [null, []]) {
      const { game, w, log } = reign(none);
      expect([...w.offered].sort()).toEqual([...SHIRES.meadowham.buildings].sort());
      run(game, 5);
      expect(log).toEqual([]);
      expect(w.errand).toEqual({ index: -1, done: 0 });
      expect(w.clockHeld).toBe(false);
      expect(w.run.time).toBeGreaterThan(4.9);
    }
  });

  it('skipErrands plays a shire as if it had none', () => {
    const game = createHeadlessGame({ seed: 'errands' });
    const w = game.world;
    const offered = w.offered;
    expect(offered).not.toContain('market');
    skipErrands(w);
    expect(w.offered).toBe(offered);
    expect([...offered].sort()).toEqual([...SHIRES.meadowham.buildings].sort());
    let started = 0;
    w.events.on('errandStarted', () => started++);
    run(game, 5);
    expect(started).toBe(0);
    expect(w.clockHeld).toBe(false);
    expect(w.run.time).toBeGreaterThan(4.9);
  });
});

describe('the plot pulse', () => {
  it('lights open ground and a standing lair, not a built plot or a cleared lair', () => {
    const w = createWorld();
    expect(plotLit(w, 5, 3)).toBe(true);
    placeBuilding(w, 'farm', 5, 3);
    expect(plotLit(w, 5, 3)).toBe(false);
    expect(plotLit(w, 1, 1)).toBe(true);
    (w.lairs[0] as { cleared: boolean }).cleared = true;
    expect(plotLit(w, 1, 1)).toBe(false);
    expect(plotLit(w, -1, 0)).toBe(false);
  });

  it('is always some step of the gold ramp, and comes round every pulse', () => {
    const gold: string[] = Object.values(GOLDLEAF);
    const seen = new Set<string>();
    for (let t = 0.01; t < ERRAND_RULES.pulseSeconds; t += 0.05) {
      const c = pulseColor(t);
      expect(gold).toContain(c);
      expect(pulseColor(t + ERRAND_RULES.pulseSeconds * 3)).toBe(c);
      seen.add(c);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
});
