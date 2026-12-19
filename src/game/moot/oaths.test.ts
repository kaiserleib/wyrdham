import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../../content/buildings';
import { FAVOR, REIGN_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { HEIRLOOM_RULES } from '../../content/heirlooms';
import { MOOT_RULES, PETITIONS } from '../../content/moot';
import { OATH_RULES, OATH_TEXT, OATHS, type OathTemplate } from '../../content/oaths';
import type { GameEvents } from '../../engine/events';
import { FONT_UI, glyphFor } from '../../gfx/font';
import {
  FACTIONS,
  type ActivePromise,
  type Hero,
  type OathOffer,
  type ShireId,
} from '../../sim/types';
import { issue, placeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { createGame, type Game } from '../game';
import type { GameModule } from '../module';
import { renownOf, rulesModule } from '../rules';
import {
  deadlineText,
  makeOffers,
  mootModule,
  needText,
  OATH_PREFIX,
  oathNeed,
  oathPrice,
  oathSeasons,
  oathValid,
  priceText,
  promiseMet,
  promiseText,
} from './index';

const DT = 1 / 60;
/** The first tick of the spring moot's day in `year`. */
const oathT = (year: number) => (year - 1) * YEAR_SECONDS + OATH_RULES.day;

const LOGGED = [
  'oathsOffered',
  'oathSworn',
  'oathJudged',
  'promiseJudged',
  'petitionRaised',
  'doomProclaimed',
  'reignEnded',
  'chronicle',
  'sfx',
] as const;

type Logged = {
  [K in (typeof LOGGED)[number]]: { type: K } & GameEvents[K];
}[(typeof LOGGED)[number]];

interface Setup {
  game: Game;
  w: World;
  of<K extends Logged['type']>(type: K): Extract<Logged, { type: K }>[];
  run(seconds: number): void;
  season(): void;
  /** Puts these offers before the moot by hand and swears one. */
  swear(offers: OathOffer[], choice: number): void;
}

interface SetupOptions {
  startT?: number;
  seed?: string;
  shire?: ShireId;
  after?: readonly GameModule[];
}

function setup(opts: SetupOptions = {}): Setup {
  const game = createGame({
    seed: opts.seed ?? 'oaths',
    shire: opts.shire,
    modules: [commandsModule, calendarModule, mootModule, ...(opts.after ?? [])],
  });
  const w = game.world;
  const log: Logged[] = [];
  for (const type of LOGGED) {
    w.events.on(type, (e) => log.push({ type, ...e } as Logged));
  }
  w.run.time = opts.startT ?? 0;
  game.step(DT);
  return {
    game,
    w,
    of: (type) => log.filter((e) => e.type === type) as never,
    run(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
    },
    season() {
      const was = w.cal.season;
      for (let i = 0; w.cal.season === was; i++) {
        if (i > 2000) throw new Error('the calendar is not moving');
        // A spring moot on the way is sent home.
        if (w.moot.oathOffer !== null) issue(w, { type: 'oath', choice: -1 });
        game.step(DT);
      }
    },
    swear(offers, choice) {
      w.moot.oathOffer = offers;
      w.moot.oathT = 0;
      issue(w, { type: 'oath', choice });
      game.step(DT);
    },
  };
}

/** A sitting on its day in `year`, waiting for an answer. */
function sitting(year: number, opts: SetupOptions = {}): Setup {
  const s = setup({ ...opts, startT: oathT(year) - 0.5 });
  s.run(0.6);
  return s;
}

const template = (id: string): OathTemplate => {
  for (const f of FACTIONS) for (const t of OATHS[f]) if (t.id === id) return t;
  throw new Error(`no oath ${id}`);
};

function addHero(w: World, level: 1 | 2 | 3): Hero {
  const h = w.heroes.spawn() as Hero;
  h.id = w.nextId();
  h.kind = 'hunter';
  h.level = level;
  return h;
}

const SILVER: OathOffer = {
  id: 'monks_silver',
  faction: 'monks',
  need: { silver: 100 },
  seasons: 2,
  renown: 115,
};

function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

describe('oath templates', () => {
  const all = FACTIONS.flatMap((f) => OATHS[f].map((t) => ({ f, t })));

  it('are the design table: eleven, at least three a faction, ids by faction', () => {
    expect(all).toHaveLength(11);
    expect(new Set(all.map((x) => x.t.id)).size).toBe(11);
    for (const f of FACTIONS) expect(OATHS[f].length).toBeGreaterThanOrEqual(3);
    for (const { f, t } of all) {
      expect(t.id).toMatch(new RegExp(`^${f}_[a-z]+$`));
      expect(t.seasons).toBeGreaterThanOrEqual(3);
      expect(t.seasons).toBeLessThanOrEqual(6);
      expect(t.renown % OATH_RULES.roundTo).toBe(0);
      expect(t.add).toBeGreaterThan(0);
      for (const k of t.needs ?? []) expect(BUILDINGS[k]).toBeDefined();
    }
    expect(template('ceorls_folk')).toMatchObject({ add: 12, seasons: 4, renown: 100 });
    expect(template('thegns_hero')).toMatchObject({ add: 1, max: 3, seasons: 6, renown: 120 });
    expect(template('monks_longhouses')).toMatchObject({ add: 2, seasons: 6, renown: 140 });
  });

  it('every faction always has something to ask in every scripted shire', () => {
    // Folk, food, kills and silver need no building and can always be bettered.
    for (const f of FACTIONS) {
      expect(OATHS[f].filter((t) => !t.needs && t.kind !== 'lairs').length).toBeGreaterThan(0);
    }
  });

  it('ask for the town as it stands and a little more', () => {
    const { w } = setup({ shire: 'wyrmfell' });
    w.town.folk = 9;
    w.town.food = 43;
    w.town.silver = 12;
    w.run.stats.kills = 18;
    w.lairsCleared = 1;
    placeBuilding(w, 'tower', 1, 1).buildT = 0;
    const need = (id: string) => oathNeed(w, template(id));
    expect(need('ceorls_folk')).toEqual({ folk: 21 });
    expect(need('ceorls_crofts')).toEqual({ houses: { level: 2, count: 4 } });
    // Stores are asked for in fives.
    expect(need('ceorls_food')).toEqual({ food: 105 });
    expect(need('monks_silver')).toEqual({ silver: 95 });
    expect(need('thegns_kills')).toEqual({ kills: 30 });
    expect(need('thegns_lair')).toEqual({ lairsCleared: 2 });
    expect(need('thegns_towers')).toEqual({ building: { kind: 'tower', count: 3 } });
    expect(need('thegns_hero')).toEqual({ heroLevel: 1 });
    addHero(w, 2);
    expect(need('thegns_hero')).toEqual({ heroLevel: 3 });
    expect(need('monks_minster')).toEqual({ building: { kind: 'minster', count: 1 } });
    expect(need('monks_longhouses')).toEqual({ houses: { level: 3, count: 2 } });
    expect(need('monks_runestones')).toEqual({ building: { kind: 'runestone', count: 1 } });
  });

  it('are only valid when they can be done and are not done or sworn already', () => {
    const { w } = setup({ shire: 'wyrmfell' });
    for (const { t } of all) expect(oathValid(w, t), t.id).toBe(true);

    // The building must be in the drawer.
    w.offered = w.offered.filter((k) => k !== 'minster' && k !== 'tower');
    expect(oathValid(w, template('monks_minster'))).toBe(false);
    expect(oathValid(w, template('monks_longhouses'))).toBe(false);
    expect(oathValid(w, template('thegns_towers'))).toBe(false);
    expect(oathValid(w, template('monks_runestones'))).toBe(true);
    // Either hero building will do.
    w.offered = w.offered.filter((k) => k !== 'lodge');
    expect(oathValid(w, template('thegns_hero'))).toBe(true);
    w.offered = w.offered.filter((k) => k !== 'hide');
    expect(oathValid(w, template('thegns_hero'))).toBe(false);
  });

  it('a minster standing, a hero at the top, no lair left: nothing to swear', () => {
    const { w } = setup({ shire: 'wyrmfell' });
    placeBuilding(w, 'minster', 1, 1).buildT = 0;
    expect(oathValid(w, template('monks_minster'))).toBe(false);
    addHero(w, 3);
    expect(oathValid(w, template('thegns_hero'))).toBe(false);
    expect(w.lairs.length).toBeGreaterThan(0);
    for (const l of w.lairs) l.cleared = true;
    expect(oathValid(w, template('thegns_lair'))).toBe(false);
    // An oath outstanding is not offered again.
    expect(oathValid(w, template('ceorls_folk'))).toBe(true);
    w.moot.promises.push({
      petitionId: `${OATH_PREFIX}ceorls_folk`,
      faction: 'ceorls',
      need: { folk: 99 },
      seasonsLeft: 2,
      kept: {},
      broken: {},
    });
    expect(oathValid(w, template('ceorls_folk'))).toBe(false);
  });

  it('cost more every year, in fives, and a quarter more with the Ledger', () => {
    const { w } = setup();
    const price = (id: string, year: number) => {
      w.cal.year = year;
      return oathPrice(w, template(id));
    };
    expect(price('ceorls_folk', 1)).toBe(100);
    expect(price('ceorls_folk', 2)).toBe(115);
    expect(price('ceorls_folk', 3)).toBe(130);
    expect(price('ceorls_food', 3)).toBe(90);
    expect(price('monks_longhouses', 7)).toBe(265);
    w.perks.ledger = true;
    expect(HEIRLOOM_RULES.ledgerMul).toBe(1.25);
    expect(price('ceorls_folk', 1)).toBe(125);
    expect(price('ceorls_folk', 3)).toBe(165);
    // 70 × 1.25 is 87.5: rounded to a five again.
    expect(price('ceorls_food', 1)).toBe(90);
  });

  it('run to their season, or to the last Yule if that comes first', () => {
    const { w } = setup();
    const at = (year: number, season: 0 | 1 | 2 | 3) => {
      w.cal.year = year;
      w.cal.season = season;
    };
    at(2, 0);
    expect(oathSeasons(w, 4)).toBe(4);
    expect(deadlineText(w, 4)).toBe('by spring, year 3');
    expect(deadlineText(w, 3)).toBe('by winter, year 2');
    expect(deadlineText(w, 6)).toBe('by autumn, year 3');
    // Meadowham's reign is five years: from its last spring four seasons are left.
    at(5, 0);
    expect(oathSeasons(w, 3)).toBe(3);
    expect(deadlineText(w, 3)).toBe('by winter, year 5');
    expect(oathSeasons(w, 4)).toBe(4);
    expect(deadlineText(w, 4)).toBe('by the last Yule');
    expect(oathSeasons(w, 6)).toBe(4);
    at(5, 2);
    expect(oathSeasons(w, 5)).toBe(2);
    expect(deadlineText(w, 2)).toBe('by the last Yule');
    expect(deadlineText(w, 1)).toBe('by winter, year 5');
  });

  it('read well on the card and the strip, in the UI font', () => {
    const { w } = setup({ shire: 'wyrmfell' });
    w.town.folk = 88;
    w.town.food = 900;
    w.town.silver = 900;
    w.run.stats.kills = 200;
    addHero(w, 2);
    const whens = [OATH_TEXT.lastYule, 'by autumn, year 8'];
    for (const { t } of all) {
      const need = needText(oathNeed(w, t));
      expect(need, t.id).not.toBe('a promise');
      expect(need.length, need).toBeLessThanOrEqual(17);
      expect(drawable(need), need).toBe(true);
    }
    for (const s of [OATH_TEXT.title, OATH_TEXT.none, OATH_TEXT.swornNone, ...whens]) {
      expect(s.length, s).toBeLessThanOrEqual(34);
      expect(drawable(s), s).toBe(true);
    }
    expect(drawable(priceText(265))).toBe(true);
    expect(priceText(120)).toBe('+120 RENOWN');
    expect(needText({ heroLevel: 3 })).toBe('a hero of level 3');
    expect(needText({ kills: 30 })).toBe('30 foes slain');
    expect(needText({ houses: { level: 2, count: 12 } })).toBe('12 crofts');
  });
});

describe('the spring moot', () => {
  it('sits on its day in year 1 with one offer a faction, and stops the clock', () => {
    const s = setup({ startT: oathT(1) - 0.5, shire: 'barrowdown' });
    const { w } = s;
    s.run(0.4);
    expect(w.moot.oathOffer).toBeNull();
    s.run(0.2);
    expect(w.cal).toMatchObject({ year: 1, season: 0, day: OATH_RULES.day });
    const offers = w.moot.oathOffer as OathOffer[];
    expect(offers.map((o) => o.faction)).toEqual([...FACTIONS]);
    expect(s.of('oathsOffered')).toEqual([{ type: 'oathsOffered', count: 3 }]);
    expect(s.of('sfx').map((e) => e.id)).toEqual(['petition']);
    for (const o of offers) {
      const t = template(o.id);
      expect(OATHS[o.faction]).toContain(t);
      expect(o.renown).toBe(t.renown);
      expect(o.seasons).toBe(t.seasons);
      expect(o.need).toEqual(oathNeed(w, t));
      expect(promiseMet(w, o.need)).toBe(false);
      // Barrowdown has no tower to ask for.
      expect(t.needs ?? []).not.toContain('tower');
      if (t.needs) expect(t.needs.some((k) => w.offered.includes(k))).toBe(true);
    }
    const t = w.run.time;
    s.run(5);
    expect(w.run.time).toBe(t);
    expect(w.moot.oathT).toBeGreaterThan(4.9);
    expect(s.of('oathsOffered')).toHaveLength(1);
  });

  it('the same seed makes the same offers, and seeds differ', () => {
    const offers = (seed: string) => JSON.stringify(sitting(2, { seed }).w.moot.oathOffer);
    expect(offers('a')).toBe(offers('a'));
    const seen = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(offers));
    expect(seen.size).toBeGreaterThan(1);
    expect(seen.has('null')).toBe(false);
  });

  it('prices rise with the year and the Ledger, on the offers themselves', () => {
    const s = setup({ startT: oathT(3) - 0.5, shire: 'wyrmfell' });
    s.w.perks.ledger = true;
    s.run(0.6);
    const offers = s.w.moot.oathOffer as OathOffer[];
    expect(offers).toHaveLength(3);
    for (const o of offers) {
      const base = Math.round((template(o.id).renown * 1.3) / 5) * 5;
      expect(o.renown).toBe(Math.round((base * 1.25) / 5) * 5);
    }
  });

  it('leaves out a faction with nothing to ask, and does not sit with no offers at all', () => {
    const { w } = setup();
    const swornAll = (f: 'ceorls' | 'thegns' | 'monks'): void => {
      for (const t of OATHS[f]) {
        w.moot.promises.push({
          petitionId: OATH_PREFIX + t.id,
          faction: f,
          need: { folk: 999 },
          seasonsLeft: 9,
          kept: {},
          broken: {},
        });
      }
    };
    swornAll('ceorls');
    expect(makeOffers(w).map((o) => o.faction)).toEqual(['thegns', 'monks']);
    swornAll('thegns');
    swornAll('monks');
    expect(makeOffers(w)).toEqual([]);
  });

  it('does not sit in the last year, before the shire allows, or with three promises out', () => {
    const last = sitting(5);
    expect(last.w.cal).toMatchObject({ year: 5, season: 0, day: OATH_RULES.day });
    expect(last.w.moot.oathOffer).toBeNull();
    // Barrowdown reigns six years: its fifth spring still sits.
    expect(sitting(5, { shire: 'barrowdown' }).w.moot.oathOffer).not.toBeNull();
    expect(sitting(6, { shire: 'barrowdown' }).w.moot.oathOffer).toBeNull();

    // Meadowham is the tutorial: its first spring is quiet, its second sits.
    expect(sitting(1).w.moot.oathOffer).toBeNull();
    expect(sitting(2).w.moot.oathOffer).not.toBeNull();

    const late = setup({ startT: oathT(2) - 0.5 });
    late.w.shire = { ...late.w.shire, oathsFrom: 3 };
    late.run(0.6);
    expect(late.w.moot.oathOffer).toBeNull();
    late.w.run.time = oathT(3) - 0.5;
    late.run(0.6);
    expect(late.w.moot.oathOffer).not.toBeNull();

    const full = setup({ startT: oathT(2) - 0.5 });
    for (let i = 0; i < OATH_RULES.max; i++) {
      full.w.moot.promises.push({
        petitionId: `x${i}`,
        faction: 'monks',
        need: { folk: 999 },
        seasonsLeft: 9,
        kept: {},
        broken: {},
      });
    }
    full.run(0.6);
    expect(full.w.moot.oathOffer).toBeNull();
    expect(full.of('oathsOffered')).toEqual([]);
    full.w.moot.promises.pop();
    full.w.run.time = oathT(3) - 0.5;
    full.run(0.6);
    expect(full.w.moot.oathOffer).not.toBeNull();
  });

  it('unanswered for 20 frozen seconds, none is sworn and the reign goes on', () => {
    const s = sitting(1, { shire: 'saltmere' });
    const { w } = s;
    const t = w.run.time;
    s.run(MOOT_RULES.autoAnswerSeconds - 1);
    expect(w.moot.oathOffer).not.toBeNull();
    s.run(1);
    expect(w.moot.oathOffer).toBeNull();
    expect(w.moot.oathT).toBe(0);
    expect(s.of('oathSworn')).toEqual([{ type: 'oathSworn', id: '', faction: null, renown: 0 }]);
    expect(w.moot.promises).toEqual([]);
    expect(w.run.stats.oaths).toBe(0);
    s.run(1);
    expect(w.run.time).toBeGreaterThan(t + 0.9);
    // Once a spring.
    expect(s.of('oathsOffered')).toHaveLength(1);
  });

  it('swearing an offer makes it a promise with its price and its favor', () => {
    const s = sitting(2);
    const { w } = s;
    const offer = (w.moot.oathOffer as OathOffer[])[1] as OathOffer;
    issue(w, { type: 'oath', choice: 1 });
    s.run(DT);
    expect(w.moot.oathOffer).toBeNull();
    expect(w.moot.promises).toEqual([
      {
        petitionId: `oath:${offer.id}`,
        faction: 'thegns',
        need: offer.need,
        seasonsLeft: offer.seasons,
        kept: { thegns: OATH_RULES.keptFavor },
        broken: { thegns: -OATH_RULES.brokenFavor },
        renown: offer.renown,
        source: 'oath',
      },
    ]);
    expect(w.run.stats.oaths).toBe(1);
    expect(s.of('oathSworn')).toEqual([
      { type: 'oathSworn', id: offer.id, faction: 'thegns', renown: offer.renown },
    ]);
    const line = s.of('chronicle').at(-1);
    expect(line?.text).toBe(`Sworn: ${needText(offer.need)} ${deadlineText(w, offer.seasons)}.`);
    // Favor moves at the judgement, not at the swearing.
    expect(w.town.favor.thegns).toBe(FAVOR.start);
    const t = w.run.time;
    s.run(1);
    expect(w.run.time).toBeGreaterThan(t);
  });

  it('SWEAR NONE, and a choice that is no offer, swear nothing; with no sitting it is ignored', () => {
    for (const choice of [-1, 7]) {
      const s = sitting(2);
      issue(s.w, { type: 'oath', choice });
      s.run(DT);
      expect(s.w.moot.oathOffer).toBeNull();
      expect(s.w.moot.promises).toEqual([]);
      expect(s.w.run.stats.oaths).toBe(0);
      expect(s.of('oathSworn')[0]).toMatchObject({ id: '', faction: null });
    }
    const quiet = setup();
    issue(quiet.w, { type: 'oath', choice: 0 });
    quiet.run(DT);
    expect(quiet.of('oathSworn')).toEqual([]);
    expect(quiet.w.moot.promises).toEqual([]);
  });

  it('a petition day never raises both: the autumn petition still comes', () => {
    const s = setup({ startT: 2 * YEAR_SECONDS - 30 + MOOT_RULES.day - 0.5 });
    s.run(0.6);
    expect(s.w.moot.pending).not.toBeNull();
    expect(s.w.moot.oathOffer).toBeNull();
  });
});

describe('oaths judged', () => {
  it('kept: the price is banked, the faction is pleased, and the chronicle says so', () => {
    const s = setup({ startT: oathT(2) + 1 });
    const { w } = s;
    s.swear([SILVER], 0);
    s.season();
    expect(w.moot.promises[0]?.seasonsLeft).toBe(1);
    expect(s.of('oathJudged')).toEqual([]);
    w.town.silver = 100;
    s.season();
    expect(w.moot.promises).toEqual([]);
    expect(w.run.oathRenown).toBe(115);
    expect(w.town.favor.monks).toBe(FAVOR.start + OATH_RULES.keptFavor);
    expect(w.town.mods).toEqual([]);
    expect(s.of('oathJudged')).toEqual([
      { type: 'oathJudged', id: 'monks_silver', faction: 'monks', kept: true, renown: 115 },
    ]);
    expect(s.of('promiseJudged')).toEqual([
      { type: 'promiseJudged', id: 'oath:monks_silver', faction: 'monks', kept: true },
    ]);
    expect(s.of('sfx').map((e) => e.id)).toContain('goal');
    expect(s.of('chronicle').at(-1)).toMatchObject({
      text: 'Oath kept: 100 silver. +115 renown.',
      tone: 'good',
    });
  });

  it('broken: half the price is taken, the faction is not pleased', () => {
    const s = setup({ startT: oathT(2) + 1 });
    const { w } = s;
    s.swear([SILVER], 0);
    w.town.silver = 99;
    s.season();
    s.season();
    // Half of 115 is 57.5: the reeve is charged 58.
    expect(w.run.oathRenown).toBe(-58);
    expect(w.town.favor.monks).toBe(FAVOR.start - OATH_RULES.brokenFavor);
    expect(s.of('oathJudged')).toEqual([
      { type: 'oathJudged', id: 'monks_silver', faction: 'monks', kept: false, renown: -58 },
    ]);
    expect(s.of('sfx').map((e) => e.id)).not.toContain('goal');
    expect(s.of('chronicle').at(-1)).toMatchObject({
      text: 'Oath broken: 100 silver. -58 renown.',
      tone: 'bad',
    });
    s.run(2);
    expect(s.of('oathJudged')).toHaveLength(1);
  });

  it('judges a hero level and a count of foes slain', () => {
    const { w } = setup();
    expect(promiseMet(w, { heroLevel: 2 })).toBe(false);
    const h = addHero(w, 2);
    expect(promiseMet(w, { heroLevel: 2 })).toBe(true);
    expect(promiseMet(w, { heroLevel: 3 })).toBe(false);
    h.kind = 'fyrd';
    expect(promiseMet(w, { heroLevel: 2 })).toBe(false);
    w.run.stats.kills = 29;
    expect(promiseMet(w, { kills: 30 })).toBe(false);
    w.run.stats.kills = 30;
    expect(promiseMet(w, { kills: 30 })).toBe(true);
    expect(promiseMet(w, { folk: w.town.folk })).toBe(true);
  });

  it('at the last Yule every outstanding oath is judged before the reign is counted', () => {
    const s = setup({ startT: REIGN_SECONDS - 20, after: [rulesModule] });
    const { w } = s;
    s.swear([{ ...SILVER, seasons: oathSeasons(w, 6) }], 0);
    s.swear(
      [{ id: 'ceorls_folk', faction: 'ceorls', need: { folk: 999 }, seasons: 2, renown: 100 }],
      0,
    );
    expect(w.moot.promises.map((p) => p.seasonsLeft)).toEqual([2, 2]);
    w.town.silver = 100;
    s.run(19);
    expect(w.phase).toBe('play');
    // The winter came and went: neither is due until Yule.
    expect(w.moot.promises).toHaveLength(2);
    s.run(2);
    expect(w.phase).toBe('over');
    expect(w.moot.promises).toEqual([]);
    expect(s.of('oathJudged').map((e) => [e.id, e.kept, e.renown])).toEqual([
      ['monks_silver', true, 115],
      ['ceorls_folk', false, -50],
    ]);
    expect(w.run.oathRenown).toBe(65);
    // The end's recount saw the oath's renown and the favor it moved.
    const ended = s.of('reignEnded');
    expect(ended).toHaveLength(1);
    expect(ended[0]?.renown).toBe(renownOf(w));
    expect(w.run.score).toBe(renownOf(w));
    expect(w.town.favor.monks).toBe(FAVOR.start + OATH_RULES.keptFavor);
    const order = s
      .of('chronicle')
      .map((e) => e.text)
      .filter((t) => t.startsWith('Oath'));
    expect(order).toEqual([
      'Oath kept: 100 silver. +115 renown.',
      'Oath broken: 999 folk. -50 renown.',
    ]);
  });

  it('a kept petition promise banks its 60 renown; a broken one costs none', () => {
    for (const kept of [true, false]) {
      const s = setup({ startT: oathT(2) + 31 });
      const { w } = s;
      const def = PETITIONS.find((p) => p.id === 'monks_granary')!;
      w.moot.pending = def.id;
      issue(w, { type: 'petition', choice: 0 });
      s.run(DT);
      expect(w.moot.promises[0]).toMatchObject({ renown: 60, source: 'petition' });
      w.town.food = kept ? 60 : 0;
      for (let i = 0; i < def.options[0].promise!.seasons; i++) s.season();
      expect(s.of('promiseJudged')).toHaveLength(1);
      expect(s.of('oathJudged')).toEqual([]);
      expect(w.run.oathRenown).toBe(kept ? OATH_RULES.petitionRenown : 0);
    }
  });
});

describe('the Charter line', () => {
  const base: ActivePromise = {
    petitionId: 'oath:ceorls_crofts',
    faction: 'ceorls',
    need: { houses: { level: 2, count: 12 } },
    seasonsLeft: 3,
    kept: {},
    broken: {},
    renown: 115,
    source: 'oath',
  };

  it('names the renown when it fits in 34 characters', () => {
    expect(promiseText(base)).toBe('Ceorls: 12 crofts. 3 left. +115');
    expect(promiseText({ ...base, need: { folk: 9 }, seasonsLeft: 1, renown: 60 })).toBe(
      'Ceorls: 9 folk. 1 season left. +60',
    );
    expect(promiseText({ ...base, renown: undefined })).toBe('Ceorls: 12 crofts. 3 seasons left.');
    expect(promiseText({ ...base, faction: 'thegns', need: { kills: 12 }, seasonsLeft: 4 })).toBe(
      'Thegns: 12 foes slain. 4 left +115',
    );
    // Too long with it: the line as it was.
    expect(promiseText({ ...base, faction: 'thegns', need: { heroLevel: 3 } })).toBe(
      'Thegns: a hero of level 3. 3 left.',
    );
    for (const f of FACTIONS) {
      for (const t of OATHS[f]) {
        const { w } = setup({ shire: 'wyrmfell' });
        w.town.folk = 88;
        w.town.silver = 900;
        for (let left = 1; left <= 6; left++) {
          const text = promiseText({
            ...base,
            faction: f,
            need: oathNeed(w, t),
            seasonsLeft: left,
          });
          expect(text.length, text).toBeLessThanOrEqual(34);
        }
      }
    }
  });
});

describe('counters', () => {
  it('a doom proclaimed is counted', () => {
    const s = setup();
    s.w.town.food = 100;
    issue(s.w, { type: 'doom', id: 'feast' });
    s.run(DT);
    expect(s.of('doomProclaimed')).toHaveLength(1);
    expect(s.w.run.stats.dooms).toBe(1);
    // A rejected one is not.
    issue(s.w, { type: 'doom', id: 'feast' });
    s.run(DT);
    expect(s.w.run.stats.dooms).toBe(1);
  });
});
