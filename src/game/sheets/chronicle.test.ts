import { beforeEach, describe, expect, it } from 'vitest';
import '../../art';
import { ERRANDS } from '../../content/errands';
import { HINT_IDS, HINTS } from '../../content/lines';
import { SHIRES } from '../../content/shires';
import { measure } from '../../gfx/font';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { getSave, hintSeen, markHint, useMemorySave } from '../../meta';
import type { Hero, ShireId } from '../../sim/types';
import { placeBuilding, type World } from '../../sim/world';
import { errandsModule } from '../errands';
import { createGame, type Game } from '../game';
import { playUi, playuiModule } from '../playui';
import {
  COUNSEL_W,
  counselLines,
  createStrip,
  dropHints,
  drawStrip,
  FYRD_NAME,
  HINT_PREFIX,
  HINT_SECONDS,
  MIN_SECONDS,
  PARTY_GAP,
  plainName,
  pushLine,
  QUEUE_MAX,
  REPEAT,
  sheetsModule,
  sheetsOf,
  SHOW_SECONDS,
  STRIP_TEXT_W,
  stripOf,
  tickStrip,
} from './index';

const DT = 1 / 60;

beforeEach(() => useMemorySave());

describe('the strip', () => {
  it('shows a line at once and drops it after six seconds', () => {
    const s = createStrip();
    pushLine(s, 'Spring, year 1.', 'plain');
    expect(s.cur?.text).toBe('Spring, year 1.');
    tickStrip(s, SHOW_SECONDS - 0.1);
    expect(s.cur).not.toBeNull();
    tickStrip(s, 0.2);
    expect(s.cur).toBeNull();
  });

  it('a line that has had its 1.5 s gives way at once; sooner, the new one waits', () => {
    const s = createStrip();
    pushLine(s, 'a', 'plain');
    tickStrip(s, MIN_SECONDS + 0.1);
    pushLine(s, 'b', 'good');
    expect(s.cur?.text).toBe('b');
    tickStrip(s, 0.5);
    pushLine(s, 'c', 'bad');
    expect(s.cur?.text).toBe('b');
    expect(s.queue.map((l) => l.text)).toEqual(['c']);
    tickStrip(s, MIN_SECONDS - 0.5 + 0.01);
    expect(s.cur?.text).toBe('c');
    expect(s.queue).toEqual([]);
  });

  it('queues at most three and drops the oldest; each queued line gets its turn', () => {
    const s = createStrip();
    pushLine(s, 'now', 'plain');
    for (const t of ['1', '2', '3', '4', '5']) pushLine(s, t, 'plain');
    expect(s.queue).toHaveLength(QUEUE_MAX);
    expect(s.queue.map((l) => l.text)).toEqual(['3', '4', '5']);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      tickStrip(s, MIN_SECONDS);
      seen.push(s.cur!.text);
    }
    expect(seen).toEqual(['3', '4', '5', '5']);
    tickStrip(s, SHOW_SECONDS);
    expect(s.cur).toBeNull();
  });

  it('a hint holds the strip for six seconds', () => {
    const s = createStrip();
    pushLine(s, 'WUFFA: Tap a patch of meadow.', 'plain', true);
    tickStrip(s, 3);
    pushLine(s, 'Tithe: 4 silver.', 'good');
    expect(s.cur?.hint).toBe(true);
    tickStrip(s, HINT_SECONDS - 3 - 0.1);
    expect(s.cur?.hint).toBe(true);
    tickStrip(s, 0.2);
    expect(s.cur?.text).toBe('Tithe: 4 silver.');
  });

  it('draws inside the strip: the longest lines, and one too long in the small font', () => {
    const calls: { str: string; x: number; y: number; font: string }[] = [];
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
      text: (str: string, x: number, y: number, o?: TextOpts) =>
        void calls.push({ str, x, y, font: o?.font ?? 'ui' }),
    } satisfies Renderer;
    const lines = [
      'Eadwulf learned something. Level 3.',
      'Promise broken. The monks pray at you.',
      'Promise broken. The monks pray at you, at length.',
      ...HINT_IDS.map((id) => HINT_PREFIX + HINTS[id]),
    ];
    for (const text of lines) {
      const s = createStrip();
      pushLine(s, text, 'bad', text.startsWith(HINT_PREFIX));
      calls.length = 0;
      drawStrip(r, s);
      const c = calls[0]!;
      expect(c.x + measure(text, c.font as 'ui' | 'small'), text).toBeLessThanOrEqual(238);
      expect(c.y).toBeGreaterThanOrEqual(319);
      expect(c.y + 8).toBeLessThanOrEqual(334);
      expect(c.font).toBe(
        measure(text) <= STRIP_TEXT_W || text.startsWith(HINT_PREFIX) ? 'ui' : 'small',
      );
    }
    // Every hint reads in the main font.
    for (const id of HINT_IDS) expect(measure(HINT_PREFIX + HINTS[id])).toBeLessThanOrEqual(230);
  });
});

