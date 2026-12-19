import { describe, expect, it } from 'vitest';
import { ECON, FAVOR, FOLK, HOUSES, SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import type { GameEvents } from '../../engine/events';
import { addFear } from '../../sim/combat';
import type { Building, BuildingKind, HeirloomId } from '../../sim/types';
import { placeBuilding, removeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { skipErrands } from '../errands';
import { createGame, createHeadlessGame, type Game } from '../game';
import { folkModule, houseNeeds, houseStatus, moodParts, titheNow } from './index';

const DT = 1 / 60;
const WINTER = SEASON_SECONDS * 3;
const LOGGED = [
  'houseChanged',
  'folkArrived',
  'folkLeft',
  'tithePaid',
  'almsArrived',
  'chronicle',
  'sfx',
] as const;

type Logged = {
  [K in (typeof LOGGED)[number]]: { type: K } & GameEvents[K];
}[(typeof LOGGED)[number]];

interface Town {
  game: Game;
  w: World;
  log: Logged[];
  of<K extends Logged['type']>(type: K): Extract<Logged, { type: K }>[];
  days(n?: number): void;
  /** Runs to the first tick of the next season (its tithe and first day included). */
  season(): void;
  /** A finished building; workers are set by hand because `works` is not in this game. */
  put(kind: BuildingKind, tx: number, ty: number, staff?: number): Building;
}

interface TownOptions {
  startT?: number;
  heirlooms?: HeirloomId[];
  god?: boolean;
}

// The folk module alone on the calendar, so these stay exact whatever the other modules do.
function town(opts: TownOptions = {}): Town {
  const game = createGame({
    seed: 'folk',
    modules: [calendarModule, folkModule],
    heirlooms: opts.heirlooms,
    god: opts.god,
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
    log,
    of: (type) => log.filter((e) => e.type === type) as never,
    days(n = 1) {
      for (let i = 0; i < n; i++) {
        const was = w.cal.dayCount;
        while (w.cal.dayCount === was) game.step(DT);
      }
    },
    season() {
      const was = w.cal.season;
      while (w.cal.season === was) game.step(DT);
    },
    put(kind, tx, ty, staff = 0) {
      const b = placeBuilding(w, kind, tx, ty);
      b.staff = staff;
      return b;
    },
  };
}

describe('eating, hearths and beds', () => {
  it('each head eats a tenth of a food a day', () => {
    const t = town();
    t.days();
    expect(t.w.town.food).toBeCloseTo(40 - 6 * ECON.eatPerFolk);
    expect(t.w.town.hungry).toBe(false);
    t.days(9);
    expect(t.w.town.food).toBeCloseTo(40 - 6);
  });

  it('eats the last crumb without going hungry, then goes hungry', () => {
    const t = town();
    t.w.town.food = 0.6;
    t.days();
    expect(t.w.town.food).toBe(0);
    expect(t.w.town.hungry).toBe(false);
    t.days();
    expect(t.w.town.hungry).toBe(true);
    t.w.town.food = 0.5;
    t.days();
    expect(t.w.town.food).toBe(0);
    expect(t.w.town.hungry).toBe(true);
    t.w.town.food = 5;
    t.days();
    expect(t.w.town.hungry).toBe(false);
  });

  it('counts the beds of the hall and of finished houses by level', () => {
    const t = town();
    t.days();
    expect(t.w.town.beds).toBe(HOUSES.hallBeds);
    t.put('cot', 0, 8);
    t.put('cot', 0, 9).level = 2;
    t.put('cot', 0, 10).level = 3;
    placeBuilding(t.w, 'cot', 0, 11, 2);
    t.days();
    expect(t.w.town.beds).toBe(6 + 2 + 4 + 6);
  });

  it('burns wood in winter only: a tenth per house and two for the hall', () => {
    const summer = town();
    summer.put('cot', 0, 8);
    summer.days(3);
    expect(summer.w.town.wood).toBe(40);
    expect(summer.w.town.cold).toBe(false);

    const t = town({ startT: WINTER });
    t.put('cot', 0, 8);
    t.put('cot', 0, 9);
    placeBuilding(t.w, 'cot', 0, 10, 2);
    t.days();
    expect(t.w.town.wood).toBeCloseTo(40 - 2 * ECON.hearthPerHouse - ECON.hearthHall);
    expect(t.w.town.cold).toBe(false);
    t.w.town.wood = 0.3;
    t.days();
    expect(t.w.town.wood).toBe(0);
    expect(t.w.town.cold).toBe(true);
  });
});

describe('alms', () => {
  it('a cart of grain comes once, the first foodless winter day of years 1 and 2', () => {
    const t = town({ startT: WINTER });
    t.w.town.food = 0;
    t.days();
    expect(t.of('almsArrived')).toEqual([{ type: 'almsArrived', food: FOLK.almsFood }]);
    expect(t.of('chronicle')).toEqual([
      { type: 'chronicle', text: 'A cart of grain from the abbey. No note.', tone: 'good' },
    ]);
    expect(t.w.town.almsGiven).toBe(true);
    expect(t.w.town.hungry).toBe(false);
    expect(t.w.town.food).toBeCloseTo(FOLK.almsFood - 6 * ECON.eatPerFolk);

    t.w.town.food = 0;
    t.days(3);
    expect(t.of('almsArrived')).toHaveLength(1);
    expect(t.w.town.hungry).toBe(true);
  });

  it('comes in the second winter too, but not in autumn and not in year 3', () => {
    const second = town({ startT: YEAR_SECONDS + WINTER });
    second.w.town.food = 0;
    second.days();
    expect(second.of('almsArrived')).toHaveLength(1);

    const autumn = town({ startT: SEASON_SECONDS * 2 });
    autumn.w.town.food = 0;
    autumn.days(5);
    expect(autumn.of('almsArrived')).toHaveLength(0);
    expect(autumn.w.town.hungry).toBe(true);

    const third = town({ startT: YEAR_SECONDS * 2 + WINTER });
    third.w.town.food = 0;
    third.days(5);
    expect(third.of('almsArrived')).toHaveLength(0);
    expect(third.w.town.almsGiven).toBe(false);
  });
});

describe('houses', () => {
  it('a cot by a well becomes a croft after exactly 5 fed days', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    const far = t.put('cot', 0, 4);
    t.put('well', 2, 10);
    t.days(HOUSES.upgradeDays - 1);
    expect(cot.level).toBe(1);
    expect(cot.okDays).toBe(4);
    t.days();
    expect(cot.level).toBe(2);
    expect(cot.maxHp).toBe(HOUSES.hp[1]);
    expect(cot.hp).toBe(HOUSES.hp[1]);
    expect(cot.okDays).toBe(0);
    expect(t.of('houseChanged')).toEqual([
      { type: 'houseChanged', id: cot.id, tx: 0, ty: 8, from: 1, to: 2 },
    ]);
    expect(t.of('sfx').map((e) => e.id)).toContain('house_up');
    // Three plots from the well is out of reach.
    expect(far.level).toBe(1);
    // A croft with no ale or minster goes no further.
    t.days(10);
    expect(cot.level).toBe(2);
    expect(cot.badDays).toBe(0);
  });

  it('slides back 8 days after the well goes, keeping no more hp than a cot has', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    const well = t.put('well', 1, 8);
    t.days(HOUSES.upgradeDays);
    expect(cot.level).toBe(2);
    removeBuilding(t.w, well);
    t.days(HOUSES.downgradeDays - 1);
    expect(cot.level).toBe(2);
    expect(cot.badDays).toBe(7);
    t.days();
    expect(cot.level).toBe(1);
    expect(cot.maxHp).toBe(HOUSES.hp[0]);
    expect(cot.hp).toBe(HOUSES.hp[0]);
    expect(cot.badDays).toBe(0);
    expect(t.of('houseChanged').at(-1)).toMatchObject({ id: cot.id, from: 2, to: 1 });
    expect(t.of('sfx').map((e) => e.id)).toContain('house_down');
  });

  it('a hurt croft stays hurt on the way down, and a well coming back saves it', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    const well = t.put('well', 1, 8);
    t.days(HOUSES.upgradeDays);
    removeBuilding(t.w, well);
    t.days(5);
    t.put('well', 1, 8);
    t.days();
    expect(cot.badDays).toBe(0);
    removeBuilding(t.w, t.w.buildings.at(-1)!);
    cot.hp = 12;
    t.days(HOUSES.downgradeDays);
    expect(cot.level).toBe(1);
    expect(cot.hp).toBe(12);
  });

  it('hunger stops a cot bettering itself and wears a croft down', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    t.put('well', 1, 8);
    t.days(3);
    t.w.town.food = 0;
    t.days();
    expect(cot.okDays).toBe(0);
    t.w.town.food = 40;
    t.days(HOUSES.upgradeDays);
    expect(cot.level).toBe(2);
    t.w.town.food = 0;
    t.days(HOUSES.downgradeDays);
    expect(cot.level).toBe(1);
  });

  it('a longhouse needs both a working alehouse and a working minster', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    t.put('well', 1, 8);
    const ale = t.put('alehouse', 3, 8, 0);
    t.days(HOUSES.upgradeDays);
    expect(cot.level).toBe(2);
    expect(houseNeeds(t.w, cot, 3)).toEqual({ fed: true, well: true, ale: false, minster: false });

    // An alehouse with nobody in it pours nothing.
    t.days(6);
    ale.staff = 1;
    t.days(6);
    expect(cot.level).toBe(2);
    expect(houseNeeds(t.w, cot, 3)).toEqual({ fed: true, well: true, ale: true, minster: false });

    const minster = t.put('minster', 0, 11, 1);
    ale.staff = 0;
    t.days(6);
    expect(cot.level).toBe(2);

    ale.staff = 1;
    t.days(HOUSES.upgradeDays - 1);
    expect(cot.level).toBe(2);
    t.days();
    expect(cot.level).toBe(3);
    expect(cot.hp).toBe(HOUSES.hp[2]);
    expect(t.of('houseChanged').at(-1)).toMatchObject({ from: 2, to: 3 });

    // Losing the minster's priest costs the longhouse, not the croft under it.
    minster.staff = 0;
    t.days(HOUSES.downgradeDays);
    expect(cot.level).toBe(2);
    t.days(HOUSES.downgradeDays + 2);
    expect(cot.level).toBe(2);
  });

  it("a minster four plots off counts only with Saint Wynn's Bell", () => {
    for (const bell of [false, true]) {
      const t = town({ heirlooms: bell ? ['bell'] : [] });
      const cot = t.put('cot', 0, 8);
      cot.level = 2;
      t.put('well', 1, 8);
      t.put('alehouse', 1, 9, 1);
      t.put('minster', 4, 8, 1);
      t.days(HOUSES.upgradeDays);
      expect(cot.level).toBe(bell ? 3 : 2);
    }
  });

  it('a haunted house fails every need, and the haunting wears off by the second', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    const croft = t.put('cot', 0, 9);
    croft.level = 2;
    t.put('well', 1, 8);
    cot.hauntT = 100;
    croft.hauntT = 100;
    expect(houseNeeds(t.w, croft, 2)).toEqual({
      fed: false,
      well: false,
      ale: true,
      minster: true,
    });
    expect(houseNeeds(t.w, croft, 1)).toEqual({ fed: true, well: true, ale: true, minster: true });
    t.days(HOUSES.downgradeDays);
    expect(cot.level).toBe(1);
    expect(cot.okDays).toBe(0);
    expect(croft.level).toBe(1);
    expect(cot.hauntT).toBeGreaterThan(91);
    expect(cot.hauntT).toBeLessThan(93);

    cot.hauntT = 0.5;
    t.days();
    expect(cot.hauntT).toBe(0);
    t.days(HOUSES.upgradeDays);
    expect(cot.level).toBe(2);
  });

  it('says where a house stands in at most 34 characters', () => {
    const t = town();
    const cot = t.put('cot', 0, 8);
    expect(houseStatus(t.w, cot)).toBe('Cot. Wants a well.');
    t.w.town.hungry = true;
    expect(houseStatus(t.w, cot)).toBe('Cot. Wants food and a well.');
    t.w.town.hungry = false;
    const well = t.put('well', 1, 8);
    expect(houseStatus(t.w, cot)).toBe('Cot. A croft in 5 days.');
    cot.okDays = 4;
    expect(houseStatus(t.w, cot)).toBe('Cot. A croft in 1 day.');
    cot.level = 2;
    cot.okDays = 0;
    expect(houseStatus(t.w, cot)).toBe('Croft. Wants ale and a minster.');
    const ale = t.put('alehouse', 1, 9, 1);
    expect(houseStatus(t.w, cot)).toBe('Croft. Wants a minster.');
    t.put('minster', 1, 10, 1);
    expect(houseStatus(t.w, cot)).toBe('Croft. A longhouse in 5 days.');
    cot.level = 3;
    expect(houseStatus(t.w, cot)).toBe('Longhouse. Content.');
    ale.staff = 0;
    expect(houseStatus(t.w, cot)).toBe('Longhouse. Lacks ale.');
    cot.hauntT = 3;
    expect(houseStatus(t.w, cot)).toBe('Haunted!');
    cot.hauntT = 0;
    cot.buildT = 2;
    expect(houseStatus(t.w, cot)).toBe('Being raised.');
    expect(houseStatus(t.w, well)).toBe('');
  });

  it('never writes a status line too long for the card', () => {
    for (let mask = 0; mask < 16; mask++) {
      for (const level of [1, 2, 3] as const) {
        const t = town();
        const cot = t.put('cot', 0, 8);
        cot.level = level;
        t.w.town.hungry = (mask & 1) > 0;
        if (mask & 2) t.put('well', 1, 8);
        if (mask & 4) t.put('alehouse', 1, 9, 1);
        if (mask & 8) t.put('minster', 1, 10, 1);
        const s = houseStatus(t.w, cot);
        expect(s.length).toBeGreaterThan(0);
        expect(s.length, s).toBeLessThanOrEqual(34);
      }
    }
  });
});

