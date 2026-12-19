import { describe, expect, it } from 'vitest';
import { WYRD, WYRD_NAMES } from '../content/wyrd';
import { FOES } from '../content/foes';
import type { ShireDef } from '../content/shires';
import { createRng } from '../engine/rng';
import { createHeadlessGame } from '../game/game';
import { reeveBot, SKILLS } from '../game/bots';
import { startRun } from '../game/rules';
import { FONT_UI, glyphFor } from '../gfx/font';
import { LAIR_KINDS, MAP_COLS, MAP_ROWS, type FoeKind, type LairKind } from '../sim/types';
import { createWorld, reignSeconds } from '../sim/world';
import {
  generateWyrdmark,
  landFault,
  parseSeed,
  planWyrdmark,
  randomSeed,
  seedText,
  wyrdRunSeed,
} from './index';
import { fallbackLand, type Edge, type LandPlan } from './land';

const SEEDS = 2000;
/** Consecutive seeds from an arbitrary start, generated once for the whole file. */
const FIRST = 4200;
const DEFS: ShireDef[] = [];
for (let i = 0; i < SEEDS; i++) DEFS.push(generateWyrdmark(FIRST + i, 1));

interface Plot {
  tx: number;
  ty: number;
}

function plots(map: readonly string[], chars: string): Plot[] {
  const out: Plot[] = [];
  map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++)
      if (chars.includes(row[tx] as string)) out.push({ tx, ty });
  });
  return out;
}

const at = (map: readonly string[], tx: number, ty: number): string => map[ty]?.[tx] ?? ' ';
const cheb = (a: Plot, b: Plot): number => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const ORTHO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const touches = (map: readonly string[], p: Plot, chars: string): boolean =>
  ORTHO.some(([dx, dy]) => chars.includes(at(map, p.tx + dx, p.ty + dy)));

const LAIR_CHAR: Record<LairKind, string> = { den: 'D', barrow: 'B', cave: 'C' };
const THREAT_FROM: Record<string, string> = { wolf: 'D', wight: 'B', ettin: 'C', raider: 'L' };
const TERROR_FROM: Partial<Record<FoeKind, string>> = {
  greyback: 'D',
  barrowking: 'B',
  skarde: 'L',
  grumgrim: 'C',
};
const TERRORS: FoeKind[] = ['greyback', 'barrowking', 'skarde', 'grumgrim', 'hrimfang'];

/** As `content.test.ts`: every string a player can be shown must be drawable in the UI font. */
function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

/** The design's land checks, written apart from the generator's own. Returns what is wrong. */
function landProblems(map: readonly string[]): string[] {
  const bad: string[] = [];
  if (map.length !== MAP_ROWS) bad.push('rows');
  for (const row of map)
    if (row.length !== MAP_COLS || !/^[.f~^LHDBC]+$/.test(row)) bad.push('row');
  const hall = plots(map, 'H');
  if (hall.length !== 4) return [...bad, 'hall'];
  const x0 = Math.min(...hall.map((p) => p.tx));
  const y0 = Math.min(...hall.map((p) => p.ty));
  if (hall.some((p) => p.tx - x0 > 1 || p.ty - y0 > 1)) bad.push('hall shape');
  // Near the middle: two plots clear of every edge, as the scripted shires are held to, and more.
  if (x0 < 3 || x0 > 5 || y0 < 4 || y0 > 6) bad.push('hall place');
  const meadow = plots(map, '.');
  if (meadow.length < 40) bad.push('meadow');
  if (meadow.filter((p) => hall.some((h) => cheb(p, h) <= 3)).length < 10) bad.push('near hall');
  if (plots(map, 'fD').filter((p) => touches(map, p, '.')).length < 3) bad.push('forest');
  if (plots(map, '~L').filter((p) => touches(map, p, '.')).length < 2) bad.push('water');
  const lairs = plots(map, 'DBC');
  if (lairs.length < 1 || lairs.length > 3) bad.push('lair count');
  for (const ch of 'DBC') if (plots(map, ch).length > 1) bad.push('lair twice');
  for (const p of [...lairs, ...plots(map, 'L')])
    if (hall.some((h) => cheb(p, h) < 4)) bad.push('near the hall');
  const landings = plots(map, 'L');
  if (landings.length > 2) bad.push('landings');
  for (const p of landings) if (!touches(map, p, '.f^HDBC')) bad.push('landing at sea');
  if (landings.length > 0) {
    // A sea: one whole edge is water.
    const edges = [
      map[0] as string,
      map[MAP_ROWS - 1] as string,
      map.map((r) => r[0]).join(''),
      map.map((r) => r[MAP_COLS - 1]).join(''),
    ];
    if (!edges.some((e) => /^[~L]+$/.test(e))) bad.push('sea');
  }
  return bad;
}

