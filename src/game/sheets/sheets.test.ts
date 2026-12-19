import { beforeEach, describe, expect, it } from 'vitest';
import '../../art';
import { HERO_RULES } from '../../content/heroes';
import { WANTS } from '../../content/factions';
import { DOOMS, PETITIONS } from '../../content/moot';
import { SHIRES } from '../../content/shires';
import type { ScenePointer } from '../../engine/scene';
import { measure } from '../../gfx/font';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { useMemorySave } from '../../meta';
import { onCommand } from '../../sim/commands';
import { tileIndex } from '../../sim/grid';
import { FACTIONS, SHIRE_IDS, type Command, type Hero, type ShireId } from '../../sim/types';
import type { World } from '../../sim/world';
import { SHEET_MAX_H } from '../../ui';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { spawnFoe } from '../foes';
import { folkModule } from '../folk';
import { createGame, type Game } from '../game';
import { heroesModule } from '../heroes';
import { mootModule } from '../moot';
import { playUi, playUiLayout, playuiModule } from '../playui';
import { rulesModule, startRun } from '../rules';
import { worksModule } from '../works';
import {
  BEGIN_ID,
  BOUNTY_ID,
  CHARTER_ID,
  CLEARED_LINE,
  DOOMS_ID,
  effectLines,
  effectSummary,
  FULL_LINE,
  HERO_ID,
  NO_HERO_LINE,
  NO_ID,
  PETITION_ID,
  POST_ID,
  sheetsModule,
  sheetsOf,
  SUMMARY_W,
  YES_ID,
} from './index';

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

/** A reign a few seconds in (no charter over it), unless `fresh`. */
function reign(shire: ShireId = 'meadowham', fresh = false): Game {
  const game = createGame({ seed: 'sheets', shire, modules: MODULES });
  startRun(game.world, fresh ? 0 : 1);
  return game;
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
const cmds = (w: World, type: Command['type']): Command[] =>
  w.commands.filter((c) => c.type === type);

interface Text {
  str: string;
  x: number;
  y: number;
  left: number;
  right: number;
}

/** Draws the open sheet at rest and returns every piece of text with its extent. */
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
      texts.push({ str, x, y, left, right: left + wpx });
    },
  } satisfies Renderer;
  const host = playUi.host(w);
  host.draw(r);
  return { texts, top: host.top, height: host.current?.height ?? 0 };
}

/** Nothing runs off the sheet, into its frame, or under the ✕. */
function expectFits(w: World): void {
  const { texts, top, height } = drawn(w);
  const modal = playUi.host(w).current?.modal === true;
  expect(height).toBeLessThanOrEqual(SHEET_MAX_H);
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) {
    expect(t.left, t.str).toBeGreaterThanOrEqual(6);
    expect(t.right, t.str).toBeLessThanOrEqual(234);
    expect(t.y, t.str).toBeGreaterThanOrEqual(top + 4);
    expect(t.y + 8, t.str).toBeLessThanOrEqual(top + height - 3);
    if (!modal && t.y < top + 22) expect(t.right, t.str).toBeLessThanOrEqual(240 - 28);
  }
}

function addHero(w: World, patch: Partial<Hero> = {}): Hero {
  const h = w.heroes.spawn()!;
  Object.assign(h, {
    id: w.nextId(),
    kind: 'hunter',
    name: 'Eadgyth',
    level: 1,
    xp: 0,
    kills: 2,
    x: 60,
    y: 200,
    prevX: 60,
    prevY: 200,
    vx: 0,
    vy: 0,
    r: 5,
    hp: 30,
    maxHp: 35,
    state: 'idle',
    stateT: 0,
    targetFoe: 0,
    targetLair: 0,
    homeTile: tileIndex(1, 6),
    attackT: 0,
    flashT: 0,
    facing: 1,
    lifeT: 0,
    t: 0,
    ...patch,
  } satisfies Partial<Hero>);
  return h;
}

function tapWalker(w: World, b: { x: number; y: number; r: number }): void {
  tap(w, b.x, playUiLayout().pfTop + b.y - b.r);
}

