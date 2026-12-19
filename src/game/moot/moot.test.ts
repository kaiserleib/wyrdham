import { describe, expect, it } from 'vitest';
import { idleBot, type Bot } from '../../../tests/sim/bots';
import { runSim } from '../../../tests/sim/harness';
import { FAVOR, REIGN_SECONDS, SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { PROMISE_LINES } from '../../content/lines';
import { DOOM_RULES, DOOMS, MOOT_RULES, PETITIONS, type PetitionDef } from '../../content/moot';
import { OATH_RULES } from '../../content/oaths';
import type { GameEvents } from '../../engine/events';
import { doomSilver } from '../../sim/queries';
import {
  DOOM_IDS,
  FACTIONS,
  type ActivePromise,
  type DoomId,
  type Effect,
  type ShireId,
} from '../../sim/types';
import { issue, placeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { folkModule, titheNow } from '../folk';
import { createGame, type Game } from '../game';
import type { GameModule } from '../module';
import { worksModule } from '../works';
import { applyEffect, favorState, mootModule, promiseText } from './index';

const DT = 1 / 60;
const AUTUMN = 2;
/** The first tick of the petition day in `year`. */
const petitionT = (year: number) =>
  (year - 1) * YEAR_SECONDS + AUTUMN * SEASON_SECONDS + MOOT_RULES.day;

const LOGGED = [
  'petitionRaised',
  'petitionAnswered',
  'promiseJudged',
  'doomProclaimed',
  'tithePaid',
  'commandRejected',
  'chronicle',
  'sfx',
] as const;

type Logged = {
  [K in (typeof LOGGED)[number]]: { type: K } & GameEvents[K];
}[(typeof LOGGED)[number]];

interface Setup {
  game: Game;
  w: World;
  log: Logged[];
  of<K extends Logged['type']>(type: K): Extract<Logged, { type: K }>[];
  run(seconds: number): void;
  /** Runs to the first tick of the next season. */
  season(): void;
  /** Puts a petition before the moot by hand, as the autumn day would. */
  ask(id: string): PetitionDef;
  answer(choice: 0 | 1): void;
  doom(id: DoomId): void;
}

interface SetupOptions {
  startT?: number;
  seed?: string;
  shire?: ShireId;
  /** Extra modules between the calendar and the moot (works, folk). */
  more?: readonly GameModule[];
  /** Modules after the moot (rules). */
  after?: readonly GameModule[];
  /** Let the spring moot sit. Off by default, so the older tests keep their clocks. */
  oaths?: boolean;
}

// The moot alone on the calendar, so the numbers stay exact whatever the town does.
function setup(opts: SetupOptions = {}): Setup {
  const game = createGame({
    seed: opts.seed ?? 'moot',
    shire: opts.shire,
    modules: [
      commandsModule,
      calendarModule,
      ...(opts.more ?? []),
      mootModule,
      ...(opts.after ?? []),
    ],
  });
  const w = game.world;
  if (!opts.oaths) w.shire = { ...w.shire, oathsFrom: 99 };
  const log: Logged[] = [];
  for (const type of LOGGED) {
    w.events.on(type, (e) => log.push({ type, ...e } as Logged));
  }
  w.run.time = opts.startT ?? 0;
  game.step(DT);
  const s: Setup = {
    game,
    w,
    log,
    of: (type) => log.filter((e) => e.type === type) as never,
    run(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
    },
    season() {
      const was = w.cal.season;
      for (let i = 0; w.cal.season === was; i++) {
        if (i > SEASON_SECONDS * 70) throw new Error('the calendar is not moving');
        game.step(DT);
      }
    },
    ask(id) {
      const p = PETITIONS.find((x) => x.id === id);
      if (!p) throw new Error(`no petition ${id}`);
      w.moot.pending = id;
      w.moot.pendingT = 0;
      w.moot.asked.push(id);
      return p;
    },
    answer(choice) {
      issue(w, { type: 'petition', choice });
      game.step(DT);
    },
    doom(id) {
      issue(w, { type: 'doom', id });
      game.step(DT);
    },
  };
  return s;
}

/** Hears petition after petition on the same autumn day until the moot has none left. */
function exhaust(s: Setup, year: number): string[] {
  const ids: string[] = [];
  for (let n = 0; n < PETITIONS.length + 2; n++) {
    s.w.run.time = petitionT(year) - 0.5;
    s.run(1);
    if (s.w.moot.pending === null) break;
    ids.push(s.w.moot.pending);
    s.answer(1);
  }
  return ids;
}

function petition(id: string): PetitionDef {
  return PETITIONS.find((p) => p.id === id) as PetitionDef;
}

describe('applyEffect', () => {
  it('moves stores, mood and favor, and exercises every Effect field', () => {
    const { w } = setup();
    w.town.food = 50;
    w.town.wood = 50;
    w.town.silver = 50;
    const all: Required<Effect> = {
      food: -20,
      wood: 15,
      silver: -5,
      mood: 8,
      moodSeasons: 2,
      ceorls: 10,
      thegns: -8,
      monks: 4,
    };
    applyEffect(w, all, 'harvest_home');
    expect(w.town).toMatchObject({ food: 30, wood: 65, silver: 45 });
    expect(w.town.mods).toEqual([{ id: 'harvest_home', amount: 8, seasonsLeft: 2 }]);
    expect(w.town.favor).toEqual({ ceorls: 60, thegns: 42, monks: 54 });
  });

  it('a mood push lasts four seasons unless it says otherwise, and none is added without one', () => {
    const { w } = setup();
    applyEffect(w, { mood: -10 }, 'promise_broken');
    applyEffect(w, { monks: 5 }, 'nothing');
    expect(w.town.mods).toEqual([{ id: 'promise_broken', amount: -10, seasonsLeft: 4 }]);
  });

  it('never takes a store below 0 or favor outside 0..100', () => {
    const { w } = setup();
    w.town.food = 10;
    w.town.wood = 10;
    w.town.silver = 10;
    applyEffect(w, { food: -25, wood: -25, silver: -30, ceorls: -80, thegns: 80, monks: -50 }, 'x');
    expect(w.town).toMatchObject({ food: 0, wood: 0, silver: 0 });
    expect(w.town.favor).toEqual({ ceorls: 0, thegns: 100, monks: 0 });
  });
});

describe('favorState', () => {
  it('reads boon and bane off the FAVOR thresholds', () => {
    const { w } = setup();
    expect(FACTIONS.map((f) => favorState(w, f))).toEqual(['none', 'none', 'none']);
    w.town.favor.ceorls = FAVOR.boon;
    w.town.favor.thegns = FAVOR.bane;
    w.town.favor.monks = FAVOR.boon - 1;
    expect(FACTIONS.map((f) => favorState(w, f))).toEqual(['boon', 'bane', 'none']);
    w.town.favor.monks = FAVOR.bane + 1;
    expect(favorState(w, 'monks')).toBe('none');
  });
});

describe('petitions', () => {
  it('none is raised in the first year', () => {
    const s = setup({ startT: petitionT(1) - 0.5 });
    s.run(2);
    expect(s.w.cal).toMatchObject({ year: 1, season: AUTUMN });
    expect(s.w.moot.pending).toBeNull();
    expect(s.of('petitionRaised')).toEqual([]);
  });

  it('one is raised on the autumn day and stops the clock until it is answered', () => {
    const s = setup({ startT: petitionT(2) - 0.5 });
    const { w } = s;
    s.run(0.4);
    expect(w.moot.pending).toBeNull();
    s.run(0.2);
    expect(w.cal).toMatchObject({ year: 2, season: AUTUMN, day: MOOT_RULES.day });
    const id = w.moot.pending as string;
    const def = petition(id);
    expect(def).toBeDefined();
    expect(w.moot.asked).toEqual([id]);
    expect(s.of('petitionRaised')).toEqual([{ type: 'petitionRaised', id, faction: def.faction }]);
    expect(s.of('sfx').map((e) => e.id)).toEqual(['petition']);

    const frozenAt = w.run.time;
    s.run(5);
    expect(w.run.time).toBe(frozenAt);
    expect(w.moot.pendingT).toBeCloseTo(5, 0);

    s.answer(0);
    expect(w.moot.pending).toBeNull();
    expect(w.moot.pendingT).toBe(0);
    expect(s.of('petitionAnswered')).toEqual([
      { type: 'petitionAnswered', id, faction: def.faction, choice: 0 },
    ]);
    s.run(1);
    expect(w.run.time).toBeGreaterThan(frozenAt + 0.9);
    // The same day does not ask again.
    expect(s.of('petitionRaised')).toHaveLength(1);
  });

  it('an answer with nothing pending is ignored', () => {
    const s = setup();
    const favor = { ...s.w.town.favor };
    s.answer(0);
    expect(s.w.town.favor).toEqual(favor);
    expect(s.of('petitionAnswered')).toEqual([]);
  });

  it("every option of every petition applies its effect under the petition's id", () => {
    for (const p of PETITIONS) {
      for (const choice of [0, 1] as const) {
        const s = setup();
        const { w } = s;
        w.town.food = 100;
        w.town.wood = 100;
        w.town.silver = 100;
        s.ask(p.id);
        s.answer(choice);
        const opt = p.options[choice];
        const e = opt.effect;
        expect(w.town, p.id).toMatchObject({
          food: 100 + (e.food ?? 0),
          wood: 100 + (e.wood ?? 0),
          silver: 100 + (e.silver ?? 0),
        });
        expect(w.town.favor, p.id).toEqual({
          ceorls: FAVOR.start + (e.ceorls ?? 0),
          thegns: FAVOR.start + (e.thegns ?? 0),
          monks: FAVOR.start + (e.monks ?? 0),
        });
        expect(w.town.mods, p.id).toEqual(
          e.mood ? [{ id: p.id, amount: e.mood, seasonsLeft: e.moodSeasons ?? 4 }] : [],
        );
        expect(w.moot.promises.length, p.id).toBe(opt.promise ? 1 : 0);
        if (opt.promise) {
          expect(w.moot.promises[0]).toEqual({
            petitionId: p.id,
            faction: p.faction,
            need: opt.promise.need,
            seasonsLeft: opt.promise.seasons,
            kept: opt.promise.kept,
            broken: opt.promise.broken,
            renown: OATH_RULES.petitionRenown,
            source: 'petition',
          });
        }
      }
    }
  });

  it('a yes the town cannot quite afford empties the store rather than going below 0', () => {
    const s = setup();
    s.w.town.food = 10;
    s.ask('monks_alms');
    s.answer(0);
    expect(s.w.town.food).toBe(0);
    expect(s.w.town.favor.monks).toBe(FAVOR.start + 10);
  });

  it('unanswered for 20 frozen seconds, the no is taken', () => {
    const s = setup();
    const { w } = s;
    const p = s.ask('thegns_arms');
    const t = w.run.time;
    s.run(MOOT_RULES.autoAnswerSeconds - 0.5);
    expect(w.moot.pending).toBe(p.id);
    s.run(1);
    expect(w.moot.pending).toBeNull();
    expect(s.of('petitionAnswered')).toEqual([
      { type: 'petitionAnswered', id: p.id, faction: 'thegns', choice: 1 },
    ]);
    expect(w.town.favor.thegns).toBe(FAVOR.start + (p.options[1].effect.thegns ?? 0));
    expect(w.run.time).toBeGreaterThan(t);
  });

  it('asks every petition the shire allows exactly once, then falls silent', () => {
    const meadow = exhaust(setup(), 5);
    expect(new Set(meadow).size).toBe(meadow.length);
    // Meadowham offers no minster, so the abbot never asks for one there.
    expect([...meadow].sort()).toEqual(
      PETITIONS.filter((p) => p.needsBuilding !== 'minster')
        .map((p) => p.id)
        .sort(),
    );
    const downs = exhaust(setup({ shire: 'barrowdown' }), 5);
    expect([...downs].sort()).toEqual(PETITIONS.map((p) => p.id).sort());
  });

  it("holds a petition back until its own year, and a silent moot doesn't stop the clock", () => {
    const s = setup({ shire: 'barrowdown' });
    const early = exhaust(s, 2);
    const late = PETITIONS.filter((p) => (p.fromYear ?? 2) > 2).map((p) => p.id);
    expect(late.length).toBeGreaterThan(0);
    expect(early).toHaveLength(PETITIONS.length - late.length);
    for (const id of late) expect(early).not.toContain(id);
    const t = s.w.run.time;
    s.run(1);
    expect(s.w.run.time).toBeGreaterThan(t + 0.9);
    expect(exhaust(s, 3).sort()).toEqual([...late].sort());
  });

  it('hears each faction once before any speaks twice', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const ids = exhaust(setup({ seed }), 5);
      const first = ids.slice(0, 3).map((id) => petition(id).faction);
      expect([...first].sort(), seed).toEqual([...FACTIONS].sort());
    }
  });

  it('breaks ties with the world rng: seeds differ, and a seed repeats itself', () => {
    const firsts = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const ids = exhaust(setup({ seed }), 5);
      expect(exhaust(setup({ seed }), 5)).toEqual(ids);
      firsts.add(ids[0] as string);
    }
    expect(firsts.size).toBeGreaterThan(2);
  });
});