describe('seeds', () => {
  it('are shown with six digits', () => {
    expect(seedText(4217)).toBe('004217');
    expect(seedText(0)).toBe('000000');
    expect(seedText(999999)).toBe('999999');
    expect(seedText(1e9)).toBe('999999');
    expect(seedText(-3)).toBe('000000');
    expect(seedText(NaN)).toBe('000000');
    expect(wyrdRunSeed(4217, 3)).toBe('wyrd-004217-3');
  });

  it('parse from typed digits', () => {
    expect(parseSeed('004217')).toBe(4217);
    expect(parseSeed('7')).toBe(7);
    expect(parseSeed(' 999999 ')).toBe(999999);
    expect(parseSeed('')).toBeNull();
    expect(parseSeed('1234567')).toBeNull();
    expect(parseSeed('12a')).toBeNull();
    expect(parseSeed('-1')).toBeNull();
    expect(parseSeed('1.5')).toBeNull();
    for (const s of [0, 5, 4217, 999999]) expect(parseSeed(seedText(s))).toBe(s);
  });

  it('come from a number in 0..1', () => {
    expect(randomSeed(0)).toBe(0);
    expect(randomSeed(0.5)).toBe(500000);
    expect(randomSeed(0.9999999)).toBe(999999);
    expect(randomSeed(1)).toBe(999999);
    expect(randomSeed(-1)).toBe(0);
    expect(randomSeed(NaN)).toBe(0);
  });
});

