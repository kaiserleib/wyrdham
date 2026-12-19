import { describe, expect, it } from 'vitest';
import { CAL, ECON, FAVOR, FOLK, RENOWN, SEASON_SECONDS } from '../../content/economy';
import { FAVOR_RULES, TIER_LINES, tierOf, WANTS } from '../../content/factions';
import { HERO_RULES, TOWER } from '../../content/heroes';
import { LINE_MAX } from '../../content/lines';
import type { FavorTier, GameEvents } from '../../engine/events';
import { FONT_UI, glyphFor } from '../../gfx/font';
import { tileCx, tileCy } from '../../sim/grid';
import { canDoom, heroPrice } from '../../sim/queries';
import { FACTIONS, type BuildingKind, type FactionId, type Foe, type Hero } from '../../sim/types';
import { issue, placeBuilding, type World } from '../../sim/world';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { skipErrands } from '../errands';
import { warded } from '../foes/targets';
import { titheNow } from '../folk';
import { createGame, type Game } from '../game';
import { heroDamage, heroesModule } from '../heroes';
import type { GameModule } from '../module';
import { mootModule } from '../moot';
import { renownOf } from '../rules';
import { towersModule } from '../towers';
import { dailyOutput } from '../works';
import {
  ceorlsYield,
  favorModule,
  favorTier,
  monksTithe,
  thegnsDamage,
  thegnsHeal,
  wantsNow,
} from './index';

const DT = 1 / 60;
const GAIN = 2;
const DRIFT = FAVOR_RULES.drift;

interface Setup {
  game: Game;
  w: World;
  tiers: GameEvents['favorTier'][];
  lines: GameEvents['chronicle'][];
  left: GameEvents['folkLeft'][];
  run(seconds: number): void;
  /** Runs to the first tick of the next season. */
  season(): void;
  put(kind: BuildingKind, tx: number, ty: number): void;
}

// Favor alone on the calendar: the town is set by hand, so the numbers stay exact.
function setup(more: readonly GameModule[] = [], opts: { god?: boolean } = {}): Setup {
  const game = createGame({
    seed: 'favor',
    // Saltmere offers every building, so every want is on offer.
    shire: 'saltmere',
    god: opts.god,
    modules: [commandsModule, calendarModule, favorModule, mootModule, ...more],
  });
  const w = game.world;
  const tiers: GameEvents['favorTier'][] = [];
  const lines: GameEvents['chronicle'][] = [];
  const left: GameEvents['folkLeft'][] = [];
  w.events.on('favorTier', (e) => tiers.push({ ...e }));
  w.events.on('chronicle', (e) => lines.push({ ...e }));
  w.events.on('folkLeft', (e) => left.push({ ...e }));
  // A town that meets nothing but Pride and Peace, which need only quiet.
  w.town.hungry = true;
  w.town.mood = 40;
  w.town.food = 0;
  w.town.folk = 10;
  // Favor is judged on a plain town: no errand holds the calendar or a building back.
  skipErrands(w);
  // The spring moot would hold the clock: swear nothing at once.
  const step = (): void => {
    if (w.moot.oathOffer !== null) w.commands.push({ type: 'oath', choice: -1 });
    game.step(DT);
  };
  step();
  return {
    game,
    w,
    tiers,
    lines,
    left,
    run(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) step();
    },
    season() {
      const was = w.cal.season;
      for (let i = 0; w.cal.season === was; i++) {
        if (i > SEASON_SECONDS * 70) throw new Error('the calendar is not moving');
        step();
      }
    },
    put(kind, tx, ty) {
      placeBuilding(w, kind, tx, ty).staff = 1;
    },
  };
}

function met(w: World, f: FactionId): boolean[] {
  return wantsNow(w, f).map((x) => x.met);
}

function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