describe('promises', () => {
  function sworn(id: string) {
    const s = setup({ startT: petitionT(2) + 1 });
    const p = s.ask(id);
    s.answer(0);
    const promise = p.options[0].promise!;
    return { ...s, p, promise };
  }

  it('is kept at its deadline when the need is met', () => {
    const s = sworn('monks_granary');
    const { w, promise } = s;
    expect(w.town.favor.monks).toBe(FAVOR.start + 4);
    for (let left = promise.seasons - 1; left > 0; left--) {
      s.season();
      expect(w.moot.promises[0]?.seasonsLeft).toBe(left);
      expect(s.of('promiseJudged')).toEqual([]);
    }
    w.town.food = 60;
    s.season();
    expect(w.cal).toMatchObject({ year: 3, season: 1 });
    expect(w.moot.promises).toEqual([]);
    expect(s.of('promiseJudged')).toEqual([
      { type: 'promiseJudged', id: 'monks_granary', faction: 'monks', kept: true },
    ]);
    expect(w.town.favor.monks).toBe(FAVOR.start + 4 + (promise.kept.monks ?? 0));
    expect(w.town.mods).toEqual([{ id: 'promise_kept', amount: 5, seasonsLeft: 2 }]);
    const line = s.of('chronicle');
    expect(line).toHaveLength(1);
    expect(line[0]?.tone).toBe('good');
    expect(PROMISE_LINES.monks.kept).toContain(line[0]?.text);
  });

  it('is broken at its deadline when the need is not met', () => {
    const s = sworn('monks_granary');
    const { w, promise } = s;
    w.town.food = 59;
    for (let i = 0; i < promise.seasons; i++) s.season();
    expect(w.moot.promises).toEqual([]);
    expect(s.of('promiseJudged')).toEqual([
      { type: 'promiseJudged', id: 'monks_granary', faction: 'monks', kept: false },
    ]);
    expect(w.town.favor.monks).toBe(FAVOR.start + 4 + (promise.broken.monks ?? 0));
    expect(w.town.mods).toEqual([{ id: 'promise_broken', amount: -8, seasonsLeft: 4 }]);
    const line = s.of('chronicle');
    expect(line[0]?.tone).toBe('bad');
    expect(PROMISE_LINES.monks.broken).toContain(line[0]?.text);
    // Judged once.
    s.season();
    expect(s.of('promiseJudged')).toHaveLength(1);
  });

  it('judges a building promise on finished buildings only', () => {
    const s = sworn('ceorls_wells');
    const { w, promise } = s;
    placeBuilding(w, 'well', 1, 1);
    placeBuilding(w, 'well', 1, 3, 5);
    for (let i = 0; i < promise.seasons; i++) s.season();
    expect(s.of('promiseJudged')[0]?.kept).toBe(false);

    const t = sworn('ceorls_wells');
    placeBuilding(t.w, 'well', 1, 1);
    placeBuilding(t.w, 'well', 1, 3);
    for (let i = 0; i < promise.seasons; i++) t.season();
    expect(t.of('promiseJudged')[0]?.kept).toBe(true);
    expect(t.w.town.favor.ceorls).toBe(FAVOR.start + 4 + 12);
  });

  it('describes every promise in at most 34 characters', () => {
    const texts = new Set<string>();
    for (const p of PETITIONS) {
      for (const opt of p.options) {
        if (!opt.promise) continue;
        for (let left = opt.promise.seasons; left >= 1; left--) {
          const text = promiseText({
            petitionId: p.id,
            faction: p.faction,
            need: opt.promise.need,
            seasonsLeft: left,
            kept: opt.promise.kept,
            broken: opt.promise.broken,
          });
          expect(text.length, text).toBeLessThanOrEqual(34);
          expect(text.endsWith('left.'), text).toBe(true);
          texts.add(text);
        }
      }
    }
    expect(texts).toContain('Monks: a minster. 3 seasons left.');
    expect(texts).toContain('Monks: 60 food. 1 season left.');
    expect(texts).toContain('Ceorls: 2 wells. 3 seasons left.');
    expect(texts).toContain('Ceorls: 4 crofts. 4 seasons left.');
    expect(texts).toContain('Thegns: 2 heroes. 2 seasons left.');
    expect(texts).toContain('Thegns: 80 silver. 4 seasons left.');
  });

  it('shortens a promise too long for the line', () => {
    const base: Omit<ActivePromise, 'need'> = {
      petitionId: 'x',
      faction: 'thegns',
      seasonsLeft: 5,
      kept: {},
      broken: {},
    };
    const lodges = promiseText({ ...base, need: { building: { kind: 'lodge', count: 2 } } });
    expect(lodges).toBe('Thegns: 2 warrior lodges. 5 left.');
    expect(promiseText({ ...base, need: { building: { kind: 'alehouse', count: 1 } } })).toBe(
      'Thegns: an alehouse. 5 left.',
    );
    for (const need of [{ folk: 30 }, { lairsCleared: 1 }, { lairsCleared: 3 }, { heroes: 1 }]) {
      expect(promiseText({ ...base, need }).length).toBeLessThanOrEqual(34);
    }
  });
});

