import { describe, expect, it, vi } from 'vitest';
import '../art';
import type { ScenePointer } from '../engine/scene';
import type { Renderer } from '../gfx/renderer';
import {
  CLOSE_ID,
  SHEET_IN,
  SHEET_OUT,
  SheetHost,
  type Sheet,
  type SheetButton,
  type SheetSound,
} from './sheet';

function ptr(type: ScenePointer['type'], x: number, y: number, id = 1): ScenePointer {
  return { type, x, y, id, pointerType: 'touch' };
}

function btn(
  id: string,
  x: number,
  y: number,
  state: SheetButton['state'] = 'normal',
): SheetButton {
  return { id, x, y, w: 76, h: 30, label: id.toUpperCase(), state };
}

/** A 2×2 grid of buttons with one more underneath; `c` is disabled. */
function sheet(over: Partial<Sheet> = {}): Sheet & { fired: string[]; closed: number } {
  const s = {
    id: 'test',
    height: 160,
    buttons: [
      btn('a', 4, 30),
      btn('b', 82, 30),
      btn('c', 4, 62, 'disabled'),
      btn('d', 82, 62),
      btn('e', 4, 100, 'primary'),
    ],
    fired: [] as string[],
    closed: 0,
    draw: () => {},
    onButton(id: string) {
      s.fired.push(id);
    },
    onClose() {
      s.closed++;
    },
    ...over,
  };
  return s;
}

/** Open and fully slid in. Rests with its top at 400 - 160 = 240. */
function opened(s: Sheet = sheet(), sounds?: SheetSound[]): SheetHost {
  const host = new SheetHost({ sound: sounds ? (k) => void sounds.push(k) : undefined });
  host.open(s);
  host.update(1);
  return host;
}

const TOP = 240;
/** Centre of a button of the test sheet, buffer px. */
const at = (b: SheetButton): [number, number] => [b.x + b.w / 2, TOP + b.y + b.h / 2];

function tap(host: SheetHost, x: number, y: number): boolean {
  const down = host.pointer(ptr('down', x, y));
  host.pointer(ptr('up', x, y));
  return down;
}

describe('SheetHost: opening and closing', () => {
  it('has nothing open at first', () => {
    const host = new SheetHost();
    expect(host.current).toBeNull();
    expect(host.top).toBe(400);
    expect(host.items()).toEqual([]);
    expect(host.pointer(ptr('down', 10, 390))).toBe(false);
  });

  it('slides in from the bottom of the buffer over 180 ms, easing out', () => {
    const host = new SheetHost();
    const s = sheet();
    host.open(s);
    expect(host.current).toBe(s);
    expect(host.top).toBe(400);
    expect(host.settled).toBe(false);
    host.update(SHEET_IN / 2);
    // Ease-out: more than half way at half time.
    expect(host.top).toBeLessThan(320);
    expect(host.top).toBeGreaterThan(TOP);
    host.update(SHEET_IN / 2);
    expect(host.top).toBe(TOP);
    expect(host.settled).toBe(true);
    host.update(5);
    expect(host.top).toBe(TOP);
  });

  it('starts from the buffer height on a tall phone and rests on the playfield bottom', () => {
    const host = new SheetHost();
    host.layout(460, 520);
    host.open(sheet());
    expect(host.top).toBe(520);
    host.update(1);
    expect(host.top).toBe(300);
  });

  it('close() frees the host at once and the sheet drops away', () => {
    const s = sheet();
    const host = opened(s);
    host.close();
    expect(host.current).toBeNull();
    expect(s.closed).toBe(1);
    expect(host.top).toBe(TOP);
    host.update(SHEET_OUT / 2);
    expect(host.top).toBeGreaterThan(TOP);
    expect(host.top).toBeLessThan(400);
    host.update(SHEET_OUT);
    expect(host.top).toBe(400);
    // Closing twice is harmless.
    host.close();
    expect(s.closed).toBe(1);
  });

  it('a sheet that is leaving takes no input', () => {
    const s = sheet();
    const host = opened(s);
    host.close();
    expect(tap(host, ...at(s.buttons[0]!))).toBe(false);
    expect(s.fired).toEqual([]);
  });

  it('open() over an open sheet replaces it without calling its onClose', () => {
    const a = sheet();
    const b = sheet({ id: 'b', height: 100 });
    const host = opened(a);
    host.open(b);
    expect(host.current).toBe(b);
    expect(a.closed).toBe(0);
    // It moves from where the old one stood to the new height.
    expect(host.top).toBe(TOP);
    host.update(1);
    expect(host.top).toBe(300);
  });

  it('time comes only from update()', () => {
    const host = new SheetHost();
    host.open(sheet());
    host.draw(fakeRenderer());
    host.items();
    expect(host.top).toBe(400);
  });

  it('reports open, close, move and press to the owner', () => {
    const sounds: SheetSound[] = [];
    const s = sheet();
    const host = opened(s, sounds);
    tap(host, ...at(s.buttons[0]!));
    host.nav(1, 0);
    host.close();
    expect(sounds).toEqual(['open', 'press', 'move', 'close']);
  });
});