describe('mood', () => {
  /** The mood target after one day in a town arranged by `arrange`. */
  function target(arrange: (t: Town) => void, opts: TownOptions = {}): number {
    const t = town(opts);
    arrange(t);
    t.days();
    const parts = moodParts(t.w);
    const sum = parts.reduce((n, p) => n + p.amount, 0);
    expect(Math.max(0, Math.min(100, sum))).toBeCloseTo(t.w.town.moodTarget);
    expect(parts.every((p) => p.amount !== 0 && p.label.length > 0)).toBe(true);
    return t.w.town.moodTarget;
  }
  const fed = FOLK.moodBase + FOLK.fed;

  it('a fed town with a bed for everyone sits at base + fed', () => {
    expect(target(() => {})).toBe(fed);
    const t = town();
    t.days();
    expect(moodParts(t.w)).toEqual([
      { label: 'The burh', amount: 50 },
      { label: 'Fed', amount: 10 },
    ]);
  });

  it('hunger drops the target by 40 against fed', () => {
    const hungry = target((t) => (t.w.town.food = 0));
    expect(hungry).toBe(FOLK.moodBase + FOLK.hungry);
    expect(fed - hungry).toBe(40);
  });

  it('the homeless share counts 20 against', () => {
    expect(target((t) => (t.w.town.folk = 12))).toBeCloseTo(fed + 0.5 * FOLK.homeless);
    expect(target((t) => (t.w.town.folk = 8))).toBeCloseTo(fed + 0.25 * FOLK.homeless);
  });

  it('ale and minster count by the share of houses they reach', () => {
    const houses = (t: Town): void => {
      t.put('cot', 0, 8);
      t.put('cot', 9, 0);
    };
    expect(target(houses)).toBe(fed);
    expect(
      target((t) => {
        houses(t);
        t.put('alehouse', 1, 8, 1);
      }),
    ).toBeCloseTo(fed + 0.5 * FOLK.ale);
    expect(
      target((t) => {
        houses(t);
        t.put('alehouse', 1, 8, 0);
        t.put('minster', 1, 9, 1);
        t.put('minster', 8, 0, 1);
      }),
    ).toBeCloseTo(fed + FOLK.minster);
    expect(
      target((t) => {
        houses(t);
        t.put('alehouse', 1, 8, 1);
        t.put('alehouse', 8, 1, 1);
        t.put('minster', 8, 0, 1);
      }),
    ).toBeCloseTo(fed + FOLK.ale + 0.5 * FOLK.minster);
    // No houses, nobody to cheer.
    expect(target((t) => t.put('alehouse', 1, 8, 1))).toBe(fed);
  });

  it('finished rune stones lift it 5 each, twice at most', () => {
    expect(target((t) => t.put('runestone', 0, 8))).toBe(fed + FOLK.runestone);
    expect(
      target((t) => {
        for (let i = 0; i < 3; i++) t.put('runestone', i, 8);
      }),
    ).toBe(fed + 2 * FOLK.runestone);
    expect(target((t) => placeBuilding(t.w, 'runestone', 0, 8, 2))).toBe(fed);
  });

  it('a winter day without wood costs 15', () => {
    expect(target((t) => (t.w.town.wood = 0), { startT: WINTER })).toBe(fed + FOLK.cold);
    expect(target(() => {}, { startT: WINTER })).toBe(fed);
  });

  it('fear is taken off and fades half a point a day', () => {
    const t = town();
    addFear(t.w, 6);
    t.days();
    expect(t.w.town.moodTarget).toBe(fed - 6);
    expect(t.w.town.fear).toBe(6 - FOLK.fearFade);
    expect(moodParts(t.w)).toContainEqual({ label: 'Fear', amount: -5.5 });
    t.days(20);
    expect(t.w.town.fear).toBe(0);
    expect(t.w.town.moodTarget).toBe(fed);
  });

  it('adds every mod and the average favor', () => {
    const t = town();
    t.w.town.mods.push(
      { id: 'feast', amount: 15, seasonsLeft: 2 },
      { id: 'double_tithe', amount: -4, seasonsLeft: 4 },
    );
    t.days();
    expect(t.w.town.moodTarget).toBe(fed + 11);
    expect(moodParts(t.w).slice(2)).toEqual([
      { label: 'Feast', amount: 15 },
      { label: 'Double tithe', amount: -4 },
    ]);

    expect(target((t) => (t.w.town.favor.ceorls = 80))).toBeCloseTo(fed + 10 / FOLK.favorDivisor);
    expect(target((t) => (t.w.town.favor.monks = 5))).toBeCloseTo(fed - 15 / FOLK.favorDivisor);
  });

  it('is clamped to 0..100', () => {
    const mod = (amount: number) => (t: Town) =>
      void t.w.town.mods.push({ id: 'x', amount, seasonsLeft: 9 });
    expect(target(mod(200))).toBe(100);
    expect(target(mod(-200))).toBe(0);
  });

  it('moves two points a day toward its target and stops there', () => {
    const t = town();
    t.w.town.folk = 2;
    t.w.town.mods.push({ id: 'x', amount: 5, seasonsLeft: 9 });
    expect(t.w.town.mood).toBe(FOLK.moodStart);
    t.days();
    expect(t.w.town.mood).toBe(62);
    t.days(2);
    expect(t.w.town.mood).toBe(65);
    t.days();
    expect(t.w.town.mood).toBe(65);
    t.w.town.mods.length = 0;
    t.w.town.food = 0;
    t.days(3);
    expect(t.w.town.mood).toBe(59);
  });

  it('mods count down at each season change and go when they finish', () => {
    const t = town({ startT: SEASON_SECONDS - 3 });
    t.w.town.mods.push(
      { id: 'a', amount: 1, seasonsLeft: 1 },
      { id: 'b', amount: 2, seasonsLeft: 2 },
      { id: 'c', amount: 3, seasonsLeft: 1 },
    );
    t.days(2);
    expect(t.w.town.mods).toHaveLength(3);
    t.season();
    expect(t.w.town.mods).toEqual([{ id: 'b', amount: 2, seasonsLeft: 1 }]);
    t.season();
    expect(t.w.town.mods).toEqual([]);
  });
});

