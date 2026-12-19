import { describe, expect, it } from 'vitest';
import { FONT_UI, glyphFor } from '../gfx/font';
import { createWorld, reignYears, startOffered } from '../sim/world';
import {
  DOOM_IDS,
  FACTIONS,
  FOE_KINDS,
  LAIR_KINDS,
  MAP_COLS,
  MAP_ROWS,
  SHIRE_IDS,
  type Effect,
  type FoeKind,
  type LairKind,
} from '../sim/types';
import { BUILDABLE, BUILDINGS } from './buildings';
import { SEASON_SECONDS } from './economy';
import { ERRAND_LINES, ERRAND_RULES, ERRANDS, UNLOCK_LINES } from './errands';
import { FOES } from './foes';
import * as L from './lines';
import { PETITIONS, type PetitionOption } from './moot';
import { BYNAMES, HERO_NAMES } from './names';
import { SHIRES, type ThreatRule } from './shires';
import { NEW_SHIRES, terrorLines, terrorTitle, VARIANT_TERROR_LINES } from './shires2';

const cheb = (ax: number, ay: number, bx: number, by: number): number =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));

function plots(map: readonly string[], chars: string): { tx: number; ty: number }[] {
  const out: { tx: number; ty: number }[] = [];
  map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++)
      if (chars.includes(row[tx] as string)) out.push({ tx, ty });
  });
  return out;
}

const at = (map: readonly string[], tx: number, ty: number): string => map[ty]?.[tx] ?? '';
const ORTHO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const WATER = '~L';
const FOREST = 'fD';

const LAIR_CHAR: Record<LairKind, string> = { den: 'D', barrow: 'B', cave: 'C' };
const THREAT_LAIR: Record<ThreatRule['kind'], LairKind | null> = {
  wolf: 'den',
  wight: 'barrow',
  ettin: 'cave',
  raider: null,
};
const TERROR_LAIR: Partial<Record<FoeKind, string>> = {
  greyback: 'D',
  barrowking: 'B',
  skarde: 'L',
  grumgrim: 'C',
};

/** Every string a player can be shown must be drawable in the UI font. */
function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

describe('shires', () => {
  for (const id of SHIRE_IDS) {
    const def = SHIRES[id];
    const map = def.map;
    const hall = plots(map, 'H');

    describe(id, () => {
      it('is 10 × 12 plots of known characters', () => {
        expect(map.length).toBe(MAP_ROWS);
        for (const row of map) {
          expect(row.length).toBe(MAP_COLS);
          expect(row).toMatch(/^[.f~^LHDBC]+$/);
        }
      });

      it('has one 2×2 hall, two plots clear of every edge', () => {
        expect(hall.length).toBe(4);
        const x0 = Math.min(...hall.map((p) => p.tx));
        const y0 = Math.min(...hall.map((p) => p.ty));
        for (const p of hall) {
          expect(p.tx - x0).toBeLessThanOrEqual(1);
          expect(p.ty - y0).toBeLessThanOrEqual(1);
        }
        expect(x0).toBeGreaterThanOrEqual(2);
        expect(y0).toBeGreaterThanOrEqual(2);
        expect(x0 + 1).toBeLessThanOrEqual(MAP_COLS - 3);
        expect(y0 + 1).toBeLessThanOrEqual(MAP_ROWS - 3);
      });

      it('has at least 55 open meadow plots', () => {
        expect(plots(map, '.').length).toBeGreaterThanOrEqual(55);
      });

      it('keeps lairs and landings 4 plots from the hall', () => {
        for (const p of plots(map, 'DBCL')) {
          for (const h of hall) expect(cheb(p.tx, p.ty, h.tx, h.ty)).toBeGreaterThanOrEqual(4);
        }
      });

      it('has the lair or landing each trouble comes from', () => {
        expect(def.threats.length).toBeGreaterThan(0);
        for (const t of def.threats) {
          const lair = THREAT_LAIR[t.kind];
          // Holloway's ettin has no cave: it walks in over the edge of the map.
          if (id === 'holloway' && t.kind === 'ettin') continue;
          expect(plots(map, lair ? LAIR_CHAR[lair] : 'L').length).toBeGreaterThan(0);
        }
        const from = TERROR_LAIR[def.terror];
        if (from) expect(plots(map, from).length).toBeGreaterThan(0);
        expect(FOES[def.terror].terror).toBe(true);
      });

      it('has every landing on water that touches land', () => {
        for (const p of plots(map, 'L')) {
          const land = ORTHO.some(([dx, dy]) => {
            const ch = at(map, p.tx + dx, p.ty + dy);
            return ch !== '' && !WATER.includes(ch);
          });
          expect(land).toBe(true);
        }
      });

      it('has somewhere to farm by water, to fish and to cut wood', () => {
        const meadow = plots(map, '.');
        const beside = (p: { tx: number; ty: number }, chars: string, diag: boolean): number => {
          let n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              if ((!dx && !dy) || (!diag && dx && dy)) continue;
              if (chars.includes(at(map, p.tx + dx, p.ty + dy) || ' ')) n++;
            }
          return n;
        };
        expect(meadow.filter((p) => beside(p, WATER, false) > 0).length).toBeGreaterThanOrEqual(3);
        expect(meadow.filter((p) => beside(p, WATER, true) > 0).length).toBeGreaterThanOrEqual(5);
        // A woodcutter worth raising touches at least three forest plots.
        expect(meadow.filter((p) => beside(p, FOREST, true) >= 3).length).toBeGreaterThanOrEqual(2);
      });

      it('has a charter that fits its sheet', () => {
        expect(def.charter.length).toBeGreaterThanOrEqual(2);
        expect(def.charter.length).toBeLessThanOrEqual(3);
        for (const g of def.charter) {
          expect(g.text.length).toBeLessThanOrEqual(24);
          expect(drawable(g.text)).toBe(true);
          expect(Object.keys(g.need).length).toBe(1);
          const kind = g.need.building?.kind;
          if (kind) expect(def.buildings).toContain(kind);
        }
        expect(def.name.length).toBeLessThanOrEqual(12);
        expect(def.blurb.length).toBeLessThanOrEqual(34);
        expect(drawable(def.blurb)).toBe(true);
      });

      it('has sane threat rules', () => {
        for (const t of def.threats) {
          expect(t.fromYear).toBeGreaterThanOrEqual(1);
          expect(t.seasons.length).toBeGreaterThan(0);
          expect(t.every).toBeGreaterThanOrEqual(5);
          expect(t.max).toBeGreaterThanOrEqual(t.party);
        }
        expect(new Set(def.threats.map((t) => t.kind)).size).toBe(def.threats.length);
      });

      it('loads with createWorld', () => {
        const w = createWorld({ shire: id });
        expect(w.town.folk).toBe(def.start.folk);
        expect(w.buildings.filter((b) => b.kind === 'hall').length).toBe(1);
        expect(w.lairs.length).toBe(plots(map, 'DBC').length);
        expect(w.map.landings.length).toBe(plots(map, 'L').length);
        expect(w.charterMet.length).toBe(def.charter.length);
      });
    });
  }

  it('each shire offers everything the one before it did', () => {
    for (let i = 1; i < SHIRE_IDS.length; i++) {
      const prev = SHIRES[SHIRE_IDS[i - 1] as (typeof SHIRE_IDS)[number]].buildings;
      const here = SHIRES[SHIRE_IDS[i] as (typeof SHIRE_IDS)[number]].buildings;
      for (const k of prev) expect(here).toContain(k);
    }
    expect([...SHIRES.wyrmfell.buildings].sort()).toEqual([...BUILDABLE].sort());
    expect([...SHIRES.ettinmoor.buildings].sort()).toEqual([...BUILDABLE].sort());
  });

  it('obeys the land the design gives each shire', () => {
    const count = (id: (typeof SHIRE_IDS)[number], chars: string): number =>
      plots(SHIRES[id].map, chars).length;
    const pond = count('barrowdown', WATER);
    expect(pond).toBeGreaterThanOrEqual(2);
    expect(pond).toBeLessThanOrEqual(3);
    expect(count('ettinmoor', FOREST)).toBeLessThanOrEqual(6);
    expect(SHIRES.ettinmoor.start.wood).toBe(60);
    expect(count('saltmere', 'L')).toBe(2);
    expect(SHIRES.saltmere.map[MAP_ROWS - 1]).toMatch(/^[~L]+$/);
    expect(count('wyrmfell', 'D')).toBe(1);
    expect(count('wyrmfell', 'B')).toBe(1);
    expect(count('wyrmfell', 'L')).toBe(1);
  });

  it('sets a sane gold mark in every shire', () => {
    // Tuned shire by shire from the balance table, so not rising from one to the next.
    for (const id of SHIRE_IDS) {
      const gold = SHIRES[id].goldRenown;
      expect(Number.isInteger(gold), id).toBe(true);
      expect(gold, id).toBeGreaterThanOrEqual(500);
    }
  });
});

