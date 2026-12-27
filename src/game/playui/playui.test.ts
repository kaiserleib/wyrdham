import { describe, expect, it } from 'vitest';
import type { ScenePointer } from '../../engine/scene';
import type { Renderer } from '../../gfx/renderer';
import { tileIndex } from '../../sim/grid';
import type { Command } from '../../sim/types';
import { createWorld, placeBuilding, type World } from '../../sim/world';
import type { Sheet } from '../../ui';
import { skipErrands } from '../errands';
import { viewOf } from '../view';
import { playUi, playUiLayout, playuiModule, slideFor, TAP_SLOP } from './index';
import { PAUSE_HIT_CSS } from './layout';

const pointer = (type: ScenePointer['type'], x: number, y: number, id = 1): ScenePointer => ({
  type,
  id,
  pointerType: 'touch',
  x,
  y,
});

function tap(w: World, x: number, y: number): void {
  playUi.onPointer(w, pointer('down', x, y));
  playUi.onPointer(w, pointer('up', x, y));
}

function tapPlot(w: World, tx: number, ty: number): void {
  const p = playUi.plotPoint(w, tileIndex(tx, ty));
  tap(w, p.x, p.y);
}

function tapItem(w: World, id: string): void {
  const it = playUi.items(w).find((i) => i.id === id);
  if (!it) throw new Error(`no item "${id}"`);
  tap(w, it.x + it.w / 2, it.y + it.h / 2);
}

/** Lets every slide finish. */
function settle(w: World): void {
  for (let i = 0; i < 40; i++) playUi.update(w, 1 / 60);
}

/** Meadowham with its whole drawer (the errands stage most of it). */
function openWorld(): World {
  const w = createWorld();
  skipErrands(w);
  return w;
}

const ids = (w: World): string[] => playUi.items(w).map((i) => i.id);
const builds = (w: World): Command[] => w.commands.filter((c) => c.type === 'build');

// Meadowham: (1, 6) is open meadow away from water and forest; (0, 0) is forest; the
// hall stands on (3..4, 5..6).
const MEADOW = [1, 6] as const;