describe('SheetHost: pointers', () => {
  it('fires on press then release over the same button', () => {
    const s = sheet();
    const host = opened(s);
    const [x, y] = at(s.buttons[1]!);
    expect(host.pointer(ptr('down', x, y))).toBe(true);
    expect(host.pressedId).toBe('b');
    expect(s.fired).toEqual([]);
    expect(host.pointer(ptr('up', x, y))).toBe(true);
    expect(s.fired).toEqual(['b']);
    expect(host.pressedId).toBeNull();
  });

  it('does not fire when the finger slides off, and shows it', () => {
    const s = sheet();
    const host = opened(s);
    const [x, y] = at(s.buttons[0]!);
    host.pointer(ptr('down', x, y));
    expect(host.pointer(ptr('move', x + 80, y))).toBe(true);
    expect(host.pressedId).toBeNull();
    // Sliding back on re-arms it.
    host.pointer(ptr('move', x, y));
    expect(host.pressedId).toBe('a');
    host.pointer(ptr('move', x + 80, y));
    host.pointer(ptr('up', x + 80, y));
    expect(s.fired).toEqual([]);
  });

  it('ignores a second finger and a cancelled press', () => {
    const s = sheet();
    const host = opened(s);
    const [x, y] = at(s.buttons[0]!);
    host.pointer(ptr('down', x, y, 1));
    host.pointer(ptr('up', x, y, 2));
    expect(s.fired).toEqual([]);
    expect(host.pointer(ptr('cancel', x, y, 1))).toBe(true);
    host.pointer(ptr('up', x, y, 1));
    expect(s.fired).toEqual([]);
  });

  it('hit-tests exactly the button rects, at the resting position', () => {
    const s = sheet();
    const host = new SheetHost();
    host.open(s);
    // Still sliding: taps land where the buttons are about to be.
    host.update(0.01);
    const a = s.buttons[0]!;
    tap(host, a.x, TOP + a.y);
    tap(host, a.x + a.w - 1, TOP + a.y + a.h - 1);
    expect(s.fired).toEqual(['a', 'a']);
    tap(host, a.x + a.w, TOP + a.y);
    tap(host, a.x, TOP + a.y - 1);
    expect(s.fired).toEqual(['a', 'a']);
  });

  it('swallows taps on the sheet between buttons', () => {
    const s = sheet();
    const host = opened(s);
    expect(tap(host, 200, TOP + 140)).toBe(true);
    expect(host.current).toBe(s);
    expect(s.fired).toEqual([]);
  });

  it('a disabled button does nothing; a dim one still fires', () => {
    const s = sheet();
    s.buttons[3]!.dim = true;
    const host = opened(s);
    expect(tap(host, ...at(s.buttons[2]!))).toBe(true);
    tap(host, ...at(s.buttons[3]!));
    expect(s.fired).toEqual(['d']);
  });

  it('a tap outside closes a plain sheet and falls through', () => {
    const s = sheet();
    const host = opened(s);
    expect(host.pointer(ptr('down', 120, 100))).toBe(false);
    expect(host.current).toBeNull();
    expect(s.closed).toBe(1);
    expect(host.pointer(ptr('up', 120, 100))).toBe(false);
  });

  it('a tap outside a modal sheet is swallowed and it stays', () => {
    const s = sheet({ modal: true });
    const host = opened(s);
    expect(host.pointer(ptr('down', 120, 100))).toBe(true);
    expect(host.pointer(ptr('move', 120, 110))).toBe(true);
    expect(host.pointer(ptr('up', 120, 100))).toBe(true);
    expect(host.current).toBe(s);
    expect(s.closed).toBe(0);
  });

  it('moves outside a plain sheet are not its business', () => {
    const host = opened();
    expect(host.pointer(ptr('move', 120, 100))).toBe(false);
    expect(host.pointer(ptr('move', 120, 300))).toBe(true);
  });

  it('the cross closes a plain sheet; a modal one has none', () => {
    const s = sheet();
    const host = opened(s);
    expect(tap(host, 230, TOP + 10)).toBe(true);
    expect(host.current).toBeNull();
    expect(s.closed).toBe(1);
    expect(s.fired).toEqual([]);

    const m = sheet({ modal: true });
    const mh = opened(m);
    tap(mh, 230, TOP + 10);
    expect(mh.current).toBe(m);
  });

  it('a sheet may close or replace itself from onButton', () => {
    const host = new SheetHost();
    const next = sheet({ id: 'next' });
    const s = sheet({ onButton: () => host.open(next) });
    host.open(s);
    host.update(1);
    tap(host, ...at(s.buttons[0]!));
    expect(host.current).toBe(next);
  });
});

