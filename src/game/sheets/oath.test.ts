import { describe, expect, it } from 'vitest';
import '../../art';
import { OATH_RULES, OATH_TEXT, OATHS } from '../../content/oaths';
import type { ScenePointer } from '../../engine/scene';
import { measure } from '../../gfx/font';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { FACTIONS, type Command, type OathOffer } from '../../sim/types';
import type { World } from '../../sim/world';
import { SHEET_MAX_H } from '../../ui';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { folkModule } from '../folk';
import { createGame, type Game } from '../game';
import { heroesModule } from '../heroes';
import { mootModule, oathNeed, oathPrice } from '../moot';
import { playUi, playuiModule } from '../playui';
import { rulesModule, startRun } from '../rules';
import { worksModule } from '../works';
import { CARD_H, OATH_ID, OATH_NONE_ID, oathCard, sheetsModule, sheetsOf } from './index';

const DT = 1 / 60;
const MODULES = [
  commandsModule,
  calendarModule,
  worksModule,
  folkModule,
  mootModule,
  heroesModule,
  rulesModule,
  playuiModule,
  sheetsModule,
];

const OFFERS: OathOffer[] = [
  {
    id: 'ceorls_crofts',
    faction: 'ceorls',
    need: { houses: { level: 2, count: 12 } },
    seasons: 4,
    renown: 115,
  },
  { id: 'thegns_hero', faction: 'thegns', need: { heroLevel: 3 }, seasons: 6, renown: 140 },
  { id: 'monks_silver', faction: 'monks', need: { silver: 215 }, seasons: 4, renown: 105 },
];

function reign(startT = 1): Game {
  const game = createGame({ seed: 'oath-sheet', shire: 'wyrmfell', modules: MODULES });
  startRun(game.world, startT);
  return game;
}

function offer(game: Game, offers: OathOffer[] = OFFERS): void {
  const w = game.world;
  w.moot.oathOffer = offers;
  w.moot.oathT = 0;
  w.events.emit('oathsOffered', { count: offers.length });
}

const pointer = (type: ScenePointer['type'], x: number, y: number): ScenePointer => ({
  type,
  id: 1,
  pointerType: 'touch',
  x,
  y,
});

function tap(w: World, x: number, y: number): void {
  playUi.onPointer(w, pointer('down', x, y));
  playUi.onPointer(w, pointer('up', x, y));
}

function tapItem(w: World, id: string): void {
  const it = playUi.items(w).find((i) => i.id === id);
  if (!it) throw new Error(`no item "${id}"`);
  tap(w, it.x + it.w / 2, it.y + it.h / 2);
}

function settle(w: World): void {
  for (let i = 0; i < 40; i++) playUi.update(w, DT);
}

const ids = (w: World): string[] => playUi.items(w).map((i) => i.id);
const openId = (w: World): string | null => playUi.host(w).current?.id ?? null;
const oathCmds = (w: World): Command[] => w.commands.filter((c) => c.type === 'oath');

interface Text {
  str: string;
  y: number;
  left: number;
  right: number;
  color: string | undefined;
}

function drawn(w: World): { texts: Text[]; top: number; height: number } {
  settle(w);
  const texts: Text[] = [];
  const r = {
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    rect: () => {},
    sprite: () => {},
    circle: () => {},
    text: (str: string, x: number, y: number, o?: TextOpts) => {
      const wpx = measure(str, o?.font ?? 'ui');
      const left = o?.align === 'right' ? x - wpx : o?.align === 'center' ? x - wpx / 2 : x;
      texts.push({ str, y, left, right: left + wpx, color: o?.color });
    },
  } satisfies Renderer;
  const host = playUi.host(w);
  host.draw(r);
  return { texts, top: host.top, height: host.current?.height ?? 0 };
}