describe('play UI: pause, bars, speed', () => {
  it('a press on the pause button asks for a pause; elsewhere and on release it does not', () => {
    const w = createWorld();
    let asked = 0;
    w.events.on('pauseRequested', () => asked++);
    const p = playUi.pausePoint();
    playUi.onPointer(w, pointer('down', 120, 10));
    playUi.onPointer(w, pointer('up', p.x, p.y));
    expect(asked).toBe(0);
    playUi.onPointer(w, pointer('down', p.x, p.y));
    expect(asked).toBe(1);
  });

  it('the pause target is at least 44 CSS px and inside the buffer', () => {
    const l = playUiLayout();
    const p = playUi.pausePoint();
    expect(l.pauseHit.w).toBeGreaterThanOrEqual(Math.floor(PAUSE_HIT_CSS * 0.62));
    expect(p.x).toBeLessThan(l.width);
    expect(p.y).toBeGreaterThan(0);
  });

  it('SPEED toggles between 1x and 2x, by tap and by F', () => {
    const w = createWorld();
    expect(playUi.speed(w)).toBe(1);
    tapItem(w, 'speed');
    expect(playUi.speed(w)).toBe(2);
    playUi.onKey(w, 'KeyF');
    expect(playUi.speed(w)).toBe(1);
    expect(playUi.modal(w)).toBe(false);
  });

  it('a bar press that slides off the button does nothing', () => {
    const w = createWorld();
    const it = playUi.items(w).find((i) => i.id === 'speed')!;
    playUi.onPointer(w, pointer('down', it.x + 5, it.y + 5));
    playUi.onPointer(w, pointer('up', it.x + 5, it.y - 40));
    expect(playUi.speed(w)).toBe(1);
  });

  it('DOOMS and CHARTER say SOON until an action is registered, then call it', () => {
    const w = createWorld();
    const toasts: string[] = [];
    w.events.on('toast', (e) => toasts.push(e.text));
    tapItem(w, 'dooms');
    playUi.onKey(w, 'KeyC');
    expect(toasts).toEqual(['SOON', 'SOON']);
    const called: string[] = [];
    playUi.registerBarAction('dooms', () => called.push('dooms'));
    playUi.registerBarAction('charter', () => called.push('charter'));
    tapItem(w, 'charter');
    playUi.onKey(w, 'KeyD');
    expect(called).toEqual(['charter', 'dooms']);
    playUi.registerBarAction('dooms', null);
    playUi.registerBarAction('charter', null);
  });

  it('with no sheet, items() lists the bar buttons and pause', () => {
    const w = createWorld();
    expect(ids(w)).toEqual(['dooms', 'speed', 'charter', 'pause']);
    const speed = playUi.items(w)[1]!;
    expect([speed.x, speed.y, speed.w, speed.h]).toEqual([83, 342, 74, 52]);
  });

  it('draws the stores floored, restores the renderer, and flashes on a cost rejection', () => {
    const w = createWorld();
    playuiModule.init?.(w);
    w.town.food = 12.9;
    const texts: { s: string; color: string | undefined }[] = [];
    const sprites: string[] = [];
    const r = {
      width: 240,
      height: 400,
      offsetY: 0,
      shakeX: 3,
      shakeY: 0,
      sprite: (id: string) => void sprites.push(id),
      rect: () => {},
      text: (s: string, _x: number, _y: number, o?: { color?: string }) =>
        void texts.push({ s, color: o?.color }),
      circle: () => {},
    } as unknown as Renderer;
    const layers = playuiModule.layers ?? [];
    const drawAll = (): void => {
      texts.length = 0;
      for (const l of layers) l.draw(w, r, 1);
    };
    drawAll();
    const said = texts.map((t) => t.s);
    expect(said).toContain('12');
    expect(said).toContain(`${w.town.folk}/${w.town.beds}`);
    expect(said).toContain('YEAR 1');
    expect(said).toEqual(expect.arrayContaining(['DOOMS', 'SPEED 1X', 'CHARTER']));
    expect(sprites).toEqual(expect.arrayContaining(['icon_food', 'icon_pause', 'ui_shield']));
    expect(r.shakeX).toBe(3);
    expect(r.offsetY).toBe(0);

    const colorOf = (s: string): string | undefined => texts.find((t) => t.s === s)?.color;
    const wood = String(w.town.wood);
    const ink = colorOf(wood);
    w.events.emit('commandRejected', { reason: 'cost', tx: 1, ty: 1 });
    drawAll();
    expect(colorOf(wood)).not.toBe(ink);
    for (let i = 0; i < 31; i++) playUi.update(w, 1 / 60);
    drawAll();
    expect(colorOf(wood)).toBe(ink);
  });
});