describe('arrivals and departures', () => {
  it('a newcomer every 3 days while there is a bed, and none after', () => {
    const t = town();
    t.w.town.folk = 4;
    t.days(2);
    expect(t.w.town.folk).toBe(4);
    t.days();
    expect(t.w.town.folk).toBe(5);
    expect(t.of('folkArrived')).toEqual([{ type: 'folkArrived', count: 1 }]);
    expect(t.of('sfx').map((e) => e.id)).toEqual(['folk_arrive']);
    t.days(3);
    expect(t.w.town.folk).toBe(6);
    t.days(12);
    expect(t.w.town.folk).toBe(HOUSES.hallBeds);
    t.put('cot', 0, 8);
    t.days(12);
    expect(t.w.town.folk).toBe(HOUSES.hallBeds + HOUSES.beds[0]);
  });

  it('every 2 days when the mood is 75 or better', () => {
    const t = town();
    t.w.town.folk = 2;
    t.w.town.mood = 80;
    t.w.town.mods.push({ id: 'x', amount: 20, seasonsLeft: 9 });
    t.days(4);
    expect(t.w.town.folk).toBe(4);
  });

  it('nobody comes while the mood is under 50', () => {
    const t = town();
    t.w.town.folk = 2;
    t.w.town.mood = 49;
    t.w.town.mods.push({ id: 'x', amount: -11, seasonsLeft: 9 });
    t.days(10);
    expect(t.w.town.mood).toBe(49);
    expect(t.w.town.folk).toBe(2);
    t.w.town.mods.length = 0;
    t.days(3);
    expect(t.w.town.folk).toBe(3);
  });

  it('one leaves every 4 days while the mood is under 25, never below 2', () => {
    const t = town();
    t.w.town.mood = 20;
    t.w.town.mods.push({ id: 'x', amount: -40, seasonsLeft: 9 });
    t.days(3);
    expect(t.w.town.folk).toBe(6);
    t.days();
    expect(t.w.town.folk).toBe(5);
    expect(t.of('folkLeft')).toEqual([{ type: 'folkLeft', count: 1, cause: 'mood' }]);
    expect(t.of('sfx').map((e) => e.id)).toEqual(['folk_leave']);
    t.days(40);
    expect(t.w.town.folk).toBe(FOLK.floor);
    expect(t.of('folkLeft')).toHaveLength(4);
  });

  it('hunger sends one more away every 5 days', () => {
    const t = town();
    t.w.town.food = 0;
    t.days(4);
    expect(t.w.town.folk).toBe(6);
    t.days();
    expect(t.w.town.folk).toBe(5);
    expect(t.of('folkLeft')).toEqual([{ type: 'folkLeft', count: 1, cause: 'hunger' }]);
    // Hungry and miserable together: both clocks run.
    t.w.town.mood = 10;
    t.days(20);
    expect(t.of('folkLeft').filter((e) => e.cause === 'hunger').length).toBeGreaterThan(1);
    expect(t.of('folkLeft').filter((e) => e.cause === 'mood').length).toBeGreaterThan(0);
    expect(t.w.town.folk).toBe(FOLK.floor);
  });

  it('nobody leaves under god, and nobody comes or goes once the hall is gone', () => {
    const god = town({ god: true });
    god.w.town.food = 0;
    god.w.town.mood = 0;
    god.days(30);
    expect(god.w.town.folk).toBe(6);
    expect(god.of('folkLeft')).toEqual([]);

    const t = town();
    removeBuilding(t.w, t.w.buildings[0]!);
    t.put('cot', 0, 8);
    t.w.town.folk = 1;
    t.days(10);
    t.w.town.folk = 6;
    t.w.town.food = 0;
    t.w.town.mood = 0;
    t.days(30);
    expect(t.w.town.beds).toBe(HOUSES.beds[0]);
    expect(t.of('folkArrived')).toEqual([]);
    expect(t.of('folkLeft')).toEqual([]);
  });
});