describe('content', () => {
  it('has the nine wants of the design, short enough for the Charter sheet', () => {
    const ids = FACTIONS.flatMap((f) => WANTS[f].map((x) => x.id));
    expect(ids).toEqual([
      'bread',
      'ale',
      'cheer',
      'hero',
      'arms',
      'pride',
      'minster',
      'alms',
      'peace',
    ]);
    for (const f of FACTIONS) {
      expect(WANTS[f]).toHaveLength(3);
      for (const want of WANTS[f]) {
        expect(want.label.length).toBeLessThanOrEqual(8);
        expect(drawable(want.label)).toBe(true);
        expect(want.gain).toBe(GAIN);
      }
      // Everything given outruns the drift by as much as nothing given falls behind.
      expect(WANTS[f].reduce((n, x) => n + x.gain, 0) - DRIFT).toBe(DRIFT);
    }
    expect(WANTS.ceorls[1]?.needsAny).toEqual(['alehouse']);
    expect(WANTS.thegns[1]?.needsAny).toEqual(['tower', 'smithy']);
    expect(WANTS.monks[0]?.needsAny).toEqual(['minster']);
  });

  it('has a drawable line that fits the strip for every crossing', () => {
    const all = new Set<string>();
    for (const f of FACTIONS) {
      for (const line of [
        ...Object.values(TIER_LINES[f].up),
        ...Object.values(TIER_LINES[f].down),
      ]) {
        expect(line.length, line).toBeLessThanOrEqual(LINE_MAX);
        expect(drawable(line), line).toBe(true);
        all.add(line);
      }
    }
    expect(all.size).toBe(18);
  });

  it('reads the four tiers off the thresholds', () => {
    expect(tierOf(FAVOR.bane)).toBe('bane');
    expect(tierOf(FAVOR.bane + 1)).toBe('none');
    expect(tierOf(FAVOR.boon - 1)).toBe('none');
    expect(tierOf(FAVOR.boon)).toBe('boon');
    expect(tierOf(FAVOR_RULES.devoted - 1)).toBe('boon');
    expect(tierOf(FAVOR_RULES.devoted)).toBe('devoted');
    expect([FAVOR.bane, FAVOR.boon, FAVOR_RULES.devoted]).toEqual([25, 70, 90]);
  });
});