describe('play UI: plots and the build drawer', () => {
  it('a tap on meadow selects the plot and opens the drawer; the sim stops', () => {
    const w = openWorld();
    const sounds: string[] = [];
    w.events.on('sfx', (e) => sounds.push(e.id));
    tapPlot(w, ...MEADOW);
    expect(viewOf(w).selected).toBe(tileIndex(...MEADOW));
    expect(playUi.host(w).current?.id).toBe('drawer');
    expect(playUi.modal(w)).toBe(true);
    expect(sounds).toEqual(['tap_plot', 'sheet_open']);
    expect(ids(w)).toEqual([
      'cot',
      'farm',
      'fisher',
      'woodcutter',
      'well',
      'alehouse',
      'market',
      'hide',
      'raise',
      'close',
    ]);
  });

  // iOS gives touches signed 32-bit ids, and a run of them can be below zero.
  it.each([-690324876, -2, -1, 0])('any pointer id is a finger: %i', (id) => {
    const w = openWorld();
    const press = (type: ScenePointer['type'], x: number, y: number): void =>
      playUi.onPointer(w, pointer(type, x, y, id));
    const plot = playUi.plotPoint(w, tileIndex(...MEADOW));
    press('down', plot.x, plot.y);
    press('up', plot.x, plot.y);
    expect(viewOf(w).selected).toBe(tileIndex(...MEADOW));
    expect(playUi.host(w).current?.id).toBe('drawer');

    // The press that closes the sheet is still swallowed whole, and the next one is not.
    press('down', plot.x, 40);
    press('up', plot.x, 40);
    expect(playUi.host(w).current).toBeNull();
    expect(viewOf(w).selected).toBe(-1);
    settle(w);
    const speed = playUi.items(w).find((i) => i.id === 'speed')!;
    press('down', speed.x + 5, speed.y + 5);
    press('up', speed.x + 5, speed.y + 5);
    expect(playUi.speed(w)).toBe(2);

    // A slip and a cancelled press still select nothing.
    press('down', plot.x, plot.y);
    press('move', plot.x + TAP_SLOP + 2, plot.y);
    press('up', plot.x, plot.y);
    press('down', plot.x, plot.y);
    press('cancel', plot.x, plot.y);
    press('up', plot.x, plot.y);
    expect(playUi.host(w).current).toBeNull();
  });

  it('a press that slips more than the slop selects nothing', () => {
    const w = createWorld();
    const p = playUi.plotPoint(w, tileIndex(...MEADOW));
    playUi.onPointer(w, pointer('down', p.x, p.y));
    playUi.onPointer(w, pointer('move', p.x + TAP_SLOP + 1, p.y));
    playUi.onPointer(w, pointer('up', p.x, p.y));
    expect(viewOf(w).selected).toBe(-1);
    expect(playUi.host(w).current).toBeNull();
  });

  it('picking a kind sets the preview; RAISE issues one build there and closes', () => {
    const w = openWorld();
    tapPlot(w, ...MEADOW);
    expect(viewOf(w).preview).toBeNull();
    expect(playUi.drawer(w).picked).toBeNull();
    tapItem(w, 'well');
    expect(viewOf(w).preview).toBe('well');
    tapItem(w, 'cot');
    expect(viewOf(w).preview).toBe('cot');
    expect(w.commands).toEqual([]);
    settle(w);
    tapItem(w, 'raise');
    expect(w.commands).toEqual([{ type: 'build', kind: 'cot', tx: MEADOW[0], ty: MEADOW[1] }]);
    expect(playUi.host(w).current).toBeNull();
    expect(viewOf(w).selected).toBe(-1);
    expect(viewOf(w).preview).toBeNull();
    // Still modal while the sheet drops away, then the clock runs again.
    expect(playUi.modal(w)).toBe(true);
    settle(w);
    expect(playUi.modal(w)).toBe(false);
  });

  it('the last kind picked is on the card next time', () => {
    const w = createWorld();
    tapPlot(w, ...MEADOW);
    tapItem(w, 'farm');
    tapItem(w, 'close');
    tapPlot(w, 2, 8);
    expect(playUi.drawer(w).picked).toBe('farm');
    expect(viewOf(w).preview).toBe('farm');
    tapItem(w, 'raise');
    expect(builds(w)).toEqual([{ type: 'build', kind: 'farm', tx: 2, ty: 8 }]);
  });

  it('a kind that can not go here is dimmed, says why, and RAISE is off', () => {
    const w = openWorld();
    tapPlot(w, ...MEADOW);
    const sheet = playUi.host(w).current as Sheet;
    const btn = (id: string) => sheet.buttons.find((b) => b.id === id)!;
    expect(btn('fisher').dim).toBe(true);
    expect(btn('cot').dim).toBe(false);
    tapItem(w, 'fisher');
    expect(playUi.drawer(w).reason).toBe('Needs water beside it');
    expect(btn('raise').state).toBe('disabled');
    tapItem(w, 'raise');
    expect(w.commands).toEqual([]);
    expect(playUi.host(w).current?.id).toBe('drawer');
    tapItem(w, 'cot');
    expect(playUi.drawer(w).reason).toBe('');
    expect(btn('raise').state).toBe('primary');
  });

  it('a kind the stores can not pay for names the store and flashes its number', () => {
    const w = openWorld();
    w.town.silver = 0;
    tapPlot(w, ...MEADOW);
    tapItem(w, 'well');
    expect(playUi.drawer(w).reason).toBe('Not enough silver');
    expect(playUi.flashing(w).silver).toBeGreaterThan(0);
    expect(playUi.flashing(w).wood).toBe(0);
  });

  it('a tap outside closes the sheet, clears the selection and selects nothing new', () => {
    const w = createWorld();
    tapPlot(w, ...MEADOW);
    tapItem(w, 'cot');
    tapPlot(w, 8, 1);
    expect(playUi.host(w).current).toBeNull();
    expect(viewOf(w).selected).toBe(-1);
    expect(viewOf(w).preview).toBeNull();
    expect(w.commands).toEqual([]);
  });

  it('land that can not be built on only gets the cursor and a line', () => {
    const w = createWorld();
    const toasts: string[] = [];
    w.events.on('toast', (e) => toasts.push(e.text));
    tapPlot(w, 0, 0);
    expect(viewOf(w).selected).toBe(tileIndex(0, 0));
    expect(playUi.host(w).current).toBeNull();
    expect(toasts).toEqual(['Forest. Woodcutters want it near.']);
  });

  it('a registered plot handler takes the tap first, with the tapped point', () => {
    const w = createWorld();
    const seen: number[][] = [];
    const off = playUi.registerPlotHandler((_w, tile, x, y) => {
      seen.push([tile, x, y]);
      return true;
    });
    tapPlot(w, ...MEADOW);
    off();
    expect(seen).toEqual([[tileIndex(...MEADOW), 36, 186]]);
    expect(viewOf(w).selected).toBe(tileIndex(...MEADOW));
    expect(playUi.host(w).current).toBeNull();
    tapPlot(w, ...MEADOW);
    expect(playUi.host(w).current?.id).toBe('drawer');
  });
});