describe('oath sheet', () => {
  it('opens on the offers and cannot be dismissed; the reign waits', () => {
    const game = reign();
    const w = game.world;
    offer(game);
    settle(w);
    expect(openId(w)).toBe(OATH_ID);
    expect(ids(w)).toEqual(['oath0', 'oath1', 'oath2', OATH_NONE_ID]);
    tap(w, 120, 60);
    playUi.onUi(w, { kind: 'pause' } as Parameters<typeof playUi.onUi>[1]);
    expect(openId(w)).toBe(OATH_ID);
    expect(playUi.modal(w)).toBe(true);
    const t = w.run.time;
    for (let i = 0; i < 30; i++) game.step(DT);
    expect(w.run.time).toBe(t);
    expect(w.moot.oathOffer).toBe(OFFERS);
  });

  it('opens by itself on the spring day of a real reign', () => {
    const game = reign(0);
    const w = game.world;
    // The charter is read first.
    playUi.closeSheet(w);
    for (let i = 0; i < (OATH_RULES.day + 1) * 60 && w.moot.oathOffer === null; i++) {
      game.step(DT);
    }
    expect(w.cal).toMatchObject({ year: 1, season: 0, day: OATH_RULES.day });
    expect(openId(w)).toBe(OATH_ID);
    expect(ids(w)).toHaveLength((w.moot.oathOffer?.length ?? 0) + 1);
  });

  it('each card swears its offer, SWEAR NONE swears none, and the sheet closes', () => {
    for (const [id, choice] of [
      ['oath0', 0],
      ['oath1', 1],
      ['oath2', 2],
      [OATH_NONE_ID, -1],
    ] as const) {
      const game = reign();
      const w = game.world;
      offer(game);
      tapItem(w, id);
      expect(oathCmds(w)).toEqual([{ type: 'oath', choice }]);
      expect(openId(w)).toBeNull();
      game.step(DT);
      expect(w.moot.oathOffer).toBeNull();
      expect(w.moot.promises.map((p) => p.petitionId)).toEqual(
        choice < 0 ? [] : [`oath:${OFFERS[choice]!.id}`],
      );
    }
  });

  it('keys 1 to 3 swear a card and 0 swears none', () => {
    for (const [code, choice] of [
      ['Digit1', 0],
      ['Digit3', 2],
      ['Numpad2', 1],
      ['Digit0', -1],
    ] as const) {
      const game = reign();
      const w = game.world;
      offer(game);
      expect(playUi.onKey(w, code)).toBe(true);
      expect(oathCmds(w)).toEqual([{ type: 'oath', choice }]);
      expect(openId(w)).toBeNull();
    }
    // 0 means nothing on a sheet that has not asked for it.
    const game = reign();
    playUi.onKey(game.world, 'KeyD');
    expect(playUi.onKey(game.world, 'Digit0')).toBe(false);
  });

  it('goes when the moot is answered some other way', () => {
    const game = reign();
    const w = game.world;
    offer(game);
    w.commands.push({ type: 'oath', choice: -1 });
    game.step(DT);
    expect(openId(w)).toBeNull();
  });

  it('shows each card: the need, the deadline, the price in gold', () => {
    const game = reign(61);
    const w = game.world;
    offer(game);
    expect(oathCard(w, OFFERS[1]!)).toEqual({
      faction: 'thegns',
      need: 'A hero of level 3',
      deadline: 'by autumn, year 3',
      price: '+140 RENOWN',
    });
    const { texts } = drawn(w);
    const strs = texts.map((t) => t.str);
    expect(strs).toContain(OATH_TEXT.title);
    expect(strs).toContain(OATH_TEXT.none);
    for (const want of ['12 crofts', 'by spring, year 3', '215 silver', 'THE MONKS']) {
      expect(strs).toContain(want);
    }
    const prices = texts.filter((t) => t.str.endsWith('RENOWN'));
    expect(prices.map((t) => t.str)).toEqual(['+115 RENOWN', '+140 RENOWN', '+105 RENOWN']);
    expect(new Set(prices.map((t) => t.color)).size).toBe(1);
    expect(prices[0]?.color).not.toBe(texts.find((t) => t.str === '12 crofts')?.color);
  });

  it('every offer the moot can make fits, with big buttons, for one to three cards', () => {
    const game = reign();
    const w = game.world;
    // The widest town a reeve could bring to the moot, in the last year it sits.
    w.town.folk = 188;
    w.town.food = 940;
    w.town.silver = 940;
    w.run.stats.kills = 188;
    w.cal.year = 7;
    w.perks.ledger = true;
    const all: OathOffer[] = FACTIONS.flatMap((f) =>
      OATHS[f].map((t) => ({
        id: t.id,
        faction: f,
        need: oathNeed(w, t),
        seasons: t.seasons,
        renown: oathPrice(w, t),
      })),
    );
    for (let i = 0; i < all.length; i += 3) {
      const offers = all.slice(i, i + 3);
      offer(game, offers);
      const { texts, top, height } = drawn(w);
      expect(height).toBeLessThanOrEqual(SHEET_MAX_H);
      const buttons = sheetsOf(w)!.oath.sheet.buttons;
      expect(buttons).toHaveLength(offers.length + 1);
      for (const b of buttons) {
        // 44 CSS px on a 390 px phone is 27 of ours.
        expect(b.h).toBeGreaterThanOrEqual(b.id === OATH_NONE_ID ? 28 : CARD_H);
        expect(b.y + b.h).toBeLessThanOrEqual(height - 4);
      }
      expect(CARD_H).toBeGreaterThanOrEqual(40);
      for (const t of texts) {
        expect(t.left, t.str).toBeGreaterThanOrEqual(6);
        expect(t.right, t.str).toBeLessThanOrEqual(234);
        expect(t.y, t.str).toBeGreaterThanOrEqual(top + 4);
        expect(t.y + 8, t.str).toBeLessThanOrEqual(top + height - 3);
      }
      // On a card the words on the left never run into the price on the right.
      for (let c = 0; c < offers.length; c++) {
        const y0 = top + buttons[c]!.y;
        const row = texts.filter((t) => t.y >= y0 && t.y < y0 + CARD_H);
        expect(row).toHaveLength(4);
        for (const a of row) {
          for (const b of row) {
            if (a === b || Math.abs(a.y - b.y) >= 8 || a.left >= b.left) continue;
            expect(a.right, `${a.str} | ${b.str}`).toBeLessThan(b.left - 3);
          }
        }
      }
    }
  });
});