describe('the season turn', () => {
  it('judges nothing as the reign opens', () => {
    const { w, run } = setup();
    run(1);
    expect(w.town.favor).toEqual({ ceorls: 50, thegns: 50, monks: 50 });
  });

  it('pays each want met over the season just ended, then takes the drift', () => {
    const { w, season } = setup();
    season();
    // Hungry, sour, nothing built: only Pride and Peace hold.
    expect(w.town.favor).toEqual({
      ceorls: 50 - DRIFT,
      thegns: 50 + GAIN - DRIFT,
      monks: 50 + GAIN - DRIFT,
    });
  });

  it('gives a faction with everything three a season', () => {
    const s = setup([heroesModule]);
    const { w } = s;
    w.town.hungry = false;
    w.town.mood = FAVOR_RULES.cheerMood;
    w.town.food = w.town.folk;
    s.put('alehouse', 0, 0);
    s.put('tower', 1, 0);
    s.put('minster', 2, 0);
    s.put('lodge', 2, 7);
    s.run(HERO_RULES.arriveSeconds + 0.1);
    for (const f of FACTIONS) expect(met(w, f), f).toEqual([true, true, true]);
    s.season();
    expect(w.town.favor).toEqual({ ceorls: 53, thegns: 53, monks: 53 });
    s.season();
    expect(w.town.favor).toEqual({ ceorls: 56, thegns: 56, monks: 56 });
  });

  it('judges each want by its own rule', () => {
    const s = setup([heroesModule]);
    const { w } = s;
    expect(met(w, 'ceorls')).toEqual([true, false, false]);
    expect(met(w, 'thegns')).toEqual([false, false, true]);
    expect(met(w, 'monks')).toEqual([false, false, true]);

    w.town.mood = FAVOR_RULES.cheerMood - 1;
    expect(met(w, 'ceorls')[2]).toBe(false);
    w.town.mood = FAVOR_RULES.cheerMood;
    expect(met(w, 'ceorls')[2]).toBe(true);

    // An alehouse still going up, or with nobody in it, is no alehouse.
    const ale = placeBuilding(w, 'alehouse', 0, 0, 5);
    expect(met(w, 'ceorls')[1]).toBe(false);
    ale.buildT = 0;
    expect(met(w, 'ceorls')[1]).toBe(false);
    ale.staff = 1;
    expect(met(w, 'ceorls')[1]).toBe(true);

    s.put('smithy', 1, 0);
    expect(met(w, 'thegns')[1]).toBe(true);

    w.town.food = w.town.folk - 1;
    expect(met(w, 'monks')[1]).toBe(false);
    w.town.food = w.town.folk;
    expect(met(w, 'monks')[1]).toBe(true);

    s.put('hide', 1, 7);
    s.run(HERO_RULES.arriveSeconds + 0.1);
    expect(met(w, 'thegns')[0]).toBe(true);
    // The fyrd are not the thegns' idea of a hero.
    for (const h of w.heroes.items as Hero[]) if (h.active) h.kind = 'fyrd';
    expect(met(w, 'thegns')[0]).toBe(false);
  });

  it('Bread fails for the whole season after one hungry day, and starts clean at the turn', () => {
    const s = setup();
    const { w } = s;
    s.season();
    const after = w.town.favor.ceorls;
    w.town.hungry = false;
    s.run(CAL.daySeconds * 2);
    expect(met(w, 'ceorls')[0]).toBe(true);
    w.town.hungry = true;
    s.run(CAL.daySeconds);
    w.town.hungry = false;
    s.run(CAL.daySeconds);
    expect(met(w, 'ceorls')[0]).toBe(false);
    s.season();
    expect(w.town.favor.ceorls).toBe(after - DRIFT);
    expect(met(w, 'ceorls')[0]).toBe(true);
    s.season();
    expect(w.town.favor.ceorls).toBe(after - DRIFT + GAIN - DRIFT);
  });

  it('Pride fails for a season in which a building fell, but not for the hall', () => {
    const s = setup();
    const { w } = s;
    w.events.emit('buildingDestroyed', { id: 1, kind: 'hall', tx: 3, ty: 5 });
    expect(met(w, 'thegns')[2]).toBe(true);
    w.events.emit('buildingDestroyed', { id: 2, kind: 'cot', tx: 0, ty: 0 });
    expect(met(w, 'thegns')[2]).toBe(false);
    s.season();
    expect(w.town.favor.thegns).toBe(50 - DRIFT);
    expect(met(w, 'thegns')[2]).toBe(true);
    s.season();
    expect(w.town.favor.thegns).toBe(50 - DRIFT + GAIN - DRIFT);
  });

  it('Peace fails for four season turns after a Double Tithe', () => {
    const s = setup();
    const { w } = s;
    s.season();
    issue(w, { type: 'doom', id: 'tithe' });
    s.run(DT);
    expect(met(w, 'monks')[2]).toBe(false);
    let monks = w.town.favor.monks;
    for (let i = 0; i < FAVOR_RULES.peaceSeasons; i++) {
      s.season();
      expect(w.town.favor.monks, `turn ${i}`).toBe(monks - DRIFT);
      monks = w.town.favor.monks;
    }
    expect(met(w, 'monks')[2]).toBe(true);
    s.season();
    expect(w.town.favor.monks).toBe(monks + GAIN - DRIFT);
  });

  it('a want the shire can never meet pays a little unasked; one merely not yet offered does not', () => {
    // Meadowham never has a minster, a tower or a smithy: Minster and Arms are waived there.
    const game = createGame({
      seed: 'm',
      modules: [commandsModule, calendarModule, favorModule, mootModule],
    });
    const w = game.world;
    skipErrands(w);
    w.town.hungry = true;
    w.town.mood = 40;
    w.town.food = 0;
    const turn = (): void => {
      const was = w.cal.season;
      while (w.cal.season === was) {
        if (w.moot.oathOffer !== null) w.commands.push({ type: 'oath', choice: -1 });
        game.step(DT);
      }
    };
    turn();
    const before = { ...w.town.favor };
    turn();
    const moved = (f: FactionId): number => w.town.favor[f] - before[f];
    // Saltmere offers everything: the same bare town there gets nothing for those wants.
    const s = setup();
    s.season();
    const there = { ...s.w.town.favor };
    s.season();
    const movedThere = (f: FactionId): number => s.w.town.favor[f] - there[f];
    expect(moved('monks') - movedThere('monks')).toBe(FAVOR_RULES.waivedGain);
    expect(moved('thegns') - movedThere('thegns')).toBe(FAVOR_RULES.waivedGain);
    expect(moved('ceorls')).toBe(movedThere('ceorls'));
    // Staged off the drawer is not waived: the greyed want is still shown as unmet.
    expect(wantsNow(w, 'monks')[0]).toMatchObject({ met: false, offered: false });
  });

  it('counts a want whose building is not on offer as unmet, and says so', () => {
    const s = setup();
    const { w } = s;
    s.put('alehouse', 0, 0);
    s.put('tower', 1, 0);
    s.put('smithy', 2, 0);
    s.put('minster', 3, 0);
    expect(wantsNow(w, 'ceorls')[1]).toEqual({ label: 'Ale', met: true, offered: true });
    w.offered = w.offered.filter((k) => k !== 'alehouse' && k !== 'minster' && k !== 'tower');
    expect(wantsNow(w, 'ceorls')[1]).toEqual({ label: 'Ale', met: false, offered: false });
    expect(wantsNow(w, 'monks')[0]).toEqual({ label: 'Minster', met: false, offered: false });
    // Either of the two is enough for Arms to be on offer.
    expect(wantsNow(w, 'thegns')[1]).toEqual({ label: 'Arms', met: true, offered: true });
    w.offered = w.offered.filter((k) => k !== 'smithy');
    expect(wantsNow(w, 'thegns')[1]).toEqual({ label: 'Arms', met: false, offered: false });
    // Meadowham has no mason and no smith: those wants wait for a later shire.
    const meadow = createGame({ seed: 'm', modules: [calendarModule, favorModule] }).world;
    skipErrands(meadow);
    expect(wantsNow(meadow, 'ceorls').map((x) => x.offered)).toEqual([true, true, true]);
    expect(wantsNow(meadow, 'thegns').map((x) => x.offered)).toEqual([true, false, true]);
    expect(wantsNow(meadow, 'monks').map((x) => x.offered)).toEqual([false, true, true]);
    s.season();
    expect(w.town.favor).toEqual({
      ceorls: 50 - DRIFT,
      thegns: 50 + GAIN - DRIFT,
      monks: 50 + GAIN - DRIFT,
    });
  });

  it('keeps favor within 0..100', () => {
    const s = setup();
    const { w } = s;
    w.town.favor.ceorls = 1;
    w.town.favor.thegns = 100;
    s.season();
    expect(w.town.favor.ceorls).toBe(0);
    expect(w.town.favor.thegns).toBe(99);
    w.town.hungry = false;
    w.town.mood = 80;
    w.town.favor.ceorls = 99;
    s.put('alehouse', 0, 0);
    s.season();
    expect(w.town.favor.ceorls).toBe(100);
  });
});