describe('SheetHost: keys', () => {
  it('shows no highlight until a key is used; the first press only shows it', () => {
    const s = sheet();
    const host = opened(s);
    expect(host.focusId).toBeNull();
    expect(host.confirm()).toBe(false);
    expect(s.fired).toEqual([]);
    expect(host.focusId).toBe('a');
    expect(host.confirm()).toBe(true);
    expect(s.fired).toEqual(['a']);
  });

  it('moves spatially, hops over disabled buttons, and reaches the cross', () => {
    const host = opened();
    host.nav(0, 1);
    expect(host.focusId).toBe('a');
    host.nav(1, 0);
    expect(host.focusId).toBe('b');
    host.nav(0, 1);
    expect(host.focusId).toBe('d');
    // `c` is disabled, so left of `d` is the nearest live button that way: `a`.
    host.nav(-1, 0);
    expect(host.focusId).toBe('a');
    // ...and down from `a` skips `c` too.
    host.nav(0, 1);
    expect(host.focusId).toBe('e');
    host.nav(0, -1);
    expect(host.focusId).toBe('a');
    host.nav(1, 0);
    host.nav(0, -1);
    expect(host.focusId).toBe(CLOSE_ID);
    expect(host.confirm()).toBe(true);
    expect(host.current).toBeNull();
  });

  it('a touch hides the highlight again', () => {
    const s = sheet();
    const host = opened(s);
    host.nav(0, 1);
    expect(host.focusId).toBe('a');
    tap(host, 200, TOP + 140);
    expect(host.focusId).toBe('a');
    tap(host, ...at(s.buttons[1]!));
    expect(host.focusId).toBeNull();
  });

  it('keeps the highlight on when a sheet opens during keyboard play', () => {
    const host = opened();
    host.nav(0, 1);
    host.open(sheet({ id: 'next' }));
    expect(host.focusId).toBe('a');
  });

  it('pick(n) presses the nth button, 1-based, unless it is disabled or missing', () => {
    const s = sheet();
    const host = opened(s);
    expect(host.pick(2)).toBe(true);
    expect(host.pick(3)).toBe(false);
    expect(host.pick(5)).toBe(true);
    expect(host.pick(0)).toBe(false);
    expect(host.pick(6)).toBe(false);
    expect(s.fired).toEqual(['b', 'e']);
  });

  it('keys do nothing with no sheet open', () => {
    const host = new SheetHost();
    host.nav(1, 0);
    expect(host.confirm()).toBe(false);
    expect(host.pick(1)).toBe(false);
    expect(host.focusId).toBeNull();
  });
});