describe('the five new shires (shires2.ts)', () => {
  const NEW = ['fenwick', 'holloway', 'twyford', 'grimsdyke', 'kingsburh'] as const;
  const count = (id: (typeof NEW)[number], chars: string): number =>
    plots(SHIRES[id].map, chars).length;

  it('are shires 6 to 10, with the reigns the design gives them', () => {
    expect(SHIRE_IDS.slice(5)).toEqual([...NEW]);
    expect(NEW.map((id) => SHIRES[id].years)).toEqual([6, 7, 7, 7, 8]);
    expect(NEW.map((id) => SHIRES[id].name)).toEqual([
      'Fenwick',
      'Holloway',
      'Twyford',
      'Grimsdyke',
      'Kingsburh',
    ]);
    for (const id of NEW) {
      expect(SHIRES[id]).toBe(NEW_SHIRES[id]);
      expect([...SHIRES[id].buildings].sort(), id).toEqual([...BUILDABLE].sort());
      expect(SHIRES[id].charter, id).toHaveLength(3);
      expect(new Set(SHIRES[id].map.join('')).size, id).toBeGreaterThanOrEqual(5);
    }
    // No two shires share a map.
    expect(new Set(SHIRE_IDS.map((id) => SHIRES[id].map.join('|'))).size).toBe(SHIRE_IDS.length);
  });

  it('have the lairs and landings the design gives each', () => {
    const lairs = (id: (typeof NEW)[number]): number[] =>
      ['D', 'B', 'C', 'L'].map((c) => count(id, c));
    expect(lairs('fenwick')).toEqual([0, 1, 0, 2]);
    expect(lairs('holloway')).toEqual([2, 0, 0, 0]);
    expect(lairs('twyford')).toEqual([1, 0, 0, 2]);
    expect(lairs('grimsdyke')).toEqual([0, 1, 2, 0]);
    expect(lairs('kingsburh')).toEqual([1, 1, 1, 1]);
    // Twyford's landings are at the two ends of its river; Grimsdyke's caves at the ends of its dyke.
    expect(plots(SHIRES.twyford.map, 'L').map((p) => p.tx)).toEqual([0, MAP_COLS - 1]);
    expect(plots(SHIRES.grimsdyke.map, 'C').map((p) => p.tx)).toEqual([0, MAP_COLS - 1]);
    // The dyke crosses the map but for one gate.
    const dyke = SHIRES.grimsdyke.map[plots(SHIRES.grimsdyke.map, 'C')[0]!.ty] as string;
    expect(dyke.replace(/[C^]/g, '')).toBe('.');
    // Deep wood, and fen.
    expect(count('holloway', FOREST)).toBeGreaterThanOrEqual(40);
    expect(count('fenwick', WATER)).toBeGreaterThanOrEqual(30);
    expect(count('fenwick', FOREST)).toBeLessThanOrEqual(12);
  });

  it('every lair stands on its own kind of land', () => {
    // A den in the forest, a cave in the rock, a barrow on open ground.
    const around = (map: readonly string[], p: { tx: number; ty: number }, chars: string): number =>
      [-1, 0, 1]
        .flatMap((dy) => [-1, 0, 1].map((dx) => at(map, p.tx + dx, p.ty + dy)))
        .filter((ch) => ch !== '' && chars.includes(ch)).length;
    for (const id of NEW) {
      const map = SHIRES[id].map;
      for (const p of plots(map, 'D')) expect(around(map, p, 'f'), id).toBeGreaterThanOrEqual(2);
      for (const p of plots(map, 'C')) expect(around(map, p, '^'), id).toBeGreaterThanOrEqual(1);
      for (const p of plots(map, 'B')) expect(around(map, p, '.'), id).toBeGreaterThanOrEqual(2);
    }
  });

  it('boats can reach every landing: its water runs to the edge of the map', () => {
    for (const id of NEW) {
      const map = SHIRES[id].map;
      for (const start of plots(map, 'L')) {
        const seen = new Set<string>([`${start.tx},${start.ty}`]);
        const todo = [start];
        let edge = false;
        while (todo.length > 0 && !edge) {
          const p = todo.pop() as { tx: number; ty: number };
          edge = p.tx === 0 || p.ty === 0 || p.tx === MAP_COLS - 1 || p.ty === MAP_ROWS - 1;
          for (const [dx, dy] of ORTHO) {
            const q = { tx: p.tx + dx, ty: p.ty + dy };
            const ch = at(map, q.tx, q.ty);
            if (ch === '' || !WATER.includes(ch) || seen.has(`${q.tx},${q.ty}`)) continue;
            seen.add(`${q.tx},${q.ty}`);
            todo.push(q);
          }
        }
        expect(edge, `${id} landing ${start.tx},${start.ty}`).toBe(true);
      }
    }
  });

  it('have room for a town of fifty by the hall, with wood and water touching meadow', () => {
    for (const id of NEW) {
      const map = SHIRES[id].map;
      const hall = plots(map, 'H');
      const meadow = plots(map, '.');
      const near = meadow.filter((p) => hall.some((h) => cheb(p.tx, p.ty, h.tx, h.ty) <= 3));
      expect(near.length, id).toBeGreaterThanOrEqual(30);
      const touches = (chars: string): number =>
        meadow.filter((p) =>
          ORTHO.some(([dx, dy]) => chars.includes(at(map, p.tx + dx, p.ty + dy) || ' ')),
        ).length;
      expect(touches(FOREST), id).toBeGreaterThanOrEqual(1);
      expect(touches(WATER), id).toBeGreaterThanOrEqual(1);
    }
  });

  it('have threats built to the design, with something sent in every season they list', () => {
    const kinds = (id: (typeof NEW)[number]): string[] =>
      SHIRES[id].threats.map((t) => t.kind).sort();
    expect(kinds('fenwick')).toEqual(['raider', 'wight']);
    expect(kinds('holloway')).toEqual(['ettin', 'wolf']);
    expect(kinds('twyford')).toEqual(['raider', 'wolf']);
    expect(kinds('grimsdyke')).toEqual(['ettin', 'wight']);
    expect(kinds('kingsburh')).toEqual(['ettin', 'raider', 'wight', 'wolf']);
    // Everything from the first year but the ettins: one year to raise a first defence (T30).
    for (const t of SHIRES.kingsburh.threats) expect(t.fromYear).toBe(t.kind === 'ettin' ? 2 : 1);
    const of = (id: (typeof NEW)[number], kind: ThreatRule['kind']): ThreatRule =>
      SHIRES[id].threats.find((t) => t.kind === kind) as ThreatRule;
    expect(of('fenwick', 'wight').fromYear).toBe(1);
    expect(of('holloway', 'wolf').seasons).toEqual([2, 3]);
    expect(of('holloway', 'ettin').fromYear).toBe(3);
    // The first party of a season comes `every / 2` in: later than the season is long, never.
    for (const id of NEW)
      for (const t of SHIRES[id].threats) {
        expect(t.every / 2, `${id} ${t.kind}`).toBeLessThan(SEASON_SECONDS);
        expect(t.fromYear, `${id} ${t.kind}`).toBeLessThan(SHIRES[id].years as number);
      }
    // Two caves, two ettins an autumn.
    expect(of('grimsdyke', 'ettin').every * 1.5).toBeLessThan(SEASON_SECONDS);
  });

  it('have a stronger form of an earlier terror, named where the design names it', () => {
    expect(NEW.map((id) => SHIRES[id].terror)).toEqual([
      'barrowking',
      'greyback',
      'skarde',
      'grumgrim',
      'hrimfang',
    ]);
    expect(NEW.map((id) => SHIRES[id].terrorMul)).toEqual([
      { hp: 1.7, dmg: 1.25 },
      { hp: 1.7, dmg: 2 },
      { hp: 2.5, dmg: 1.6, boats: 1 },
      { hp: 1.3, dmg: 1.05 },
      { hp: 2 },
    ]);
    expect(SHIRES.fenwick.terrorName).toBe('The Fen-King');
    expect(SHIRES.holloway.terrorName).toBe("Greyback's Dam");
    expect(terrorTitle(SHIRES.fenwick)).toBe('THE FEN-KING');
    expect(terrorTitle(SHIRES.holloway)).toBe("GREYBACK'S DAM");
    expect(terrorLines(SHIRES.fenwick)?.arrived).toContain('Fen-King');
    expect(terrorLines(SHIRES.holloway)?.arrived).toContain("Greyback's Dam");
    // The first five keep the usual lines; Twyford's Skarde keeps his name.
    expect(terrorLines(SHIRES.meadowham)).toBe(L.TERROR_LINES.greyback);
    expect(terrorLines(SHIRES.saltmere)).toBe(L.TERROR_LINES.skarde);
    expect(terrorTitle(SHIRES.twyford)).toBe(L.TERROR_LINES.skarde.title);
    expect(terrorLines(SHIRES.twyford)?.subtitle).not.toBe(L.TERROR_LINES.skarde.subtitle);
    // A generated shire with only a name gets lines made from it, the same object each time.
    const made = { ...SHIRES.wyrmfell, terrorName: 'Old Rime' };
    expect(terrorLines(made)).toMatchObject({ title: 'OLD RIME', arrived: 'Old Rime is come!' });
    expect(terrorLines(made)).toBe(terrorLines(made));
    expect(L.fill(terrorLines(made)!.slain, { name: 'Wulf' })).toBe('Wulf has slain Old Rime.');
  });

  it('terror lines fit the banner and the strip', () => {
    const widest = [...HERO_NAMES.huscarl, ...HERO_NAMES.hunter, L.WATCH_NAME].reduce((a, b) =>
      b.length > a.length ? b : a,
    );
    for (const id of NEW) {
      const lines = VARIANT_TERROR_LINES[id];
      expect(terrorLines(SHIRES[id])).toBe(lines);
      expect(lines.title.length, id).toBeLessThanOrEqual(L.TERROR_TITLE_MAX);
      expect(lines.subtitle.length, id).toBeLessThanOrEqual(L.TERROR_SUBTITLE_MAX);
      const slain = L.fill(lines.slain, { name: widest });
      expect(slain, id).not.toMatch(/[{}]/);
      for (const s of [lines.title, lines.subtitle, lines.arrived, slain]) {
        expect(s.length, `${id}: "${s}"`).toBeLessThanOrEqual(L.LINE_MAX);
        expect(drawable(s), `${id}: "${s}"`).toBe(true);
      }
    }
  });

  it('have errand chains of four to seven steps that fit, and can be done in order', () => {
    for (const id of NEW) {
      const def = SHIRES[id];
      const errands = def.errands ?? [];
      expect(errands.length, id).toBeGreaterThanOrEqual(4);
      expect(errands.length, id).toBeLessThanOrEqual(7);
      expect(new Set(errands.map((e) => e.text)).size, id).toBe(errands.length);
      const offered = new Set(def.buildings);
      for (const e of errands) for (const k of e.unlocks ?? []) offered.delete(k);
      // Nothing a new town can't do without is held back.
      for (const k of ['cot', 'farm', 'fisher', 'woodcutter', 'well'] as const)
        expect(offered.has(k), `${id} ${k}`).toBe(true);
      const lairs = plots(def.map, 'DBC').length;
      let renown = 0;
      for (const e of errands) {
        const where = `${id}: "${e.text}"`;
        expect(e.text.length, where).toBeLessThanOrEqual(34);
        expect(drawable(e.text), where).toBe(true);
        if (e.say !== undefined) {
          expect(e.say.length, where).toBeLessThanOrEqual(60);
          expect(drawable(e.say), where).toBe(true);
        }
        expect(Object.keys(e.need).length, where).toBe(1);
        expect(e.renown, where).toBeGreaterThanOrEqual(10);
        expect(e.renown, where).toBeLessThanOrEqual(30);
        renown += e.renown ?? 0;
        // What it unlocks is on offer here, was held back, and is not unlocked twice.
        for (const k of e.unlocks ?? []) {
          expect(def.buildings, where).toContain(k);
          expect(offered.has(k), where).toBe(false);
          offered.add(k);
        }
        // What it asks for can be raised by then.
        if (e.need.building) expect(offered.has(e.need.building.kind), where).toBe(true);
        if (e.need.lairsCleared !== undefined)
          expect(e.need.lairsCleared, where).toBeLessThanOrEqual(lairs);
        if (e.need.heroLevel !== undefined) expect(e.need.heroLevel, where).toBeLessThanOrEqual(3);
        for (const [tx, ty] of e.plots ?? []) {
          expect(at(def.map, tx, ty), `${where} plot ${tx},${ty}`).toMatch(/^[.DBC]$/);
        }
        // A plot it points at for a building is one that building can stand on.
        if (e.need.building)
          for (const [tx, ty] of e.plots ?? []) expect(at(def.map, tx, ty), where).toBe('.');
        if (e.reward) expect(Object.keys(e.reward).length, where).toBe(1);
        expect(e.hold, where).toBeUndefined();
      }
      // Everything is on offer once the chain has run.
      expect([...offered].sort(), id).toEqual([...def.buildings].sort());
      expect(renown, id).toBeLessThanOrEqual(200);
    }
  });

  it('point their errands at the land they mean', () => {
    const beside = (id: (typeof NEW)[number], tx: number, ty: number, chars: string): boolean =>
      [-1, 0, 1].some((dy) =>
        [-1, 0, 1].some((dx) => chars.includes(at(SHIRES[id].map, tx + dx, ty + dy) || ' ')),
      );
    const errand = (id: (typeof NEW)[number], text: string) =>
      (SHIRES[id].errands ?? []).find((e) => e.text === text)!;
    for (const [tx, ty] of errand('fenwick', 'Raise a woodcutter by the reeds').plots!)
      expect(beside('fenwick', tx, ty, FOREST)).toBe(true);
    for (const [tx, ty] of errand('twyford', 'Raise a woodcutter over the ford').plots!)
      expect(beside('twyford', tx, ty, FOREST)).toBe(true);
    for (const [tx, ty] of errand('holloway', 'Raise 2 farms along the brook').plots!)
      expect(beside('holloway', tx, ty, WATER)).toBe(true);
    for (const [tx, ty] of errand('grimsdyke', 'Raise 2 farms by the river').plots!)
      expect(beside('grimsdyke', tx, ty, WATER)).toBe(true);
    expect(errand('holloway', 'Post silver on a den').plots).toEqual(
      plots(SHIRES.holloway.map, 'D').map((p) => [p.tx, p.ty]),
    );
    expect(errand('grimsdyke', 'Post silver on a cave').plots).toEqual(
      plots(SHIRES.grimsdyke.map, 'C').map((p) => [p.tx, p.ty]),
    );
    expect(errand('fenwick', 'Clear the barrow on its isle').plots).toEqual(
      plots(SHIRES.fenwick.map, 'B').map((p) => [p.tx, p.ty]),
    );
  });

  it('start with stores like Wyrmfell’s', () => {
    // Kingsburh's four troubles start in the first year, so its stores are fuller (T30).
    expect(SHIRES.kingsburh.start).toMatchObject({ food: 60, wood: 80, silver: 80 });
    for (const id of NEW) {
      if (id === 'kingsburh') continue;
      const s = SHIRES[id].start;
      expect(s.folk).toBe(SHIRES.wyrmfell.start.folk);
      expect(s.food).toBe(SHIRES.wyrmfell.start.food);
      expect(s.silver).toBe(SHIRES.wyrmfell.start.silver);
      expect(s.wood).toBeGreaterThanOrEqual(SHIRES.wyrmfell.start.wood);
      expect(s.wood).toBeLessThanOrEqual(SHIRES.wyrmfell.start.wood + 10);
    }
  });
});