beforeEach(() => useMemorySave());

describe('dooms sheet', () => {
  it('DOOMS opens it with the four dooms; a tap issues the doom and closes', () => {
    const game = reign();
    const w = game.world;
    w.town.food = 50;
    tapItem(w, 'dooms');
    expect(openId(w)).toBe(DOOMS_ID);
    expect(ids(w)).toEqual(['feast', 'fyrd', 'geld', 'tithe', 'close']);
    expect(playUi.modal(w)).toBe(true);
    tapItem(w, 'feast');
    expect(cmds(w, 'doom')).toEqual([{ type: 'doom', id: 'feast' }]);
    expect(openId(w)).toBeNull();
    game.step(DT);
    expect(w.town.food).toBe(50 - (DOOMS.feast.food ?? 0));
    expect(w.moot.cooldown.feast).toBe(DOOMS.feast.cooldown);
  });

  it('a doom the stores cannot cover, or one cooling down, is dimmed and says no when tapped', () => {
    const { world: w } = reign();
    w.town.food = 10;
    w.town.silver = 5;
    w.moot.cooldown.tithe = 2;
    playUi.onKey(w, 'KeyD');
    const dim = (id: string) => playUi.host(w).current!.buttons.find((b) => b.id === id)!.dim;
    expect(dim('feast')).toBe(true);
    expect(dim('geld')).toBe(true);
    expect(dim('tithe')).toBe(true);
    expect(dim('fyrd')).toBe(false);
    const sfx: string[] = [];
    w.events.on('sfx', (e) => sfx.push(e.id));
    tapItem(w, 'feast');
    tapItem(w, 'tithe');
    expect(w.commands).toEqual([]);
    expect(openId(w)).toBe(DOOMS_ID);
    expect(sfx.filter((id) => id === 'reject')).toHaveLength(2);
    const { texts } = drawn(w);
    expect(texts.map((t) => t.str)).toContain('READY IN 2 SEASONS');
    w.moot.cooldown.tithe = 1;
    playUi.onKey(w, 'KeyD');
    playUi.onKey(w, 'KeyD');
    expect(drawn(w).texts.map((t) => t.str)).toContain('READY IN 1 SEASON');
  });

  it('D toggles it, and nothing overflows', () => {
    const { world: w } = reign();
    w.moot.cooldown.feast = 4;
    playUi.onKey(w, 'KeyD');
    expectFits(w);
    playUi.onKey(w, 'KeyD');
    expect(openId(w)).toBeNull();
  });
});

