import { describe, expect, it } from 'vitest';
import '../../art';
import { SHIRES } from '../../content/shires';
import type { ScenePointer } from '../../engine/scene';
import { FONT_UI, glyphFor, measure } from '../../gfx/font';
import { SHIRE_IDS, type Errand } from '../../sim/types';
import type { World } from '../../sim/world';
import { SHEET_MAX_H } from '../../ui';
import { calendarModule } from '../calendar';
import { commandsModule } from '../commands';
import { currentErrand, errandsModule } from '../errands';
import { folkModule } from '../folk';
import { createGame, type Game } from '../game';
import { mootModule } from '../moot';
import { playUi, playuiModule } from '../playui';
import { rulesModule, startRun } from '../rules';
import { worksModule } from '../works';
import {
  CHARTER_ID,
  ERRAND_ID,
  ERRAND_OK_ID,
  ERRAND_TEXT,
  errandReward,
  errandUnlocks,
  SAY_W,
  sheetsModule,
  sheetsOf,
  wrapPx,
} from './index';

const DT = 1 / 60;
const MODULES = [
  commandsModule,
  calendarModule,
  worksModule,
  folkModule,
  mootModule,
  errandsModule,
  rulesModule,
  playuiModule,
  sheetsModule,
];

function reign(startT = 0): Game {
  const game = createGame({ seed: 'errand-sheet', shire: 'meadowham', modules: MODULES });
  startRun(game.world, startT);
  return game;
}

const pointer = (type: ScenePointer['type'], x: number, y: number): ScenePointer => ({
  type,
  id: 1,
  pointerType: 'touch',
  x,
  y,
});

function settle(w: World): void {
  for (let i = 0; i < 40; i++) playUi.update(w, DT);
}

function tapItem(w: World, id: string): void {
  const it = playUi.items(w).find((i) => i.id === id);
  if (!it) throw new Error(`no item "${id}"`);
  playUi.onPointer(w, pointer('down', it.x + it.w / 2, it.y + it.h / 2));
  playUi.onPointer(w, pointer('up', it.x + it.w / 2, it.y + it.h / 2));
}

const openId = (w: World): string | null => playUi.host(w).current?.id ?? null;

function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

describe('the errand sheet', () => {
  it('breaks a line at spaces to fit a width', () => {
    expect(wrapPx('a b', 1000)).toEqual(['a b']);
    const lines = wrapPx('Tap a patch of meadow, then pick a cot from the drawer.', 120);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(120);
    expect(lines.join(' ')).toBe('Tap a patch of meadow, then pick a cot from the drawer.');
    expect(wrapPx('', 100)).toEqual([]);
  });

  it('says what an errand pays and what it brings', () => {
    const e: Errand = {
      text: 'Raise a well',
      need: { building: { kind: 'well', count: 1 } },
      reward: { wood: 25 },
      renown: 30,
      unlocks: ['well', 'market'],
    };
    expect(errandReward(e)).toBe('+25 wood, +30 renown');
    expect(errandUnlocks(e)).toBe('Well, Market');
    const bare: Errand = { text: 'Have 40 folk', need: { folk: 40 } };
    expect(errandReward(bare)).toBe('');
    expect(errandUnlocks(bare)).toBe('');
  });

  it('opens when the first errand starts, after the charter, and RIGHT sends it away', () => {
    const game = reign();
    const w = game.world;
    expect(openId(w)).toBe(CHARTER_ID);
    playUi.closeSheet(w);
    settle(w);
    for (let i = 0; i < 3; i++) game.step(DT);
    expect(currentErrand(w)).not.toBeNull();
    expect(openId(w)).toBe(ERRAND_ID);
    settle(w);
    expect(playUi.modal(w)).toBe(true);
    expect(playUi.items(w).map((i) => i.id)).toContain(ERRAND_OK_ID);
    tapItem(w, ERRAND_OK_ID);
    settle(w);
    expect(openId(w)).toBeNull();
    // Told once: it does not come back while the same errand stands.
    for (let i = 0; i < 30; i++) game.step(DT);
    expect(openId(w)).toBeNull();
    expect(currentErrand(w)).not.toBeNull();
  });

  it('waits for another sheet to close', () => {
    const game = reign();
    const w = game.world;
    // The charter is still open: the errand starts under it and its sheet waits its turn.
    for (let i = 0; i < 3; i++) game.step(DT);
    expect(openId(w)).toBe(CHARTER_ID);
    playUi.closeSheet(w);
    settle(w);
    game.step(DT);
    expect(openId(w)).toBe(ERRAND_ID);
  });

  it('stays shut in a reign entered part-way', () => {
    const game = reign(3);
    const w = game.world;
    for (let i = 0; i < 120; i++) game.step(DT);
    expect(openId(w)).toBeNull();
  });

  it('fits every errand of every shire', () => {
    const game = reign(3);
    const w = game.world;
    const errand = sheetsOf(w)!.errand;
    let seen = 0;
    for (const id of SHIRE_IDS) {
      for (const e of SHIRES[id].errands ?? []) {
        seen++;
        errand.show(e);
        expect(errand.sheet.height, e.text).toBeLessThanOrEqual(SHEET_MAX_H);
        const say = e.say ? wrapPx(e.say, SAY_W) : [];
        expect(say.length, e.text).toBeLessThanOrEqual(2);
        const notes = [
          ERRAND_TEXT.unlocks + errandUnlocks(e),
          ERRAND_TEXT.reward + errandReward(e),
          ERRAND_TEXT.hold,
        ];
        for (const n of notes) {
          expect(drawable(n), n).toBe(true);
          expect(wrapPx(n, 216).length, n).toBeLessThanOrEqual(2);
        }
        expect(measure(e.text), e.text).toBeLessThanOrEqual(216 - 8);
      }
    }
    expect(seen).toBeGreaterThan(60);
    expect(drawable(ERRAND_TEXT.title + ERRAND_TEXT.ok)).toBe(true);
  });
});