describe('errands', () => {
  const SCRIPTED = ['meadowham', 'barrowdown', 'saltmere', 'ettinmoor', 'wyrmfell'] as const;
  const SAY_MAX = 60;

  it('the first five shires each have a chain, and it is the one in ERRANDS', () => {
    for (const id of SCRIPTED) expect(SHIRES[id].errands).toBe(ERRANDS[id]);
    expect(ERRANDS.meadowham.length).toBe(13);
    for (const id of SCRIPTED.slice(1)) {
      expect(ERRANDS[id].length, id).toBeGreaterThanOrEqual(4);
      expect(ERRANDS[id].length, id).toBeLessThanOrEqual(7);
    }
  });

  for (const id of SHIRE_IDS) {
    const def = SHIRES[id];
    const chain = def.errands ?? [];
    if (chain.length === 0) continue;

    describe(id, () => {
      it('orders that fit the strip, each with one need', () => {
        for (const e of chain) {
          expect(e.text.length, e.text).toBeGreaterThan(0);
          expect(e.text.length, e.text).toBeLessThanOrEqual(34);
          expect(drawable(e.text), e.text).toBe(true);
          expect(drawable(ERRAND_LINES.done + e.text), e.text).toBe(true);
          expect(Object.keys(e.need).length, e.text).toBe(1);
          expect(Object.values(e.need)[0], e.text).toBeTruthy();
        }
        expect(new Set(chain.map((e) => e.text)).size).toBe(chain.length);
      });

      it('Wuffa has a short word for each', () => {
        for (const e of chain) {
          expect(e.say, e.text).toBeTruthy();
          expect((e.say as string).length, e.say).toBeLessThanOrEqual(SAY_MAX);
          expect(drawable(e.say as string), e.say).toBe(true);
        }
      });

      it('pays 10 to 30 renown each, and rewards in the usual sizes', () => {
        for (const e of chain) {
          expect(e.renown, e.text).toBeGreaterThanOrEqual(10);
          expect(e.renown, e.text).toBeLessThanOrEqual(30);
          for (const v of Object.values(e.reward ?? {})) {
            expect(v, e.text).toBeGreaterThan(0);
            expect(v, e.text).toBeLessThanOrEqual(30);
          }
        }
      });

      it('lights plots that are on the map: open meadow, or a lair', () => {
        for (const e of chain) {
          for (const [tx, ty] of e.plots ?? []) {
            expect('.DBC', `${e.text} (${tx}, ${ty})`).toContain(at(def.map, tx, ty) || '?');
          }
          // A plot to build on can take the building.
          const kind = e.need.building?.kind;
          if (!kind || !e.plots) continue;
          for (const [tx, ty] of e.plots) {
            expect(at(def.map, tx, ty), e.text).toBe('.');
            const near = (chars: string, diag: boolean): boolean =>
              [-1, 0, 1].some((dy) =>
                [-1, 0, 1].some(
                  (dx) =>
                    (dx || dy) &&
                    (diag || !dx || !dy) &&
                    chars.includes(at(def.map, tx + dx, ty + dy) || ' '),
                ),
              );
            if (BUILDINGS[kind].needs === 'water') expect(near(WATER, false), e.text).toBe(true);
            if (BUILDINGS[kind].needs === 'forest') expect(near(FOREST, true), e.text).toBe(true);
            // A farm is sent to the water for its half again.
            if (kind === 'farm') expect(near(WATER, true), e.text).toBe(true);
          }
        }
      });

      it('stages only what the shire offers, each kind once, and holds nothing back for ever', () => {
        const unlocked = chain.flatMap((e) => e.unlocks ?? []);
        expect(new Set(unlocked).size).toBe(unlocked.length);
        for (const k of unlocked) {
          expect(def.buildings, k).toContain(k);
          expect(UNLOCK_LINES[k], k).toBeTruthy();
        }
        const start = startOffered(def);
        for (const k of def.buildings)
          expect(start.includes(k) || unlocked.includes(k), k).toBe(true);
        for (const k of ['cot', 'farm', 'woodcutter'] as const) expect(start).toContain(k);
      });

      it('asks only for what is on offer by then, and what the shire can do', () => {
        const offered = new Set(startOffered(def));
        chain.forEach((e) => {
          for (const k of e.unlocks ?? []) offered.add(k);
          const kind = e.need.building?.kind;
          if (kind) expect(offered.has(kind), e.text).toBe(true);
          if (e.need.houses) expect(offered.has('well'), e.text).toBe(true);
          if (e.need.houses?.level === 3) expect(offered.has('minster'), e.text).toBe(true);
          if (e.need.heroLevel !== undefined || e.need.bounties !== undefined) {
            expect(offered.has('hide') || offered.has('lodge'), e.text).toBe(true);
          }
          if (e.need.lairsCleared !== undefined) {
            expect(plots(def.map, 'DBC').length, e.text).toBeGreaterThanOrEqual(
              e.need.lairsCleared,
            );
          }
        });
      });

      it('has every staged building in the drawer by the end of year 2, whatever the reeve does', () => {
        // Errands nobody does are let lie after `passDays`, one after another.
        const lastUnlock = chain.reduce((n, e, i) => (e.unlocks?.length ? i : n), -1);
        // The tutorial is the exception: it stages the whole drawer down its length.
        if (id === 'meadowham') return;
        const worst = lastUnlock * (ERRAND_RULES.passDays + ERRAND_RULES.gapDays);
        expect(worst).toBeLessThanOrEqual(2 * 4 * 15 + 2);
        expect(reignYears(def)).toBeGreaterThan(2);
      });
    });
  }

  it('Meadowham opens with a cot, a farm and a woodcutter, and holds the first two steps', () => {
    expect([...startOffered(SHIRES.meadowham)].sort()).toEqual(['cot', 'farm', 'woodcutter']);
    expect(ERRANDS.meadowham.map((e) => e.hold === true)).toEqual([
      true,
      true,
      ...ERRANDS.meadowham.slice(2).map(() => false),
    ]);
    expect(ERRANDS.meadowham[9]?.need).toEqual({ bounties: 1 });
    expect(ERRANDS.meadowham[10]?.need).toEqual({ oaths: 1 });
    expect(ERRANDS.meadowham[6]?.unlocks).toEqual(['fisher']);
    // Only the tutorial holds the calendar.
    for (const id of SCRIPTED.slice(1)) expect(ERRANDS[id].some((e) => e.hold)).toBe(false);
  });

  it('has lines that fit the strip', () => {
    for (const line of [
      ...Object.values(UNLOCK_LINES),
      ERRAND_LINES.passed,
      ERRAND_LINES.unlocked,
    ]) {
      expect(line.length, line).toBeLessThanOrEqual(L.LINE_MAX);
      expect(drawable(line), line).toBe(true);
    }
    for (const k of BUILDABLE) {
      if (!['cot', 'farm', 'woodcutter'].includes(k)) expect(UNLOCK_LINES[k], k).toBeTruthy();
    }
    expect(ERRAND_RULES.passDays).toBeGreaterThanOrEqual(4 * 15);
    expect(ERRAND_RULES.holdMax).toBeLessThanOrEqual(60);
  });
});