describe('generateWyrdmark', () => {
  it('is deterministic', () => {
    for (const seed of [0, 1, 4217, 123456, 999999]) {
      for (const depth of [1, 2, 7]) {
        expect(generateWyrdmark(seed, depth)).toEqual(generateWyrdmark(seed, depth));
      }
    }
    for (let i = 0; i < 50; i++) expect(generateWyrdmark(FIRST + i, 1)).toEqual(DEFS[i]);
    // Known lands: a change here changes every seed players have traded.
    expect(generateWyrdmark(4217, 1).name).toBe('Frithden');
    expect(generateWyrdmark(4217, 1).map[0]).toBe('~~~~L~~~L~');
  });

  it('gives different seeds different lands', () => {
    expect(new Set(DEFS.map((d) => d.map.join(''))).size).toBe(SEEDS);
    expect(new Set(DEFS.map((d) => d.name)).size).toBeGreaterThan(300);
  });

  it(`makes a land fit to rule for ${SEEDS} seeds running`, () => {
    for (let i = 0; i < SEEDS; i++) {
      const def = DEFS[i] as ShireDef;
      expect(landProblems(def.map), `seed ${FIRST + i}\n${def.map.join('\n')}`).toEqual([]);
    }
  });

  it('seldom needs its fallback, and the fallback is itself fit', () => {
    let fallbacks = 0;
    for (let i = 0; i < SEEDS; i++) if (planWyrdmark(FIRST + i).attempts === 0) fallbacks++;
    expect(fallbacks).toBeLessThanOrEqual(SEEDS / 200);

    const seas: (Edge | null)[] = [null, 'n', 'e', 's', 'w'];
    const lairSets: LairKind[][] = [
      ['den'],
      ['barrow'],
      ['cave'],
      ['den', 'cave'],
      [...LAIR_KINDS],
    ];
    for (const sea of seas) {
      for (const lairs of lairSets) {
        for (const landings of [1, 2] as const) {
          for (const mirror of ['a', 'b', 'c', 'd']) {
            const plan: LandPlan = { sea, landings, lairs };
            const g = fallbackLand(createRng(mirror), plan);
            const map: string[] = [];
            for (let y = 0; y < MAP_ROWS; y++)
              map.push(g.slice(y * MAP_COLS, (y + 1) * MAP_COLS).join(''));
            const label = `${sea} ${lairs.join('+')} ${landings}\n${map.join('\n')}`;
            expect(landFault(g, plan), label).toBeNull();
            expect(landProblems(map), label).toEqual([]);
            expect(plots(map, 'L').length).toBe(sea ? landings : 0);
          }
        }
      }
    }
  });

  it('sends troubles from what is on the map, two kinds at least', () => {
    for (let i = 0; i < SEEDS; i++) {
      const def = DEFS[i] as ShireDef;
      const label = `seed ${FIRST + i}`;
      const kinds = def.threats.map((t) => t.kind);
      expect(kinds.length, label).toBeGreaterThanOrEqual(2);
      expect(new Set(kinds).size).toBe(kinds.length);
      // Every lair and the landings send their trouble, and nothing comes from nowhere.
      for (const [kind, ch] of Object.entries(THREAT_FROM)) {
        expect(kinds.includes(kind as (typeof kinds)[number]), `${label} ${kind}`).toBe(
          plots(def.map, ch).length > 0,
        );
      }
      for (const t of def.threats) {
        expect(t.fromYear).toBeGreaterThanOrEqual(1);
        expect(t.seasons.length).toBeGreaterThan(0);
        expect(t.every).toBeGreaterThanOrEqual(5);
        expect(t.max).toBeGreaterThanOrEqual(t.party);
      }
      expect(FOES[def.terror].terror).toBe(true);
      const from = TERROR_FROM[def.terror];
      if (from) expect(plots(def.map, from).length, `${label} ${def.terror}`).toBeGreaterThan(0);
    }
  });

  it('writes a charter, a name and a blurb that fit', () => {
    const firsts = new Set<string>(WYRD_NAMES.first);
    const endings = new Set<string>(WYRD_NAMES.endings);
    expect(firsts.size).toBeGreaterThanOrEqual(20);
    expect(endings.size).toBeGreaterThanOrEqual(15);
    for (const a of firsts) {
      for (const b of endings) {
        expect((a + b).length).toBeLessThanOrEqual(12);
        expect(drawable(a + b)).toBe(true);
      }
    }
    const kindsSeen = new Set<string>();
    for (let i = 0; i < SEEDS; i++) {
      for (const depth of i < 100 ? [1, 2, 5, 12, 40] : [1]) {
        const def = depth === 1 ? (DEFS[i] as ShireDef) : generateWyrdmark(FIRST + i, depth);
        expect(def.charter.length).toBe(3);
        for (const g of def.charter) {
          expect(g.text.length, g.text).toBeLessThanOrEqual(24);
          expect(drawable(g.text), g.text).toBe(true);
          expect(Object.keys(g.need).length).toBe(1);
          kindsSeen.add(`${Object.keys(g.need)[0]}${g.need.houses?.level ?? ''}`);
          const kind = g.need.building?.kind;
          if (kind) expect(def.buildings).toContain(kind);
          if (g.need.lairsCleared)
            expect(g.need.lairsCleared).toBeLessThanOrEqual(plots(def.map, 'DBC').length);
        }
        expect(new Set(def.charter.map((g) => g.text)).size).toBe(3);
        expect(def.name.length).toBeLessThanOrEqual(12);
        expect(def.name).toMatch(/^[A-Z][a-z]+$/);
        expect(def.blurb.length, def.blurb).toBeLessThanOrEqual(34);
        expect(drawable(def.blurb), def.blurb).toBe(true);
        expect(def.years).toBe(WYRD.years);
        expect(def.errands).toBeUndefined();
        expect(def.buildings.length).toBe(13);
      }
    }
    // The whole pool is drawn from: folk, crofts, longhouses, silver, lairs, rune stones.
    expect(kindsSeen.size).toBe(6);
  });

  it('changes only numbers with depth', () => {
    for (let i = 0; i < 200; i++) {
      const one = DEFS[i] as ShireDef;
      let prev = one;
      for (const depth of [2, 3, 6, 15]) {
        const deep = generateWyrdmark(FIRST + i, depth);
        expect(deep.map).toEqual(one.map);
        expect(deep.name).toBe(one.name);
        expect(deep.blurb).toBe(one.blurb);
        expect(deep.terror).toBe(one.terror);
        expect(deep.start).toEqual(one.start);
        expect(deep.buildings).toEqual(one.buildings);
        expect(deep.years).toBe(one.years);
        expect(deep.depth).toBe(depth);
        expect(deep.threats.map((t) => [t.kind, t.fromYear, t.seasons, t.perYear])).toEqual(
          one.threats.map((t) => [t.kind, t.fromYear, t.seasons, t.perYear]),
        );
        expect(deep.charter.map((g) => Object.keys(g.need))).toEqual(
          one.charter.map((g) => Object.keys(g.need)),
        );
        // Never easier than the depth before.
        deep.threats.forEach((t, k) => {
          const p = prev.threats[k] as (typeof prev.threats)[number];
          expect(t.every).toBeLessThanOrEqual(p.every);
          expect(t.party).toBeGreaterThanOrEqual(p.party);
          expect(t.max).toBeGreaterThanOrEqual(p.max);
          expect(t.max).toBeLessThanOrEqual((one.threats[k] as typeof p).max + WYRD.capBonus);
          expect(t.every).toBeGreaterThanOrEqual(
            Math.max(5, (one.threats[k] as typeof p).every * WYRD.everyFloor - 0.05),
          );
        });
        expect(deep.terrorMul?.hp).toBeGreaterThan(prev.terrorMul?.hp ?? 1);
        expect(deep.terrorMul?.dmg).toBeGreaterThan(prev.terrorMul?.dmg ?? 1);
        expect(deep.goldRenown).toBe(WYRD.goldBase + WYRD.goldPerDepth * (depth - 1));
        prev = deep;
      }
    }
  });

  it("scales by the design's numbers", () => {
    const one = generateWyrdmark(7, 1);
    expect(one.depth).toBe(1);
    expect(one.terrorMul).toEqual({ hp: 1, dmg: 1 });
    expect(one.goldRenown).toBe(WYRD.goldBase);
    const three = generateWyrdmark(7, 3);
    expect(three.terrorMul).toEqual({ hp: 1.3, dmg: 1.16 });
    three.threats.forEach((t, k) => {
      const base = one.threats[k] as typeof t;
      expect(t.party).toBe(Math.min(base.max + 1, base.party + 1));
      expect(t.max).toBe(base.max + 1);
      expect(t.every).toBeCloseTo(Math.max(5, base.every * 0.95 * 0.95), 1);
    });
    // Seed 7 asks for folk: 50 × 1.2 at depth 3.
    const folk1 = one.charter.find((g) => g.need.folk)?.need.folk as number;
    const folk3 = three.charter.find((g) => g.need.folk)?.need.folk as number;
    expect(folk3).toBe(Math.round(folk1 * 1.2));
    // A depth below 1, or a fraction, is depth 1 or the whole part.
    expect(generateWyrdmark(7, 0)).toEqual(one);
    expect(generateWyrdmark(7, 3.7)).toEqual(three);
  });

  it('is spread across terrors, lairs and coasts', () => {
    const terror: Record<string, number> = {};
    let sea = 0;
    let skardeAtSea = 0;
    const lair: Record<string, number> = {};
    const lairCount = [0, 0, 0, 0];
    for (const def of DEFS) {
      terror[def.terror] = (terror[def.terror] ?? 0) + 1;
      const coast = plots(def.map, 'L').length > 0;
      if (coast) sea++;
      if (def.terror === 'skarde') {
        expect(coast).toBe(true);
        skardeAtSea++;
      }
      let n = 0;
      for (const k of LAIR_KINDS) {
        if (plots(def.map, LAIR_CHAR[k]).length > 0) {
          lair[k] = (lair[k] ?? 0) + 1;
          n++;
        }
      }
      lairCount[n] = (lairCount[n] as number) + 1;
    }
    for (const t of TERRORS) {
      if (t === 'skarde') expect(skardeAtSea / sea, t).toBeGreaterThanOrEqual(0.1);
      else expect((terror[t] ?? 0) / SEEDS, t).toBeGreaterThanOrEqual(0.1);
    }
    for (const k of LAIR_KINDS) expect(lair[k] ?? 0, k).toBeGreaterThan(SEEDS / 5);
    for (const n of [1, 2, 3]) expect(lairCount[n], `${n} lairs`).toBeGreaterThan(0);
    expect(sea / SEEDS).toBeGreaterThanOrEqual(0.25);
    expect(sea / SEEDS).toBeLessThanOrEqual(0.6);
  });

  it('loads with createWorld', () => {
    for (let i = 0; i < 200; i++) {
      const seed = FIRST + i * 7;
      const def = generateWyrdmark(seed, 1 + (i % 4));
      const w = createWorld({ seed: wyrdRunSeed(seed, 1), shire: 'wyrdmark', shireDef: def });
      expect(w.shire).toBe(def);
      expect(w.town.folk).toBe(def.start.folk);
      expect(w.buildings.filter((b) => b.kind === 'hall').length).toBe(1);
      expect(w.lairs.length).toBe(plots(def.map, 'DBC').length);
      expect(w.map.landings.length).toBe(plots(def.map, 'L').length);
      expect(w.charterMet.length).toBe(3);
      expect(w.offered.length).toBe(def.buildings.length);
    }
  });
});