function reign(shire: ShireId = 'meadowham'): { game: Game; w: World; lines: string[] } {
  const game = createGame({ seed: 'chron', shire, modules: [playuiModule, sheetsModule] });
  const w = game.world;
  const lines: string[] = [];
  w.events.on('chronicle', (e) => lines.push(e.text));
  return { game, w, lines };
}

function hero(w: World, name: string, kind: Hero['kind'] = 'huscarl'): Hero {
  const h = w.heroes.spawn()!;
  h.id = w.nextId();
  h.kind = kind;
  h.name = name;
  h.level = 3;
  return h;
}

describe('the chronicle', () => {
  it('announces a party once, however many foes are in it', () => {
    const { game, w, lines } = reign();
    for (let i = 0; i < 3; i++)
      w.events.emit('foeSpawned', { id: i + 1, kind: 'wolf', x: 0, y: 0 });
    expect(lines).toEqual([]);
    game.step(DT);
    expect(lines).toHaveLength(1);
    // A straggler a second later belongs to the same party.
    w.run.time += 1;
    w.events.emit('foeSpawned', { id: 4, kind: 'wolf', x: 0, y: 0 });
    game.step(DT);
    expect(lines).toHaveLength(1);
    // A different kind is its own party; so are wolves well after the last.
    w.events.emit('foeSpawned', { id: 5, kind: 'raider', x: 0, y: 0 });
    w.run.time += PARTY_GAP;
    w.events.emit('foeSpawned', { id: 6, kind: 'wolf', x: 0, y: 0 });
    game.step(DT);
    expect(lines).toHaveLength(3);
  });

  it('a shire’s own form of its terror is announced and mourned by its own name', () => {
    const { game, w, lines } = reign('holloway');
    w.events.emit('terrorArrived', { id: 9, kind: 'greyback' });
    game.step(DT);
    expect(lines).toEqual(["Greyback's Dam is out of the wood!"]);
    const h = hero(w, 'Hild the Bold');
    w.events.emit('terrorSlain', { kind: 'greyback', byHero: h.id });
    game.step(DT);
    expect(lines[1]).toBe('Hild slew the old she-wolf.');
  });

  it('a terror is announced by name, and its pack is not also plain wolves', () => {
    const { game, w, lines } = reign();
    for (let i = 0; i < 6; i++)
      w.events.emit('foeSpawned', { id: i + 1, kind: 'wolf', x: 0, y: 0 });
    w.events.emit('foeSpawned', { id: 9, kind: 'greyback', x: 0, y: 0 });
    w.events.emit('terrorArrived', { id: 9, kind: 'greyback' });
    game.step(DT);
    expect(lines).toEqual(['Greyback is out of the forest!']);
    w.run.time += 20;
    w.events.emit('foeSpawned', { id: 10, kind: 'wolf', x: 0, y: 0 });
    w.events.emit('foeFled', { id: 10, kind: 'wolf', loot: 0 });
    game.step(DT);
    expect(lines).toHaveLength(1);
    const h = hero(w, 'Hild the Bold');
    w.events.emit('foeDied', { id: 9, kind: 'greyback', x: 0, y: 0, byHero: h.id, xp: 10 });
    w.events.emit('terrorSlain', { kind: 'greyback', byHero: h.id });
    expect(lines).toEqual(['Greyback is out of the forest!', 'Greyback is a rug. Hild did it.']);
  });

  it('tells deeds with short names; the watch and the fyrd get theirs', () => {
    const { w, lines } = reign();
    const hild = hero(w, 'Hild the Bold');
    const fyrd = hero(w, 'Fyrdman', 'fyrd');
    w.events.emit('foeDied', { id: 1, kind: 'ettin', x: 0, y: 0, byHero: hild.id, xp: 5 });
    w.events.emit('foeDied', { id: 2, kind: 'wolf', x: 0, y: 0, byHero: 0, xp: 1 });
    w.events.emit('foeDied', { id: 3, kind: 'wolf', x: 0, y: 0, byHero: fyrd.id, xp: 1 });
    expect(lines[0]).toMatch(/^Hild (slew|cut down|saw to) an ettin\.$/);
    expect(lines[1]).toMatch(/^The watch (slew|cut down|saw to) a wolf\.$/);
    expect(lines[2]?.startsWith(FYRD_NAME)).toBe(true);
    // The same hero's next kill inside the gap is not told again.
    w.events.emit('foeDied', { id: 4, kind: 'wolf', x: 0, y: 0, byHero: hild.id, xp: 1 });
    expect(lines).toHaveLength(3);
    w.run.time += REPEAT.slew;
    w.events.emit('foeDied', { id: 5, kind: 'wolf', x: 0, y: 0, byHero: hild.id, xp: 1 });
    expect(lines).toHaveLength(4);

    lines.length = 0;
    w.events.emit('heroDied', { id: 7, kind: 'hunter', name: 'Eadgyth the Sharp', x: 0, y: 0 });
    w.events.emit('lairCleared', { id: 1, kind: 'den', tx: 0, ty: 0, byHero: hild.id });
    expect(lines[0]).toMatch(/^Eadgyth /);
    expect(lines[1]).toBe('Hild cleared the wolf den.');
    expect(plainName('Hild')).toBe('Hild');
  });

  it('seasons, tithes, dooms, houses, harm and leavings each get a line; repeats are held back', () => {
    const { w, lines } = reign();
    w.events.emit('seasonChanged', { year: 2, season: 3 });
    expect(lines.pop()).toMatch(/^Winter, year 2\./);
    w.events.emit('tithePaid', { silver: 14 });
    expect(lines.pop()).toMatch(/14 silver\.$/);
    w.events.emit('doomProclaimed', { id: 'feast' });
    expect(lines.pop()).toMatch(/[Ff]east/);
    w.events.emit('houseChanged', { id: 1, tx: 0, ty: 0, from: 1, to: 2 });
    w.events.emit('houseChanged', { id: 2, tx: 0, ty: 0, from: 1, to: 2 });
    w.events.emit('houseChanged', { id: 3, tx: 0, ty: 0, from: 3, to: 2 });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/croft/i);
    expect(lines[1]).toMatch(/longhouse/i);
    lines.length = 0;
    for (let i = 0; i < 3; i++) {
      w.events.emit('foeStruck', { kind: 'wolf', tx: 0, ty: 0, what: 'steal' });
      w.events.emit('folkLeft', { count: 1, cause: 'hunger' });
    }
    w.events.emit('foeStruck', { kind: 'wight', tx: 0, ty: 0, what: 'haunt' });
    expect(lines).toHaveLength(3);
    w.run.time += REPEAT.struck;
    w.events.emit('foeStruck', { kind: 'wolf', tx: 0, ty: 0, what: 'steal' });
    expect(lines).toHaveLength(4);
  });

  it('leaves the lines other modules tell to them', () => {
    const { w, lines } = reign();
    w.events.emit('almsArrived', { food: 30 });
    w.events.emit('promiseJudged', { id: 'monks_minster', faction: 'monks', kept: true });
    w.events.emit('heroArrived', { id: 1, kind: 'hunter', name: 'Eadgyth' });
    w.events.emit('heroLeveled', { id: 1, kind: 'hunter', name: 'Eadgyth', level: 2 });
    w.events.emit('bountyPaid', { heroId: 1, name: 'Eadgyth', silver: 20 });
    w.events.emit('charterGoalMet', { index: 0 });
    w.events.emit('folkArrived', { count: 1 });
    expect(lines).toEqual([]);
  });

  it('every line it can say fits the strip', () => {
    const { game, w, lines } = reign();
    const h = hero(w, 'Burghild the Unready');
    for (let n = 0; n < 40; n++) {
      w.run.time += 30;
      for (const kind of ['wolf', 'wight', 'raider', 'ettin'] as const) {
        w.events.emit('foeSpawned', { id: 1, kind, x: 0, y: 0 });
        w.events.emit('foeFled', { id: 1, kind, loot: 0 });
        w.events.emit('foeDied', { id: 1, kind, x: 0, y: 0, byHero: h.id, xp: 1 });
        w.run.time += 30;
      }
      for (const what of ['steal', 'haunt', 'loot', 'smash'] as const) {
        w.events.emit('foeStruck', { kind: 'wolf', tx: 0, ty: 0, what });
      }
      for (const cause of ['mood', 'hunger', 'slain'] as const) {
        w.events.emit('folkLeft', { count: 1, cause });
      }
      for (const id of ['feast', 'fyrd', 'geld', 'tithe'] as const) {
        w.events.emit('doomProclaimed', { id });
      }
      for (const kind of ['den', 'barrow', 'cave'] as const) {
        w.events.emit('lairCleared', { id: 1, kind, tx: 0, ty: 0, byHero: h.id });
      }
      for (const season of [0, 1, 2, 3] as const)
        w.events.emit('seasonChanged', { year: 5, season });
      w.events.emit('heroDied', { id: 1, kind: 'huscarl', name: h.name, x: 0, y: 0 });
      w.events.emit('tithePaid', { silver: 288 });
      w.events.emit('houseChanged', { id: 1, tx: 0, ty: 0, from: 1, to: 2 });
      w.events.emit('houseChanged', { id: 1, tx: 0, ty: 0, from: 2, to: 3 });
      w.events.emit('houseChanged', { id: 1, tx: 0, ty: 0, from: 3, to: 2 });
      w.events.emit('houseChanged', { id: 1, tx: 0, ty: 0, from: 2, to: 1 });
      game.step(DT);
    }
    expect(new Set(lines).size).toBeGreaterThan(40);
    for (const l of lines) expect(measure(l), l).toBeLessThanOrEqual(STRIP_TEXT_W);
  });

  it('the strip listens to every chronicle line, whoever says it', () => {
    const { w } = reign();
    w.events.emit('chronicle', { text: 'A grain cart from the abbey. No note.', tone: 'good' });
    expect(stripOf(w)?.cur).toMatchObject({ tone: 'good', hint: false });
  });
});