describe('tithe', () => {
  function tithing(opts: TownOptions = {}): Town {
    const t = town({ ...opts, startT: SEASON_SECONDS - 0.5 });
    t.put('cot', 0, 0);
    t.put('cot', 1, 0).level = 2;
    t.put('cot', 2, 0).level = 3;
    // One cot under a working market, one under an empty market, one haunted, one unbuilt.
    t.put('cot', 9, 11);
    t.put('market', 8, 11, 1);
    t.put('cot', 0, 11);
    t.put('market', 1, 11, 0);
    t.put('cot', 5, 0).hauntT = 30;
    placeBuilding(t.w, 'cot', 6, 0, 2);
    return t;
  }
  const ordinary = 1 + 2 + 4 + 1 * ECON.marketTitheMul + 1;

  it('pays by level, double under a working market, nothing when haunted', () => {
    const t = tithing();
    expect(t.of('tithePaid')).toEqual([]);
    expect(titheNow(t.w)).toBe(ordinary);
    t.season();
    expect(t.of('tithePaid')).toEqual([{ type: 'tithePaid', silver: ordinary }]);
    expect(t.w.town.silver).toBe(30 + ordinary);
    expect(t.of('sfx').map((e) => e.id)).toEqual(['coins']);
    t.season();
    expect(t.of('tithePaid')).toHaveLength(2);
  });

  it("is a quarter larger at the monks' boon and a fifth larger with the Writ", () => {
    const monks = tithing();
    monks.w.town.favor.monks = FAVOR.boon;
    expect(titheNow(monks.w)).toBe(Math.floor(ordinary * 1.25));
    monks.season();
    expect(monks.w.town.silver).toBe(30 + 12);

    const writ = tithing({ heirlooms: ['writ'] });
    writ.season();
    expect(writ.of('tithePaid')).toEqual([{ type: 'tithePaid', silver: 12 }]);

    const both = tithing({ heirlooms: ['writ'] });
    both.w.town.favor.monks = FAVOR.boon;
    expect(titheNow(both.w)).toBe(15);
  });

  it('is not due on the first day of the reign, and a town of no houses pays nothing', () => {
    const t = town();
    t.put('cot', 0, 0);
    t.days(3);
    expect(t.w.town.silver).toBe(30);

    const bare = town({ startT: SEASON_SECONDS - 0.5 });
    bare.season();
    expect(bare.of('tithePaid')).toEqual([]);
    expect(bare.of('sfx')).toEqual([]);
    expect(bare.w.town.silver).toBe(30);
  });
});

describe('in the whole headless game', () => {
  it('an idle burh eats its stores, gets the grain cart once and keeps two souls', () => {
    const game = createHeadlessGame({ seed: 'folk' });
    const w = game.world;
    // No tutorial holding the calendar: two years of ticks are two years.
    skipErrands(w);
    let alms = 0;
    let lines = 0;
    w.events.on('almsArrived', () => alms++);
    w.events.on('chronicle', (e) => {
      if (e.text.includes('abbey')) lines++;
    });
    for (let i = 0; i < YEAR_SECONDS * 2 * 60; i++) {
      game.step(DT);
      if (w.moot.pending) w.moot.pending = null;
      if (w.moot.oathOffer) w.moot.oathOffer = null;
    }
    expect(alms).toBe(1);
    expect(lines).toBe(1);
    expect(w.town.folk).toBeGreaterThanOrEqual(FOLK.floor);
    expect(w.town.food).toBeGreaterThanOrEqual(0);
    expect(w.town.wood).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(w.town.mood)).toBe(true);
  });
});