describe('a Wyrdmark reign', () => {
  // The typical bot, headless, to the end: the terror comes and the reign is judged.
  for (const seed of [11, 4217, 271828, 500000, 999999]) {
    it(`plays seed ${seedText(seed)} to its end`, () => {
      const def = generateWyrdmark(seed, 1);
      const game = createHeadlessGame({
        seed: wyrdRunSeed(seed, 1),
        shire: 'wyrdmark',
        shireDef: def,
      });
      const w = game.world;
      let over = false;
      let terrorAt = -1;
      w.events.on('runOver', () => {
        over = true;
      });
      w.events.on('terrorArrived', () => {
        terrorAt = w.run.time;
      });
      const bot = reeveBot(SKILLS.typical);
      startRun(w, 0);
      w.god = bot.god;
      bot.start(w);
      const dt = 1 / 60;
      const limit = Math.round((reignSeconds(w) + 120) / dt);
      let built = 0;
      for (let tick = 0; tick < limit && !over; tick++) {
        bot.decide(w);
        game.step(dt);
        built = Math.max(built, w.buildings.length);
        const t = w.town;
        expect(t.food >= 0 && t.wood >= 0 && t.silver >= 0 && t.folk >= 0).toBe(true);
      }
      expect(over).toBe(true);
      expect(reignSeconds(w)).toBe(WYRD.years * 60);
      // The bot found the land workable, and the hall stood until the terror at least.
      expect(built).toBeGreaterThan(12);
      expect(terrorAt).toBeGreaterThan(reignSeconds(w) - 60);
      expect(w.foes.droppedSpawns + w.heroes.droppedSpawns).toBe(0);
    });
  }
});