describe('charter sheet', () => {
  it('opens by itself as the reign begins and holds the clock until BEGIN', () => {
    const { world: w } = reign('meadowham', true);
    expect(openId(w)).toBe(CHARTER_ID);
    expect(ids(w)).toEqual([BEGIN_ID, 'close']);
    expect(playUi.modal(w)).toBe(true);
    expectFits(w);
    tapItem(w, BEGIN_ID);
    settle(w);
    expect(openId(w)).toBeNull();
    expect(playUi.modal(w)).toBe(false);
  });

  it('does not open over a reign entered part-way, and from the bar has no BEGIN', () => {
    const { world: w } = reign();
    expect(openId(w)).toBeNull();
    tapItem(w, 'charter');
    expect(openId(w)).toBe(CHARTER_ID);
    expect(ids(w)).toEqual(['close']);
    tapItem(w, 'close');
    expect(openId(w)).toBeNull();
  });

  it('shows goals, renown, the tiers, the wants, mood and promises', () => {
    const game = reign('barrowdown');
    const w = game.world;
    game.step(DT);
    w.town.favor.monks = 90;
    w.town.favor.thegns = 10;
    w.town.favor.ceorls = 75;
    const sworn = PETITIONS.find((p) => p.id === 'monks_minster')!.options[0].promise!;
    w.moot.promises.push({
      petitionId: 'monks_minster',
      faction: 'monks',
      need: sworn.need,
      seasonsLeft: 3,
      kept: sworn.kept,
      broken: sworn.broken,
    });
    playUi.onKey(w, 'KeyC');
    const strs = drawn(w).texts.map((t) => t.str);
    expect(strs).toContain('BARROWDOWN');
    expect(SHIRES.barrowdown.charter.length).toBeGreaterThan(0);
    for (const goal of SHIRES.barrowdown.charter) expect(strs).toContain(goal.text);
    expect(strs.some((s) => s.startsWith('RENOWN '))).toBe(true);
    expect(strs).toContain('BRONZE NOW');
    expect(strs).toContain('BOON');
    expect(strs).toContain('BANE');
    expect(strs).toContain('DEVOTED');
    for (const f of FACTIONS) for (const want of WANTS[f]) expect(strs).toContain(want.label);
    expect(strs).toContain('The burh');
    expect(strs).toContain('Monks: a minster. 3 seasons left.');
  });

  it('stays within 210 px in every shire at its fullest, with "+N more" for the overflow', () => {
    for (const shire of SHIRE_IDS) {
      for (const begin of [false, true]) {
        const game = reign(shire);
        const w = game.world;
        game.step(DT);
        w.town.cold = true;
        w.town.fear = 9;
        w.town.folk = 40;
        w.town.favor.ceorls = 100;
        w.town.mods.push({ id: 'feast', amount: 15, seasonsLeft: 2 });
        w.town.mods.push({ id: 'double_tithe', amount: -15, seasonsLeft: 2 });
        w.town.mods.push({ id: 'promise_broken', amount: -10, seasonsLeft: 2 });
        w.town.mods.push({ id: 'promise_kept', amount: 5, seasonsLeft: 2 });
        w.town.mods.push({ id: 'monks_alms', amount: 5, seasonsLeft: 2 });
        w.town.mods.push({ id: 'ceorls_hurdles', amount: 5, seasonsLeft: 2 });
        for (const p of PETITIONS) {
          const sworn = p.options[0].promise;
          if (!sworn) continue;
          w.moot.promises.push({
            petitionId: p.id,
            faction: p.faction,
            need: sworn.need,
            seasonsLeft: 4,
            kept: sworn.kept,
            broken: sworn.broken,
          });
        }
        // The longest errand a shire may hand out, at the top.
        const errand = 'Raise a minster by the barrow road';
        w.shire = { ...w.shire, errands: [{ text: errand, need: { folk: 99 } }] };
        w.errand.index = 0;
        const set = sheetsOf(w)!;
        set.charter.refresh(begin);
        playUi.openSheet(w, set.charter.sheet);
        expectFits(w);
        const strs = drawn(w).texts.map((t) => t.str);
        expect(strs).toContain(errand);
        // Mood and promises share what room the goals and factions leave: both overflow.
        expect(strs.filter((s) => /^\+\d+ more$/.test(s))).toHaveLength(2);
        if (!begin) expect(strs.some((s) => s.endsWith('seasons left.'))).toBe(true);
      }
    }
  });
});