describe('play UI: the building card', () => {
  it('RAZE asks once, and the second tap issues the raze', () => {
    const w = createWorld();
    placeBuilding(w, 'cot', ...MEADOW);
    tapPlot(w, ...MEADOW);
    expect(playUi.host(w).current?.id).toBe('building');
    expect(viewOf(w).preview).toBe('cot');
    expect(ids(w)).toEqual(['raze', 'close']);
    tapItem(w, 'raze');
    expect(w.commands).toEqual([]);
    expect(playUi.card(w).asking).toBe(true);
    expect(playUi.host(w).current?.buttons[0]?.state).toBe('danger');
    tapItem(w, 'raze');
    expect(w.commands).toEqual([{ type: 'raze', tx: MEADOW[0], ty: MEADOW[1] }]);
    expect(playUi.host(w).current).toBeNull();
  });

  it('opening the card again forgets the question; the hall has no RAZE', () => {
    const w = createWorld();
    placeBuilding(w, 'cot', ...MEADOW);
    tapPlot(w, ...MEADOW);
    tapItem(w, 'raze');
    tapItem(w, 'close');
    tapPlot(w, ...MEADOW);
    expect(playUi.card(w).asking).toBe(false);
    tapItem(w, 'close');
    tapPlot(w, 4, 6);
    expect(playUi.host(w).current?.id).toBe('building');
    expect(ids(w)).toEqual(['close']);
  });
});

describe('play UI: the map slide', () => {
  it('is the amount that puts the row 12 px above the sheet, and 0 when it is clear', () => {
    // A 172 px drawer's top edge is at y 228.
    expect(slideFor(0, 172)).toBe(0);
    expect(slideFor(6, 172)).toBe(0);
    expect(slideFor(7, 172)).toBe(6);
    expect(slideFor(11, 172)).toBe(102);
    expect(slideFor(11, 210)).toBe(140);
  });

  it('eases there when a sheet opens and back when it closes', () => {
    const w = createWorld();
    tapPlot(w, 4, 11);
    const h = (playUi.host(w).current as Sheet).height;
    playUi.update(w, 1 / 60);
    const first = viewOf(w).slideY;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(slideFor(11, h));
    settle(w);
    expect(viewOf(w).slideY).toBe(slideFor(11, h));
    // The plot is drawn that much higher, and a tap there still means that plot.
    expect(playUi.plotPoint(w, tileIndex(4, 11)).y).toBe(30 + 11 * 24 + 12 - slideFor(11, h));
    tapItem(w, 'close');
    settle(w);
    expect(viewOf(w).slideY).toBe(0);
  });

  it('does not move for a plot in the top or the middle rows', () => {
    const w = createWorld();
    tapPlot(w, 5, 0);
    settle(w);
    expect(viewOf(w).slideY).toBe(0);
    tapItem(w, 'close');
    tapPlot(w, ...MEADOW);
    settle(w);
    expect(viewOf(w).slideY).toBe(0);
  });

  it('the slide layers shift the renderer and put it back', () => {
    const w = createWorld();
    tapPlot(w, 4, 11);
    settle(w);
    const r = { offsetY: 60 } as unknown as Renderer;
    const [down, up] = playuiModule.layers ?? [];
    (r as unknown as { rect(): void }).rect = () => {};
    down?.draw(w, r, 1);
    expect(r.offsetY).toBe(60 - viewOf(w).slideY);
    up?.draw(w, r, 1);
    expect(r.offsetY).toBe(60);
  });
});