describe('tiers', () => {
  it('emits favorTier once per crossing, with a gold line up and a madder line down', () => {
    const s = setup();
    const { w, tiers, lines } = s;
    s.run(1);
    expect(tiers).toEqual([]);
    w.town.favor.monks = FAVOR.boon;
    s.run(1);
    expect(tiers).toEqual([{ faction: 'monks', tier: 'boon', was: 'none' }]);
    expect(lines).toEqual([{ text: TIER_LINES.monks.up.boon, tone: 'good' }]);
    w.town.favor.monks = FAVOR_RULES.devoted;
    w.town.favor.ceorls = FAVOR.bane;
    s.run(1);
    expect(tiers.slice(1)).toEqual([
      { faction: 'ceorls', tier: 'bane', was: 'none' },
      { faction: 'monks', tier: 'devoted', was: 'boon' },
    ]);
    expect(lines.slice(1)).toEqual([
      { text: TIER_LINES.ceorls.down.bane, tone: 'bad' },
      { text: TIER_LINES.monks.up.devoted, tone: 'good' },
    ]);
    w.town.favor.monks = FAVOR.boon;
    w.town.favor.ceorls = FAVOR.bane + 1;
    s.run(1);
    expect(lines.slice(3)).toEqual([
      { text: TIER_LINES.ceorls.up.none, tone: 'good' },
      { text: TIER_LINES.monks.down.boon, tone: 'bad' },
    ]);
    // A fall through two tiers is one crossing, into where it landed.
    w.town.favor.monks = FAVOR.bane;
    s.run(1);
    expect(tiers.slice(5)).toEqual([{ faction: 'monks', tier: 'bane', was: 'boon' }]);
    expect(lines.slice(5)).toEqual([{ text: TIER_LINES.monks.down.bane, tone: 'bad' }]);
    expect(tiers).toHaveLength(6);
  });

  it('announces a crossing made by the season turn and by a doom', () => {
    const s = setup();
    const { w, tiers } = s;
    w.town.favor.ceorls = FAVOR.bane + DRIFT;
    s.season();
    expect(tiers).toEqual([{ faction: 'ceorls', tier: 'bane', was: 'none' }]);
    w.town.favor.ceorls = 50;
    w.town.favor.monks = FAVOR.boon - 1;
    s.run(DT);
    tiers.length = 0;
    // The Double Tithe pleases the monks and angers the ceorls.
    issue(w, { type: 'doom', id: 'tithe' });
    s.run(DT);
    expect(tiers).toEqual([{ faction: 'monks', tier: 'boon', was: 'none' }]);
  });

  it('the Moot-Horn start is no crossing', () => {
    const game = createGame({
      seed: 'horn',
      heirlooms: ['moothorn'],
      modules: [calendarModule, favorModule],
    });
    const seen: FavorTier[] = [];
    game.world.events.on('favorTier', (e) => seen.push(e.tier));
    game.step(DT);
    expect(game.world.town.favor.ceorls).toBe(60);
    expect(seen).toEqual([]);
  });

  it('ceorls: farms and fishers by the tier, and a head leaves at every turn of the bane', () => {
    const s = setup();
    const { w, left } = s;
    const farm = placeBuilding(w, 'farm', 0, 4);
    farm.staff = 2;
    const fisher = placeBuilding(w, 'fisher', 5, 0);
    fisher.staff = 1;
    const base = dailyOutput(w, farm).food;
    const fish = dailyOutput(w, fisher).food;
    expect(fish).toBeCloseTo(ECON.fisherFood);
    const at = (v: number) => {
      w.town.favor.ceorls = v;
      expect(dailyOutput(w, fisher).food / fish).toBeCloseTo(ceorlsYield(w));
      return dailyOutput(w, farm).food / base;
    };
    expect(at(FAVOR.bane)).toBeCloseTo(0.75);
    expect(at(FAVOR.bane + 1)).toBeCloseTo(1);
    expect(at(FAVOR.boon)).toBeCloseTo(1.2);
    expect(at(FAVOR_RULES.devoted)).toBeCloseTo(1.4);

    w.town.favor.ceorls = 50;
    s.season();
    expect(left).toEqual([]);
    w.town.favor.ceorls = FAVOR.bane;
    w.town.folk = FOLK.floor + 2;
    s.season();
    s.season();
    expect(left).toEqual([
      { count: 1, cause: 'mood' },
      { count: 1, cause: 'mood' },
    ]);
    expect(w.town.folk).toBe(FOLK.floor);
    s.season();
    expect(left).toHaveLength(2);
    expect(w.town.folk).toBe(FOLK.floor);
  });

  it('ceorls at their bane leave nobody under a god', () => {
    const s = setup([], { god: true });
    s.w.town.favor.ceorls = 10;
    s.season();
    expect(s.left).toEqual([]);
    expect(s.w.town.folk).toBe(10);
  });

  it('thegns: damage by the tier for heroes, fyrd and towers', () => {
    const s = setup([heroesModule, towersModule]);
    const { w } = s;
    s.put('lodge', 2, 7);
    s.run(HERO_RULES.arriveSeconds + 0.1);
    const hero = (w.heroes.items as Hero[]).find((h) => h.active)!;
    const base = heroDamage(w, hero);
    const at = (v: number) => {
      w.town.favor.thegns = v;
      expect(heroDamage(w, hero) / base).toBeCloseTo(thegnsDamage(w));
      return thegnsDamage(w);
    };
    expect(at(FAVOR.bane)).toBe(1);
    expect(at(50)).toBe(1);
    expect(at(FAVOR.boon)).toBe(1.2);
    expect(at(FAVOR_RULES.devoted)).toBe(1.4);
    hero.kind = 'fyrd';
    const fyrd = heroDamage(w, hero);
    w.town.favor.thegns = 50;
    expect(fyrd).toBeCloseTo(FAVOR.thegnsDevoted * heroDamage(w, hero));
  });

  it('thegns: a tower hits harder at the boon', () => {
    const game = createGame({ seed: 'tower', modules: [towersModule] });
    const w = game.world;
    placeBuilding(w, 'tower', 2, 8).staff = 1;
    w.town.favor.thegns = FAVOR_RULES.devoted;
    const f = w.foes.spawn() as Foe;
    Object.assign(f, { id: w.nextId(), kind: 'wolf', hp: 9999, maxHp: 9999 });
    f.x = f.prevX = tileCx(3);
    f.y = f.prevY = tileCy(8);
    game.step(DT);
    expect(f.hp).toBeCloseTo(9999 - TOWER.dmg * FAVOR.thegnsDevoted);
  });

  it('thegns: devoted heroes heal twice as fast', () => {
    const healed = (favor: number): number => {
      const s = setup([heroesModule]);
      s.put('lodge', 2, 7);
      s.run(HERO_RULES.arriveSeconds + 0.1);
      const hero = (s.w.heroes.items as Hero[]).find((h) => h.active)!;
      s.w.town.favor.thegns = favor;
      hero.hp = 30;
      s.run(10);
      return hero.hp - 30;
    };
    expect(thegnsHeal(setup().w)).toBe(1);
    const plain = healed(FAVOR.boon);
    expect(plain).toBeCloseTo(10 * HERO_RULES.healIdle, 0);
    expect(healed(FAVOR_RULES.devoted)).toBeCloseTo(plain * FAVOR.thegnsDevotedHeal, 0);
  });

  it('thegns at their bane: bounties cost double and no fyrd will come', () => {
    const s = setup();
    const { w } = s;
    w.town.food = 500;
    w.town.silver = 500;
    expect(heroPrice(w, 2)).toBe(HERO_RULES.price * 2);
    expect(canDoom(w, 'fyrd')).toBeNull();
    w.town.favor.thegns = FAVOR.bane;
    expect(heroPrice(w, 2)).toBe(HERO_RULES.price * 2 * FAVOR.thegnsBanePrice);
    expect(canDoom(w, 'fyrd')).toBe('favor');
    expect(canDoom(w, 'feast')).toBeNull();
    const rejected: string[] = [];
    w.events.on('commandRejected', (e) => rejected.push(e.reason));
    issue(w, { type: 'doom', id: 'fyrd' });
    s.run(DT);
    expect(rejected).toEqual(['favor']);
    expect(w.moot.fyrdT).toBe(0);
    w.town.favor.thegns = FAVOR.bane + 1;
    expect(canDoom(w, 'fyrd')).toBeNull();
  });

  it('monks: the tithe by the tier, and no warding at the bane', () => {
    const s = setup();
    const { w } = s;
    for (let i = 0; i < 8; i++) placeBuilding(w, 'cot', i, 0);
    s.put('minster', 0, 1);
    const at = (v: number) => {
      w.town.favor.monks = v;
      return titheNow(w);
    };
    expect(at(50)).toBe(8);
    expect(at(FAVOR.bane)).toBe(6);
    expect(at(FAVOR.boon)).toBe(10);
    expect(at(FAVOR_RULES.devoted)).toBe(12);
    expect(monksTithe(w)).toBe(1.5);
    expect(warded(w, 1, 1)).toBe(true);
    w.town.favor.monks = FAVOR.bane;
    expect(warded(w, 1, 1)).toBe(false);
    expect(favorTier(w, 'monks')).toBe('bane');
  });
});

describe('renown', () => {
  it('is three a point above the start, per faction', () => {
    const { w } = setup();
    w.town.folk = 0;
    w.town.silver = 0;
    expect(renownOf(w)).toBe(0);
    w.town.favor.ceorls = 60;
    w.town.favor.thegns = 100;
    w.town.favor.monks = 10;
    expect(renownOf(w)).toBe((10 + 50) * RENOWN.perFavor);
    w.town.favor.monks = 100;
    w.town.favor.ceorls = 100;
    // All three devoted to the hilt: as much as three charter goals.
    expect(renownOf(w)).toBe(450);
  });
});