describe('petition sheet', () => {
  function raise(game: Game, id = 'ceorls_feast'): void {
    const w = game.world;
    const def = PETITIONS.find((p) => p.id === id)!;
    w.moot.pending = id;
    w.moot.pendingT = 0;
    w.events.emit('petitionRaised', { id, faction: def.faction });
  }

  it('cannot be dismissed, and the reign waits for the answer', () => {
    const game = reign();
    const w = game.world;
    raise(game);
    settle(w);
    expect(openId(w)).toBe(PETITION_ID);
    expect(ids(w)).toEqual([YES_ID, NO_ID]);
    tap(w, 120, 60);
    playUi.onUi(w, { kind: 'pause' } as Parameters<typeof playUi.onUi>[1]);
    expect(openId(w)).toBe(PETITION_ID);
    expect(playUi.modal(w)).toBe(true);
    const t = w.run.time;
    for (let i = 0; i < 30; i++) game.step(DT);
    expect(w.run.time).toBe(t);
    expect(w.moot.pending).toBe('ceorls_feast');
  });

  it('each button answers with its choice and closes', () => {
    for (const [id, choice] of [
      [YES_ID, 0],
      [NO_ID, 1],
    ] as const) {
      const game = reign();
      const w = game.world;
      const food = w.town.food;
      raise(game);
      tapItem(w, id);
      expect(cmds(w, 'petition')).toEqual([{ type: 'petition', choice }]);
      expect(openId(w)).toBeNull();
      game.step(DT);
      expect(w.moot.pending).toBeNull();
      expect(w.town.food).toBe(choice === 0 ? food - 20 : food);
    }
  });

  it('takes the place of an open sheet, and goes when the petition is answered elsewhere', () => {
    const game = reign();
    const w = game.world;
    tapItem(w, 'dooms');
    raise(game);
    expect(openId(w)).toBe(PETITION_ID);
    w.commands.push({ type: 'petition', choice: 1 });
    game.step(DT);
    expect(openId(w)).toBeNull();
  });

  it('every petition fits: text, labels in the main font, summaries under their buttons', () => {
    for (const p of PETITIONS) {
      const game = reign();
      raise(game, p.id);
      expectFits(game.world);
      for (const o of p.options) {
        expect(measure(o.label), o.label).toBeLessThanOrEqual(94);
        for (const line of effectLines(o.effect, !!o.promise, SUMMARY_W, measure)) {
          expect(measure(line), line).toBeLessThanOrEqual(SUMMARY_W);
        }
      }
    }
  });
});

describe('effect summaries', () => {
  it('say what an option does: stores, then favor, then mood', () => {
    expect(effectSummary({ food: -20, ceorls: 10 })).toBe('-20 food, ceorls +10');
    expect(effectSummary({ silver: 15, monks: 10, thegns: -8 })).toBe(
      '+15 silver, thegns -8, monks +10',
    );
    expect(effectSummary({ wood: -25, mood: 5, moodSeasons: 2 })).toBe('-25 wood, mood +5');
    expect(effectSummary({ monks: 5 }, true)).toBe('monks +5, an oath');
    expect(effectSummary({})).toBe('No change');
  });

  it('break between parts, never inside one', () => {
    const lines = effectLines({ ceorls: 10, monks: -8, mood: 5 }, false, SUMMARY_W, measure);
    expect(lines).toEqual(['ceorls +10, monks -8,', 'mood +5']);
    expect(effectLines({ thegns: -8 }, false, SUMMARY_W, measure)).toEqual(['thegns -8']);
  });
});