describe('counsel and the errand in hand', () => {
  const SAY = ERRANDS.meadowham[0]!.say as string;
  const TEXT = ERRANDS.meadowham[0]!.text;

  /** A reign with the errands running (no calendar: the tutorial's first step waits). */
  function errandReign(shire: ShireId = 'meadowham'): { game: Game; w: World } {
    const game = createGame({
      seed: 'counsel',
      shire,
      modules: [errandsModule, playuiModule, sheetsModule],
    });
    return { game, w: game.world };
  }

  function run(game: Game, seconds: number): void {
    for (let i = 0; i < Math.round(seconds * 60); i++) game.step(DT);
  }

  /** What the strip writes when the game is drawn. */
  function drawn(game: Game): { str: string; x: number }[] {
    const calls: { str: string; x: number; y: number }[] = [];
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
      text: (str: string, x: number, y: number) => void calls.push({ str, x, y }),
    } satisfies Renderer;
    const layer = sheetsModule.layers!.find((l) => l.name === 'chronicle')!;
    layer.draw(game.world, r, 0);
    return calls.map(({ str, x }) => ({ str, x }));
  }

  it('a short word is one showing; a long one is two, each fitting the main font', () => {
    expect(counselLines('Folk need beds.')).toEqual([`${HINT_PREFIX}Folk need beds.`]);
    let split = 0;
    for (const chain of Object.values(ERRANDS)) {
      for (const e of chain) {
        const lines = counselLines(e.say as string);
        expect(lines.length).toBeLessThanOrEqual(2);
        expect(lines.join(' ')).toBe(HINT_PREFIX + e.say);
        for (const l of lines) expect(measure(l), l).toBeLessThanOrEqual(COUNSEL_W);
        if (lines.length === 2) split++;
      }
    }
    expect(split).toBeGreaterThan(0);
    // Nowhere to break: said whole (the strip drops to the small font).
    const word = 'W'.repeat(60);
    expect(counselLines(word)).toEqual([HINT_PREFIX + word]);
  });

  it('Wuffa says the errand’s word as it starts, then the strip shows the errand', () => {
    const { game, w } = errandReign();
    const strip = stripOf(w)!;
    const lines = counselLines(SAY);
    expect(lines).toHaveLength(2);
    game.step(DT);
    expect(strip.cur).toMatchObject({ text: lines[0], hint: true, tone: 'plain' });
    expect(drawn(game)).toEqual([{ str: lines[0], x: 6 }]);
    run(game, HINT_SECONDS + 0.1);
    expect(strip.cur).toMatchObject({ text: lines[1], hint: true });
    run(game, HINT_SECONDS + 0.1);
    expect(strip.cur).toBeNull();
    // Nothing to say: the errand, in ink, where a chronicle line would be.
    expect(drawn(game)).toEqual([{ str: TEXT, x: 15 }]);
    // A chronicle line takes the strip over and gives it back.
    w.events.emit('chronicle', { text: 'Tithe: 4 silver.', tone: 'good' });
    expect(drawn(game)).toEqual([{ str: 'Tithe: 4 silver.', x: 15 }]);
    run(game, SHOW_SECONDS + 0.1);
    expect(drawn(game)).toEqual([{ str: TEXT, x: 15 }]);
  });

  it('an errand done cuts Wuffa short: "Done" has the strip, then nothing until the next', () => {
    const { game, w } = errandReign();
    const strip = stripOf(w)!;
    game.step(DT);
    expect(strip.cur?.hint).toBe(true);
    expect(strip.queue).toHaveLength(1);
    placeBuilding(w, 'cot', 1, 6);
    run(game, 0.5);
    expect(strip.cur).toMatchObject({ text: `Done: ${TEXT}`, tone: 'good', hint: false });
    expect(strip.queue).toEqual([]);
    run(game, SHOW_SECONDS + 0.1);
    // No calendar in this game, so no day passes and no errand follows.
    expect(w.errand.index).toBe(-1);
    expect(drawn(game)).toEqual([]);
  });

  it('dropHints keeps the chronicle lines that were waiting', () => {
    const s = createStrip();
    pushLine(s, 'WUFFA: one', 'plain', true);
    pushLine(s, 'WUFFA: two', 'plain', true);
    pushLine(s, 'Wolves at the forest edge!', 'bad');
    pushLine(s, 'Tithe: 4 silver.', 'good');
    dropHints(s);
    expect(s.cur).toMatchObject({ text: 'Wolves at the forest edge!', hint: false });
    expect(s.age).toBe(0);
    expect(s.queue.map((l) => l.text)).toEqual(['Tithe: 4 silver.']);
    dropHints(s);
    expect(s.cur?.text).toBe('Wolves at the forest edge!');
  });

  it('a land without errands has no counsel and a bare strip', () => {
    const game = createGame({
      seed: 'counsel',
      shireDef: { ...SHIRES.meadowham, errands: undefined },
      modules: [errandsModule, playuiModule, sheetsModule],
    });
    run(game, 2);
    expect(stripOf(game.world)?.cur).toBeNull();
    expect(drawn(game)).toEqual([]);
  });

  it('the errand is hidden with the strip while a sheet covers it, and when the reign is over', () => {
    const { game, w } = errandReign();
    run(game, 2 * HINT_SECONDS + 0.5);
    expect(drawn(game)).toEqual([{ str: TEXT, x: 15 }]);
    const set = sheetsOf(w)!;
    set.charter.refresh(true);
    playUi.openSheet(w, set.charter.sheet);
    for (let i = 0; i < 40; i++) playUi.update(w, DT);
    expect(drawn(game)).toEqual([]);
    playUi.closeSheet(w);
    for (let i = 0; i < 40; i++) playUi.update(w, DT);
    expect(drawn(game)).toEqual([{ str: TEXT, x: 15 }]);
    w.phase = 'over';
    expect(drawn(game)).toEqual([]);
  });

  it('the save still keeps the 1.0 hints it has seen', () => {
    markHint('hint_tap');
    expect(hintSeen('hint_tap')).toBe(true);
    expect(getSave().progress.hints).toEqual(['hint_tap']);
  });
});