describe('dooms', () => {
  function rich(opts: SetupOptions = {}): Setup {
    const s = setup(opts);
    s.w.town.food = 100;
    s.w.town.silver = 200;
    return s;
  }

  it('each takes its cost, applies its effect and starts its cooldown', () => {
    for (const id of DOOM_IDS) {
      const s = rich({ startT: 2 * YEAR_SECONDS + 1 });
      const { w } = s;
      const def = DOOMS[id];
      const silver = doomSilver(w, id);
      s.doom(id);
      expect(w.town.food, id).toBe(100 - (def.food ?? 0));
      expect(w.town.silver, id).toBe(200 - silver);
      expect(w.town.favor, id).toEqual({
        ceorls: FAVOR.start + (def.effect.ceorls ?? 0),
        thegns: FAVOR.start + (def.effect.thegns ?? 0),
        monks: FAVOR.start + (def.effect.monks ?? 0),
      });
      expect(w.town.mods, id).toEqual(
        def.effect.mood
          ? [
              {
                id: id === 'tithe' ? 'double_tithe' : id,
                amount: def.effect.mood,
                seasonsLeft: def.effect.moodSeasons,
              },
            ]
          : [],
      );
      expect(w.moot.cooldown[id], id).toBe(def.cooldown);
      expect(s.of('doomProclaimed'), id).toEqual([{ type: 'doomProclaimed', id }]);
      expect(
        s.of('sfx').map((e) => e.id),
        id,
      ).toEqual(['doom']);
      expect(s.of('commandRejected'), id).toEqual([]);
    }
  });

  it('the design numbers: a feast is 30 food for +15 mood over 2 seasons; the geld grows by year', () => {
    const s = rich({ startT: 2 * YEAR_SECONDS + 1 });
    s.doom('feast');
    expect(s.w.town.food).toBe(70);
    expect(s.w.town.mods).toEqual([{ id: 'feast', amount: 15, seasonsLeft: 2 }]);
    s.doom('geld');
    // Year 3: 40 + 10 for each year so far.
    expect(s.w.town.silver).toBe(200 - 60);
    const first = rich();
    first.doom('geld');
    expect(first.w.town.silver).toBe(200 - 40);
  });

  it('is rejected on cooldown, and the cooldown runs down with the seasons', () => {
    const s = rich();
    const { w } = s;
    s.doom('geld');
    s.doom('geld');
    expect(s.of('commandRejected')).toEqual([
      { type: 'commandRejected', reason: 'cooldown', tx: -1, ty: -1 },
    ]);
    expect(s.of('sfx').map((e) => e.id)).toEqual(['doom', 'reject']);
    expect(s.of('doomProclaimed')).toHaveLength(1);
    expect(w.town.silver).toBe(200 - 40);
    expect(w.town.favor.thegns).toBe(FAVOR.start - 8);

    s.season();
    expect(w.moot.cooldown.geld).toBe(1);
    s.doom('geld');
    expect(s.of('doomProclaimed')).toHaveLength(1);
    s.season();
    expect(w.moot.cooldown.geld).toBe(0);
    s.doom('geld');
    expect(s.of('doomProclaimed')).toHaveLength(2);
    expect(w.moot.cooldown).toEqual({ feast: 0, fyrd: 0, geld: DOOMS.geld.cooldown, tithe: 0 });
  });

  it('is rejected, and changes nothing, when the town cannot pay', () => {
    const s = setup();
    const { w } = s;
    w.town.food = 29;
    w.town.silver = 39;
    s.doom('feast');
    s.doom('geld');
    expect(s.of('commandRejected')).toEqual([
      { type: 'commandRejected', reason: 'cost', tx: -1, ty: -1 },
      { type: 'commandRejected', reason: 'cost', tx: -1, ty: -1 },
    ]);
    expect(s.of('doomProclaimed')).toEqual([]);
    expect(w.town).toMatchObject({ food: 29, silver: 39 });
    expect(w.town.mods).toEqual([]);
    expect(w.town.favor.ceorls).toBe(FAVOR.start);
    expect(w.moot.cooldown).toEqual({ feast: 0, fyrd: 0, geld: 0, tithe: 0 });
  });

  it('Double Tithe pays twice the ordinary tithe at once', () => {
    const s = setup({ more: [folkModule] });
    const { w } = s;
    placeBuilding(w, 'cot', 1, 1);
    placeBuilding(w, 'cot', 2, 1).level = 2;
    placeBuilding(w, 'cot', 1, 3).level = 3;
    const tithe = titheNow(w);
    expect(tithe).toBe(7);
    const silver = w.town.silver;
    s.doom('tithe');
    expect(w.town.silver).toBe(silver + DOOM_RULES.titheTimes * tithe);
    expect(s.of('tithePaid')).toEqual([{ type: 'tithePaid', silver: 14 }]);
    expect(w.town.mods).toEqual([{ id: 'double_tithe', amount: -15, seasonsLeft: 4 }]);
    expect(w.town.favor).toMatchObject({ ceorls: FAVOR.start - 10, monks: FAVOR.start + 5 });
    expect(w.moot.cooldown.tithe).toBe(4);
  });

  it('Double Tithe with no houses pays nothing and says nothing of silver', () => {
    const s = setup({ more: [folkModule] });
    const silver = s.w.town.silver;
    s.doom('tithe');
    expect(s.w.town.silver).toBe(silver);
    expect(s.of('tithePaid')).toEqual([]);
    expect(s.of('doomProclaimed')).toHaveLength(1);
  });

  it('the fyrd empties the workplaces for 20 seconds, then the folk go back to work', () => {
    const s = setup({ more: [worksModule] });
    const { w } = s;
    const farm = placeBuilding(w, 'farm', 5, 4);
    s.run(1.5);
    expect(farm.staff).toBeGreaterThan(0);
    const staff = farm.staff;

    s.doom('fyrd');
    expect(w.moot.fyrdT).toBeCloseTo(DOOM_RULES.fyrdSeconds, 1);
    expect(farm.staff).toBe(0);
    expect(w.town.working).toBe(0);
    s.run(DOOM_RULES.fyrdSeconds / 2);
    expect(w.moot.fyrdT).toBeCloseTo(DOOM_RULES.fyrdSeconds / 2, 1);
    expect(farm.staff).toBe(0);

    // A petition stops the fyrd's clock with everything else.
    s.ask('ceorls_feast');
    s.run(3);
    expect(w.moot.fyrdT).toBeCloseTo(DOOM_RULES.fyrdSeconds / 2, 1);
    s.answer(1);

    s.run(DOOM_RULES.fyrdSeconds / 2 - 0.5);
    expect(w.moot.fyrdT).toBeGreaterThan(0);
    expect(farm.staff).toBe(0);
    // Staffing resumes on the tick the fyrd ends, not at the next dawn.
    while (w.moot.fyrdT > 0) s.game.step(DT);
    expect(w.moot.fyrdT).toBe(0);
    expect(farm.staff).toBe(staff);
    expect(w.town.working).toBe(staff);
  });

  it('a doom can be proclaimed while a petition waits', () => {
    const s = rich();
    s.ask('ceorls_feast');
    s.doom('feast');
    expect(s.of('doomProclaimed')).toHaveLength(1);
    expect(s.w.moot.pending).toBe('ceorls_feast');
  });
});