describe('bounty card', () => {
  function tapDen(w: World): void {
    const den = w.lairs[0]!;
    const p = playUi.plotPoint(w, tileIndex(den.tx, den.ty));
    tap(w, p.x, p.y);
  }
  const post = (w: World) => playUi.host(w).current!.buttons.find((b) => b.id === POST_ID);
  const strs = (w: World): string[] => drawn(w).texts.map((t) => t.str);

  it('a tap on the den opens it; POST puts 20 silver on it and can be tapped again', () => {
    const { world: w } = reign();
    w.town.silver = 50;
    addHero(w);
    tapDen(w);
    expect(openId(w)).toBe(BOUNTY_ID);
    expect(ids(w)).toEqual([POST_ID, 'close']);
    expect(strs(w)).toEqual(
      expect.arrayContaining(['Wolf Den', 'SILVER ON IT: 0', 'Eadgyth wants 20.']),
    );
    tapItem(w, POST_ID);
    const den = w.lairs[0]!;
    expect(w.bounties).toEqual([{ target: 'lair', targetId: den.id, silver: 20 }]);
    expect(w.town.silver).toBe(30);
    expect(openId(w)).toBe(BOUNTY_ID);
    expect(strs(w)).toEqual(
      expect.arrayContaining(['SILVER ON IT: 20', 'Eadgyth will go for that.']),
    );
    tapItem(w, POST_ID);
    expect(w.bounties[0]!.silver).toBe(40);
    expect(w.town.silver).toBe(10);
    // Not enough left for a third.
    expect(post(w)!.state).toBe('disabled');
    tapItem(w, POST_ID);
    expect(w.bounties[0]!.silver).toBe(40);
    expectFits(w);
  });

  it('issues the bounty command for the target', () => {
    const { world: w } = reign();
    w.town.silver = 50;
    const seen: Command[] = [];
    onCommand(w, 'bounty', (_w, c) => void seen.push(c));
    tapDen(w);
    tapItem(w, POST_ID);
    expect(seen).toEqual([{ type: 'bounty', target: 'lair', targetId: w.lairs[0]!.id }]);
  });

  it('is disabled without silver, and at the four-target cap', () => {
    const { world: w } = reign();
    w.town.silver = 19;
    tapDen(w);
    expect(post(w)!.state).toBe('disabled');
    expect(strs(w)).toEqual(expect.arrayContaining(['Not enough silver.', NO_HERO_LINE]));
    playUi.closeSheet(w);
    settle(w);

    w.town.silver = 100;
    for (let i = 0; i < HERO_RULES.maxBounties; i++) {
      w.bounties.push({ target: 'foe', targetId: 9000 + i, silver: 20 });
    }
    tapDen(w);
    expect(post(w)!.state).toBe('disabled');
    expect(strs(w)).toContain(FULL_LINE);
    playUi.closeSheet(w);
    settle(w);
    // A target already on the board can still be raised.
    w.bounties[0] = { target: 'lair', targetId: w.lairs[0]!.id, silver: 20 };
    tapDen(w);
    expect(post(w)!.state).toBe('primary');
  });

  it('a cleared lair says so and offers nothing', () => {
    const { world: w } = reign();
    const den = w.lairs[0]!;
    den.hp = 0;
    den.cleared = true;
    tapDen(w);
    expect(openId(w)).toBe(BOUNTY_ID);
    expect(ids(w)).toEqual(['close']);
    expect(strs(w)).toEqual(['Wolf Den', CLEARED_LINE]);
    expectFits(w);
  });

  it('a tap on a foe opens its card, before the plot under it', () => {
    const { world: w } = reign();
    w.town.silver = 40;
    // On open meadow: without the foe this tap would open the build drawer.
    const f = spawnFoe(w, 'wolf', 36, 190, 0)!;
    tapWalker(w, f);
    expect(openId(w)).toBe(BOUNTY_ID);
    expect(strs(w)).toEqual(expect.arrayContaining(['Wolf', '12/12']));
    tapItem(w, POST_ID);
    expect(w.bounties).toEqual([{ target: 'foe', targetId: f.id, silver: 20 }]);
  });

  it('a thegns bane doubles what the hero wants', () => {
    const { world: w } = reign();
    addHero(w, { level: 2 });
    w.town.favor.thegns = 10;
    tapDen(w);
    expect(strs(w)).toContain('Eadgyth wants 80.');
  });
});

describe('hero card', () => {
  it('a tap on a hero shows who it is, with no button but the close', () => {
    const { world: w } = reign();
    const h = addHero(w, { name: 'Wulfgar the Bold', kind: 'huscarl', level: 3, kills: 7 });
    tapWalker(w, h);
    expect(openId(w)).toBe(HERO_ID);
    expect(ids(w)).toEqual(['close']);
    const strs = drawn(w).texts.map((t) => t.str);
    expect(strs).toEqual([
      'Wulfgar the Bold',
      'HUSCARL  LEVEL 3  KILLS 7',
      '30/35',
      'Loafing between home and hall.',
    ]);
    expectFits(w);
    tap(w, 120, 60);
    settle(w);
    expect(openId(w)).toBeNull();
  });

  it('the fyrd have no level to show', () => {
    const { world: w } = reign();
    const h = addHero(w, { name: 'Fyrdman', kind: 'fyrd', kills: 0 });
    tapWalker(w, h);
    expect(drawn(w).texts.map((t) => t.str)).toContain('FYRDMAN  KILLS 0');
  });
});