describe('SheetHost: items()', () => {
  it('lists every button at rest in buffer px, then the cross', () => {
    const s = sheet();
    const host = new SheetHost();
    host.open(s);
    const items = host.items();
    expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd', 'e', CLOSE_ID]);
    expect(items[1]).toEqual({ id: 'b', x: 82, y: TOP + 30, w: 76, h: 30 });
    expect(items[5]).toEqual({ id: CLOSE_ID, x: 212, y: TOP, w: 28, h: 28 });
    // Tapping an item's centre presses it.
    const b = items[1]!;
    host.update(1);
    tap(host, b.x + b.w / 2, b.y + b.h / 2);
    expect(s.fired).toEqual(['b']);
  });

  it('a modal sheet lists no cross', () => {
    const host = opened(sheet({ modal: true }));
    expect(host.items().map((i) => i.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

function fakeRenderer(): Renderer & { texts: string[]; sprites: string[] } {
  const texts: string[] = [];
  const sprites: string[] = [];
  return {
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 30,
    shakeX: 2,
    shakeY: 1,
    texts,
    sprites,
    rect: () => {},
    circle: () => {},
    text: (str) => void texts.push(str),
    sprite: (id) => void sprites.push(id),
  };
}

describe('SheetHost: draw', () => {
  it('draws the buttons, then the contents, then the cross, in buffer coordinates', () => {
    const r = fakeRenderer();
    const seen: number[] = [];
    const draw = vi.fn((rr: Renderer, top: number) => {
      seen.push(rr.offsetY, rr.shakeX, top);
      rr.text('CONTENT', 0, top);
    });
    const host = opened(sheet({ draw }));
    host.draw(r);
    expect(seen).toEqual([0, 0, TOP]);
    expect(r.texts).toEqual(['A', 'B', 'C', 'D', 'E', 'CONTENT']);
    expect(r.sprites.filter((s) => s === 'ui_knot').length).toBe(3);
    expect(r.sprites[r.sprites.length - 1]).toBe('icon_close');
    // The map's offset and shake are put back.
    expect([r.offsetY, r.shakeX, r.shakeY]).toEqual([30, 2, 1]);
  });

  it('a modal sheet has four knots and no cross; nothing open draws nothing', () => {
    const r = fakeRenderer();
    opened(sheet({ modal: true })).draw(r);
    expect(r.sprites).toEqual(['ui_knot', 'ui_knot', 'ui_knot', 'ui_knot']);
    const none = fakeRenderer();
    new SheetHost().draw(none);
    expect(none.sprites.length + none.texts.length).toBe(0);
  });

  it('keeps drawing a closed sheet until it has dropped away', () => {
    const host = opened();
    host.close();
    const r = fakeRenderer();
    host.draw(r);
    expect(r.texts.length).toBe(5);
    host.update(1);
    const after = fakeRenderer();
    host.draw(after);
    expect(after.texts.length).toBe(0);
  });
});

describe('ui index', () => {
  it('exports the kit and the sheet host', async () => {
    const ui = await import('./index');
    expect(typeof ui.kit.panel).toBe('function');
    expect(ui.SheetHost).toBe(SheetHost);
  });
});