describe('the whole game', () => {
  // Each unanswered petition and each spring moot costs the idle reeve 20 frozen seconds
  // on top of the reign: four petitions and Meadowham's three moots in five years. The
  // tutorial's two held errands cost it 30 s each as well.
  const LIMIT = REIGN_SECONDS + 7 * MOOT_RULES.autoAnswerSeconds + 10 + 60;

  it('an idle reign hears four petitions, one each autumn from year 2, and ends at Yule', () => {
    // Left alone the terror would end an idle reign in its last autumn or winter; under
    // `world.god` the hall stands, so the whole reign and its clock can be counted.
    const idleGod: Bot = { ...idleBot(), name: 'idle-god', god: true };
    const run = runSim('moot', idleGod, LIMIT);
    expect(run.result.outcome).toBe('victory');
    expect(run.result.endT).toBe(REIGN_SECONDS);
    const raised = run.events.filter((e) => e.type === 'petitionRaised');
    const answered = run.events.filter((e) => e.type === 'petitionAnswered');
    expect(raised).toHaveLength(4);
    expect(answered).toHaveLength(4);
    const ids = raised.map((e) => (JSON.parse(e.data) as { id: string }).id);
    expect(new Set(ids).size).toBe(4);
    for (const e of answered) expect((JSON.parse(e.data) as { choice: number }).choice).toBe(1);
    // The reign is 20 seasons long whatever the moot does to the clock.
    expect(run.events.filter((e) => e.type === 'seasonChanged')).toHaveLength(20);
    expect(run.result.ticks).toBeGreaterThan((REIGN_SECONDS + 139) * 60);
    // The spring moot sat in years 2 to 4, and nobody swore anything.
    const sworn = run.events.filter((e) => e.type === 'oathSworn');
    expect(run.events.filter((e) => e.type === 'oathsOffered')).toHaveLength(3);
    expect(sworn).toHaveLength(3);
    for (const e of sworn) expect((JSON.parse(e.data) as { id: string }).id).toBe('');
  });

  it('the same seed raises the same petitions; no petition is asked twice in a reign', () => {
    const idsOf = (seed: string) =>
      runSim(seed, idleBot(), LIMIT)
        .events.filter((e) => e.type === 'petitionRaised')
        .map((e) => (JSON.parse(e.data) as { id: string }).id);
    const a = idsOf('same');
    expect(idsOf('same')).toEqual(a);
    const seen = new Set<string>();
    for (const seed of ['same', 'other', 'third']) {
      const ids = seed === 'same' ? a : idsOf(seed);
      expect(ids).toHaveLength(4);
      expect(new Set(ids).size).toBe(4);
      const factions = ids.slice(0, 3).map((id) => petition(id).faction);
      expect(new Set(factions).size).toBe(3);
      seen.add(ids.join());
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