describe('petitions', () => {
  const CAST: Record<string, string[]> = {
    monks: ['Abbot Cuthwin', 'Sister Hildeburg'],
    thegns: ['Thegn Osric', 'Lady Aethelswith'],
    ceorls: ['Old Wuffa', 'Goody Tate'],
  };
  const FAVOR = ['ceorls', 'thegns', 'monks'] as const;
  /** How much an effect hurts: the favor and mood it takes away. */
  const sting = (e: Effect): number =>
    [e.ceorls, e.thegns, e.monks, e.mood].reduce<number>((n, v) => n + Math.min(0, v ?? 0), 0);

  function checkEffect(e: Effect): void {
    for (const f of FAVOR) {
      const v = e[f];
      if (v !== undefined) {
        expect(Math.abs(v)).toBeGreaterThanOrEqual(3);
        expect(Math.abs(v)).toBeLessThanOrEqual(20);
      }
    }
    if (e.mood !== undefined) {
      expect(Math.abs(e.mood)).toBeGreaterThanOrEqual(5);
      expect(Math.abs(e.mood)).toBeLessThanOrEqual(10);
      const seasons = e.moodSeasons ?? 4;
      expect(seasons).toBeGreaterThanOrEqual(2);
      expect(seasons).toBeLessThanOrEqual(4);
    } else {
      expect(e.moodSeasons).toBeUndefined();
    }
    for (const s of [e.food, e.wood, e.silver]) {
      if (s !== undefined) {
        expect(Math.abs(s)).toBeGreaterThanOrEqual(15);
        expect(Math.abs(s)).toBeLessThanOrEqual(40);
      }
    }
  }

  it('are twenty-four, eight per faction, with unique ids', () => {
    expect(PETITIONS.length).toBe(24);
    expect(new Set(PETITIONS.map((p) => p.id)).size).toBe(24);
    for (const f of FACTIONS) expect(PETITIONS.filter((p) => p.faction === f).length).toBe(8);
    for (const p of PETITIONS) expect(p.id).toMatch(new RegExp(`^${p.faction}_[a-z]+$`));
  });

  it('are spoken by the recurring cast, each of whom speaks', () => {
    for (const p of PETITIONS) expect(CAST[p.faction]).toContain(p.speaker);
    for (const who of Object.values(CAST).flat()) {
      expect(PETITIONS.filter((p) => p.speaker === who).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('fit the petition sheet', () => {
    for (const p of PETITIONS) {
      expect(p.text.length).toBeGreaterThanOrEqual(1);
      expect(p.text.length).toBeLessThanOrEqual(4);
      for (const line of p.text) {
        expect(line.length, `${p.id}: "${line}"`).toBeLessThanOrEqual(34);
        expect(drawable(line), `${p.id}: "${line}"`).toBe(true);
      }
      for (const o of p.options) {
        expect(o.label.length, `${p.id}: "${o.label}"`).toBeLessThanOrEqual(14);
        expect(o.label).toBe(o.label.toUpperCase());
        expect(drawable(o.label)).toBe(true);
      }
    }
  });

  it('keep their effects in the usual sizes', () => {
    for (const p of PETITIONS) {
      for (const o of p.options) {
        checkEffect(o.effect);
        if (o.promise) {
          checkEffect(o.promise.kept);
          checkEffect(o.promise.broken);
        }
      }
    }
  });

  it('please their own faction with a yes and annoy it with a no', () => {
    for (const p of PETITIONS) {
      const [yes, no] = p.options;
      expect(yes.effect[p.faction] ?? 0).toBeGreaterThan(0);
      expect(no.effect[p.faction] ?? 0).toBeLessThan(0);
      expect(no.promise).toBeUndefined();
    }
  });

  it('are six promises, nine trades and nine dilemmas', () => {
    const others = (o: PetitionOption, own: string): number =>
      FAVOR.filter((f) => f !== own && (o.effect[f] ?? 0) < 0).length;
    const promises = PETITIONS.filter((p) => p.options[0].promise);
    const dilemmas = PETITIONS.filter((p) => others(p.options[0], p.faction) > 0);
    const trades = PETITIONS.filter(
      (p) =>
        !promises.includes(p) &&
        !dilemmas.includes(p) &&
        [p.options[0].effect.food, p.options[0].effect.wood, p.options[0].effect.silver].some(
          (v) => (v ?? 0) < 0,
        ),
    );
    expect(promises.length).toBe(6);
    expect(dilemmas.length).toBe(9);
    expect(trades.length).toBe(9);
    for (const f of FACTIONS) {
      expect(promises.filter((p) => p.faction === f).length).toBe(2);
      expect(dilemmas.filter((p) => p.faction === f).length).toBe(3);
      expect(trades.filter((p) => p.faction === f).length).toBe(3);
    }
  });

  it('make promises that are set, timed, and dearer to break than to refuse', () => {
    for (const p of PETITIONS) {
      const promise = p.options[0].promise;
      if (!promise) continue;
      expect(Object.keys(promise.need).length).toBe(1);
      expect(Object.values(promise.need)[0]).toBeTruthy();
      expect(promise.seasons).toBeGreaterThanOrEqual(3);
      expect(promise.seasons).toBeLessThanOrEqual(5);
      expect(promise.kept[p.faction] ?? 0).toBeGreaterThan(0);
      expect(sting(promise.broken)).toBeLessThan(sting(p.options[1].effect));
    }
  });

  it('only promise what the shire can raise', () => {
    for (const p of PETITIONS) {
      const kind = p.options[0].promise?.need.building?.kind;
      if (p.needsBuilding) expect(BUILDINGS[p.needsBuilding]).toBeDefined();
      // A promised building that Meadowham lacks must be declared, so the moot can skip it.
      if (kind && !SHIRES.meadowham.buildings.includes(kind)) expect(p.needsBuilding).toBe(kind);
      // Every other need is within reach of the basic buildings.
      for (const id of SHIRE_IDS) {
        const offers = SHIRES[id].buildings;
        if (p.needsBuilding && !offers.includes(p.needsBuilding)) continue;
        if (kind) expect(offers).toContain(kind);
        if (p.options[0].promise?.need.heroes) expect(offers).toContain('hide');
      }
      expect(p.fromYear ?? 2).toBeLessThanOrEqual(4);
    }
    // Enough petitions for four autumns in every shire, whatever is skipped.
    for (const id of SHIRE_IDS) {
      const askable = PETITIONS.filter(
        (p) => !p.needsBuilding || SHIRES[id].buildings.includes(p.needsBuilding),
      );
      expect(askable.filter((p) => (p.fromYear ?? 2) <= 2).length).toBeGreaterThanOrEqual(12);
    }
  });
});

describe('names', () => {
  it('has a dozen of each, short and unrepeated', () => {
    const all = [...HERO_NAMES.huscarl, ...HERO_NAMES.hunter];
    expect(HERO_NAMES.huscarl.length).toBeGreaterThanOrEqual(12);
    expect(HERO_NAMES.hunter.length).toBeGreaterThanOrEqual(12);
    expect(new Set(all).size).toBe(all.length);
    for (const n of all) {
      expect(n.length).toBeLessThanOrEqual(10);
      expect(drawable(n)).toBe(true);
    }
    expect(BYNAMES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(BYNAMES).size).toBe(BYNAMES.length);
    for (const b of BYNAMES) expect(b.length).toBeLessThanOrEqual(13);
  });
});

describe('lines', () => {
  const longest = (list: readonly string[]): string =>
    list.reduce((a, b) => (b.length > a.length ? b : a), '');
  // The widest thing each placeholder can become.
  const WIDEST: Record<string, string | number> = {
    name: longest([...HERO_NAMES.huscarl, ...HERO_NAMES.hunter, L.WATCH_NAME]),
    foe: longest(Object.values(L.FOE_WORDS)),
    byname: longest(BYNAMES),
    year: 5,
    level: 3,
    silver: 999,
    goal: longest(SHIRE_IDS.flatMap((id) => SHIRES[id].charter.map((g) => g.text))),
  };

  /** Every chronicle line in the tables, with where it came from. */
  function all(): { where: string; line: string }[] {
    const out: { where: string; line: string }[] = [];
    const walk = (where: string, v: unknown): void => {
      if (typeof v === 'string') out.push({ where, line: v });
      else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) walk(`${where}.${k}`, x);
      }
    };
    for (const [name, table] of Object.entries(L)) {
      if (/_LINES?$|^HINTS$/.test(name)) walk(name, table);
    }
    return out;
  }

  it('fill replaces placeholders and leaves unknown ones', () => {
    expect(L.fill('{name} slew {foe}.', { name: 'Hild', foe: 'an ettin' })).toBe(
      'Hild slew an ettin.',
    );
    expect(L.fill('Tithe: {silver} silver.', { silver: 14 })).toBe('Tithe: 14 silver.');
    expect(L.fill('{a} and {a}, {b}', { a: 1 })).toBe('1 and 1, {b}');
    expect(L.fill('No holes.', {})).toBe('No holes.');
  });

  it('variant wraps', () => {
    const list = ['a', 'b', 'c'];
    expect(L.variant(list, 0)).toBe('a');
    expect(L.variant(list, 4)).toBe('b');
    expect(L.variant(list, -1)).toBe('b');
    expect(L.variant(list, 2.7)).toBe('c');
  });

  it('every line fits the chronicle strip at its widest and can be drawn', () => {
    const lines = all();
    expect(lines.length).toBeGreaterThan(120);
    for (const { where, line } of lines) {
      const filled = L.fill(line, WIDEST);
      expect(filled, where).not.toMatch(/[{}]/);
      expect(filled.length, `${where}: "${filled}"`).toBeLessThanOrEqual(L.LINE_MAX);
      expect(drawable(filled), `${where}: "${filled}"`).toBe(true);
      // Terror banner titles are the only shouted lines, and they have their own width.
      if (/\.title$/.test(where)) expect(line.length).toBeLessThanOrEqual(L.TERROR_TITLE_MAX);
      if (/\.subtitle$/.test(where)) expect(line.length).toBeLessThanOrEqual(L.TERROR_SUBTITLE_MAX);
    }
  });

  it('has every table the design names, complete', () => {
    const ORDINARY = ['wolf', 'wight', 'raider', 'ettin'] as const;
    const terrors = FOE_KINDS.filter((k) => FOES[k].terror);
    expect(Object.keys(L.SEASON_LINES).length).toBe(4);
    for (const k of ORDINARY) {
      expect(L.THREAT_LINES[k].length).toBeGreaterThanOrEqual(2);
      expect(L.FOE_GONE_LINES[k].length).toBeGreaterThanOrEqual(1);
    }
    expect(Object.keys(L.TERROR_LINES).sort()).toEqual([...terrors].sort());
    for (const what of ['steal', 'haunt', 'loot', 'smash'] as const) {
      expect(L.FOE_DEED_LINES[what].length).toBeGreaterThanOrEqual(2);
    }
    for (const k of FOE_KINDS) expect(L.FOE_WORDS[k]).toBeTruthy();
    for (const k of LAIR_KINDS) {
      expect(L.LAIR_LINES[k].length).toBeGreaterThanOrEqual(1);
      expect(L.LAIR_WORDS[k]).toBeTruthy();
    }
    for (const k of ['arrived', 'slew', 'leveled', 'named', 'died', 'paid'] as const) {
      expect(L.HERO_LINES[k].length).toBeGreaterThanOrEqual(1);
    }
    for (const f of FACTIONS) {
      expect(L.PROMISE_LINES[f].kept.length).toBeGreaterThanOrEqual(2);
      expect(L.PROMISE_LINES[f].broken.length).toBeGreaterThanOrEqual(2);
    }
    for (const d of DOOM_IDS) expect(L.DOOM_LINES[d].length).toBeGreaterThanOrEqual(1);
    for (const c of ['mood', 'hunger', 'slain'] as const) {
      expect(L.FOLK_LEFT_LINES[c].length).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(L.HINTS)).toEqual([...L.HINT_IDS]);
    expect(L.HINT_IDS.length).toBe(6);
    for (const j of ['hallBurned', 'abandoned', 'bronze', 'silver', 'gold'] as const) {
      expect(new Set(L.JUDGEMENT_LINES[j]).size).toBe(3);
    }
    for (const r of Object.values(L.REJECT_LINES)) expect(r.length).toBeLessThanOrEqual(26);
  });

  it('picks the judgement by how the reign ended', () => {
    expect(L.judgementId('hallBurned', 0)).toBe('hallBurned');
    expect(L.judgementId('abandoned', 0)).toBe('abandoned');
    expect(L.judgementId('yule', 1)).toBe('bronze');
    expect(L.judgementId('yule', 2)).toBe('silver');
    expect(L.judgementId('yule', 3)).toBe('gold');
  });
});