describe('play UI: keys', () => {
  it('builds a cot without the pointer', () => {
    const w = createWorld();
    // From the hall (3, 5): two plots left.
    playUi.onUi(w, { kind: 'nav', dx: -1, dy: 0 });
    playUi.onUi(w, { kind: 'nav', dx: -1, dy: 0 });
    expect(viewOf(w).selected).toBe(tileIndex(1, 5));
    playUi.onUi(w, { kind: 'confirm' });
    expect(playUi.host(w).current?.id).toBe('drawer');
    expect(playUi.host(w).focusId).toBe('cot');
    playUi.onUi(w, { kind: 'confirm' });
    expect(viewOf(w).preview).toBe('cot');
    expect(playUi.host(w).focusId).toBe('raise');
    playUi.onUi(w, { kind: 'confirm' });
    expect(w.commands).toEqual([{ type: 'build', kind: 'cot', tx: 1, ty: 5 }]);
    expect(playUi.host(w).current).toBeNull();

    // The cursor comes back where it was, and the next cot is Enter, Enter.
    w.commands.length = 0;
    settle(w);
    playUi.onUi(w, { kind: 'nav', dx: 0, dy: 1 });
    expect(viewOf(w).selected).toBe(tileIndex(1, 6));
    playUi.onUi(w, { kind: 'confirm' });
    expect(playUi.host(w).focusId).toBe('raise');
    playUi.onUi(w, { kind: 'confirm' });
    expect(w.commands).toEqual([{ type: 'build', kind: 'cot', tx: 1, ty: 6 }]);
  });

  it('digits pick the nth kind and leave Enter on RAISE; arrows move inside the sheet', () => {
    const w = createWorld();
    playUi.onUi(w, { kind: 'nav', dx: -1, dy: 0 });
    playUi.onUi(w, { kind: 'confirm' });
    expect(playUi.onKey(w, 'Digit2')).toBe(true);
    expect(viewOf(w).preview).toBe('farm');
    expect(playUi.host(w).focusId).toBe('raise');
    playUi.onUi(w, { kind: 'nav', dx: 0, dy: 1 });
    expect(playUi.host(w).focusId).not.toBe('raise');
    expect(viewOf(w).selected).toBe(tileIndex(2, 5));
    expect(playUi.onKey(w, 'KeyZ')).toBe(false);
  });

  it('Esc closes a sheet; with none open it asks for a pause', () => {
    const w = createWorld();
    let asked = 0;
    w.events.on('pauseRequested', () => asked++);
    tapPlot(w, ...MEADOW);
    playUi.onUi(w, { kind: 'pause' });
    expect(playUi.host(w).current).toBeNull();
    expect(viewOf(w).selected).toBe(-1);
    expect(asked).toBe(0);
    playUi.onUi(w, { kind: 'pause' });
    expect(asked).toBe(1);
  });

  it('the cursor stops at the map edge', () => {
    const w = createWorld();
    for (let i = 0; i < 20; i++) playUi.onUi(w, { kind: 'nav', dx: 0, dy: -1 });
    for (let i = 0; i < 20; i++) playUi.onUi(w, { kind: 'nav', dx: 1, dy: 0 });
    expect(viewOf(w).selected).toBe(tileIndex(9, 0));
  });
});

describe('play UI: hosting other sheets', () => {
  it('openSheet stops the sim, items() lists its buttons, closeSheet clears the selection', () => {
    const w = createWorld();
    const pressed: string[] = [];
    const sheet: Sheet = {
      id: 'dooms',
      height: 120,
      buttons: [{ id: 'feast', x: 12, y: 40, w: 216, h: 40, label: 'FEAST', state: 'normal' }],
      draw: () => {},
      onButton: (id) => pressed.push(id),
    };
    viewOf(w).selected = 5;
    playUi.openSheet(w, sheet);
    expect(playUi.modal(w)).toBe(true);
    expect(ids(w)).toEqual(['feast', 'close']);
    tapItem(w, 'feast');
    expect(pressed).toEqual(['feast']);
    playUi.closeSheet(w);
    expect(viewOf(w).selected).toBe(-1);
    settle(w);
    expect(playUi.modal(w)).toBe(false);
  });
});
