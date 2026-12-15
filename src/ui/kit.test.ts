import { describe, expect, it } from 'vitest';
import '../art';
import { measure } from '../gfx/font';
import { GOLDLEAF, INK, isSnesColor, MADDER, VELLUM } from '../gfx/palette';
import type { Renderer, SpriteOpts, TextOpts } from '../gfx/renderer';
import * as kit from './kit';
import { LOGO_GLYPHS, logoMask } from './logo';

interface Call {
  op: 'rect' | 'text' | 'sprite';
  x: number;
  y: number;
  w?: number;
  h?: number;
  color?: string;
  str?: string;
  opts?: TextOpts | SpriteOpts;
}

/** Records what was drawn; nothing here needs a canvas. */
function recorder(): { r: Renderer; calls: Call[] } {
  const calls: Call[] = [];
  const r = {
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    rect: (x: number, y: number, w: number, h: number, color: string) =>
      void calls.push({ op: 'rect', x, y, w, h, color }),
    text: (str: string, x: number, y: number, opts?: TextOpts) =>
      void calls.push({ op: 'text', str, x, y, opts: { ...opts }, color: opts?.color }),
    sprite: (id: string, x: number, y: number, opts?: SpriteOpts) =>
      void calls.push({ op: 'sprite', str: id, x, y, opts: { ...opts } }),
    circle: () => {},
  } satisfies Renderer;
  return { r, calls };
}

const rects = (calls: Call[], color: string): Call[] =>
  calls.filter((c) => c.op === 'rect' && c.color === color);
const texts = (calls: Call[]): Call[] => calls.filter((c) => c.op === 'text');

describe('wrapText', () => {
  it('breaks at spaces to the width', () => {
    expect(kit.wrapText('Farms beside the river grow more.', 12)).toEqual([
      'Farms beside',
      'the river',
      'grow more.',
    ]);
  });

  it('never returns a line longer than the width', () => {
    const lines = kit.wrapText('A cart of grain from the abbey. No note. Supercalifragilistic.', 9);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(9);
    expect(lines.join('').replace(/ /g, '')).toBe(
      'Acartofgrainfromtheabbey.Nonote.Supercalifragilistic.',
    );
  });

  it('keeps a line that fits whole, and an empty string is one empty line', () => {
    expect(kit.wrapText('RAISE', 5)).toEqual(['RAISE']);
    expect(kit.wrapText('', 10)).toEqual(['']);
  });

  it('starts a new line at a newline and collapses runs of spaces', () => {
    expect(kit.wrapText('one  two\nthree', 20)).toEqual(['one two', 'three']);
  });

  it('cuts a word longer than a line', () => {
    expect(kit.wrapText('abcdefgh', 3)).toEqual(['abc', 'def', 'gh']);
    expect(kit.wrapText('x', 0)).toEqual(['x']);
  });
});

describe('colours', () => {
  it('are all 15-bit', () => {
    for (const c of [kit.INK_TEXT, kit.INK_SOFT, kit.INK_FAINT, kit.LIGHT_TEXT, kit.GOLD_TEXT]) {
      expect(isSnesColor(c), c).toBe(true);
    }
  });
});

describe('text', () => {
  it('is ink with no shadow', () => {
    const { r, calls } = recorder();
    kit.text(r, 'HELLO', 10, 20);
    expect(calls[0]?.opts).toMatchObject({ color: INK, shadow: false, align: 'left', font: 'ui' });
  });

  it('iconText puts the text beside the icon and returns where it ends', () => {
    const { r, calls } = recorder();
    const end = kit.iconText(r, 'icon_food', '42', 10, 20);
    // A 9×9 icon by its top-left: the renderer draws sprites by their centre.
    expect(calls[0]).toMatchObject({ op: 'sprite', str: 'icon_food', x: 14, y: 24 });
    expect(calls[1]).toMatchObject({ op: 'text', str: '42', x: 21, y: 20 });
    expect(end).toBe(21 + measure('42'));
  });
});

describe('panel', () => {
  it('is an ink frame, a vellum fill, an inner rule and four knots', () => {
    const { r, calls } = recorder();
    kit.panel(r, 10, 20, 100, 60);
    expect(calls[0]).toMatchObject({ x: 10, y: 20, w: 100, h: 60, color: INK });
    expect(calls[1]).toMatchObject({ x: 11, y: 21, w: 98, h: 58, color: VELLUM.base });
    expect(rects(calls, VELLUM.edge).length).toBe(4);
    const knots = calls.filter((c) => c.op === 'sprite');
    expect(
      knots.map((k) => [k.x, k.y, (k.opts as SpriteOpts).frame, (k.opts as SpriteOpts).flipX]),
    ).toEqual([
      [10, 20, 0, false],
      [10, 71, 1, false],
      [110, 71, 1, true],
      [110, 20, 0, true],
    ]);
  });

  it('leaves out the corners asked for, and all of them when too small', () => {
    const a = recorder();
    kit.panel(a.r, 0, 0, 100, 60, kit.KNOT_ALL & ~kit.KNOT_TR);
    expect(a.calls.filter((c) => c.op === 'sprite').length).toBe(3);
    const b = recorder();
    kit.panel(b.r, 0, 0, 20, 20);
    expect(b.calls.filter((c) => c.op === 'sprite').length).toBe(0);
  });
});

describe('button', () => {
  const rect = { x: 20, y: 30, w: 72, h: 34 };

  it('normal: light plate, 2 px lip, centred ink label', () => {
    const { r, calls } = recorder();
    kit.button(r, rect, 'RAISE', 'normal');
    expect(rects(calls, VELLUM.light)[0]).toMatchObject({ x: 21, y: 31, w: 70, h: 32 });
    expect(rects(calls, VELLUM.edge)[0]).toMatchObject({ x: 21, y: 61, w: 70, h: 2 });
    expect(texts(calls)[0]).toMatchObject({ str: 'RAISE', x: 56, color: INK });
    expect(texts(calls)[0]?.opts).toMatchObject({ align: 'center', shadow: false });
  });

  it('pressed: no lip, and the face and label 1 px down', () => {
    const up = recorder();
    kit.button(up.r, rect, 'RAISE', 'normal');
    const down = recorder();
    kit.button(down.r, rect, 'RAISE', 'pressed');
    expect(rects(down.calls, VELLUM.edge).length).toBe(0);
    expect(rects(down.calls, VELLUM.light)[0]).toMatchObject({ y: 32, h: 31 });
    expect(texts(down.calls)[0]!.y).toBe(texts(up.calls)[0]!.y + 1);
  });

  it('primary is gold, danger is madder with light text', () => {
    const a = recorder();
    kit.button(a.r, rect, 'POST', 'primary');
    expect(rects(a.calls, GOLDLEAF.base).length).toBe(1);
    expect(texts(a.calls)[0]?.color).toBe(INK);
    const b = recorder();
    kit.button(b.r, rect, 'RAZE?', 'danger');
    expect(rects(b.calls, MADDER.base).length).toBe(1);
    expect(texts(b.calls)[0]?.color).toBe(VELLUM.light);
  });

  it('disabled: faint ink, no full-ink frame, and it cannot look pressed', () => {
    const { r, calls } = recorder();
    kit.button(r, rect, 'RAISE', 'disabled', { pressed: true });
    expect(rects(calls, INK).length).toBe(0);
    expect(texts(calls)[0]?.color).not.toBe(INK);
    expect(texts(calls)[0]?.y).toBe(30 + 1 + Math.floor((34 - 4 - 8) / 2));
  });

  it('focus: a 1 px madder frame outside the button', () => {
    const { r, calls } = recorder();
    kit.button(r, rect, 'RAISE', 'focus');
    const m = rects(calls, MADDER.base);
    expect(m).toContainEqual(expect.objectContaining({ x: 20, y: 29, w: 72, h: 1 }));
    expect(m).toContainEqual(expect.objectContaining({ x: 19, y: 30, w: 1, h: 34 }));
    expect(m).toContainEqual(expect.objectContaining({ x: 92, y: 30, w: 1, h: 34 }));
    expect(m).toContainEqual(expect.objectContaining({ x: 20, y: 64, w: 72, h: 1 }));
    const plain = recorder();
    kit.button(plain.r, rect, 'RAISE', 'primary', { focus: true });
    expect(rects(plain.calls, MADDER.base).length).toBe(m.length);
  });

  it('with an icon and a cost: icon left, two lines beside it, all inside the plate', () => {
    const { r, calls } = recorder();
    const b = { x: 4, y: 100, w: 76, h: 30 };
    kit.button(r, b, 'COT', 'normal', { icon: 'icon_bld_cot', sub: '5 WOOD' });
    const icon = calls.find((c) => c.op === 'sprite')!;
    const [label, sub] = texts(calls);
    expect(icon.x - 6).toBeGreaterThan(b.x);
    expect(label!.x).toBe(icon.x - 6 + 13 + 3);
    expect(sub).toMatchObject({ str: '5 WOOD', x: label!.x, y: label!.y + 9 });
    expect((sub!.opts as TextOpts).font).toBe('small');
    expect(sub!.y + 6).toBeLessThanOrEqual(b.y + b.h - 3);
  });

  it('a label too wide for the plate falls back to the small font', () => {
    const { r, calls } = recorder();
    kit.button(r, { x: 0, y: 0, w: 64, h: 30 }, 'WOODCUTTER', 'normal', {
      icon: 'icon_bld_woodcutter',
    });
    expect((texts(calls)[0]!.opts as TextOpts).font).toBe('small');
    const wide = recorder();
    kit.button(wide.r, { x: 0, y: 0, w: 120, h: 30 }, 'WOODCUTTER', 'normal');
    expect((texts(wide.calls)[0]!.opts as TextOpts).font).toBe('ui');
  });
});

describe('bar', () => {
  it('fills the fraction of the trough, clamped', () => {
    const fill = (frac: number): number => {
      const { r, calls } = recorder();
      kit.bar(r, 0, 0, 42, 7, frac, MADDER.base);
      return rects(calls, MADDER.base)[0]?.w ?? 0;
    };
    expect(fill(0)).toBe(0);
    expect(fill(0.5)).toBe(20);
    expect(fill(1)).toBe(40);
    expect(fill(7)).toBe(40);
    expect(fill(-1)).toBe(0);
    // A sliver, so "nearly dead" never reads as "dead".
    expect(fill(0.001)).toBe(1);
  });
});

describe('logo lettering', () => {
  it('every glyph is 14 rows of one width', () => {
    for (const [ch, rows] of Object.entries(LOGO_GLYPHS)) {
      expect(rows.length, ch).toBe(14);
      for (const row of rows) {
        expect(row.length, ch).toBe(rows[0]!.length);
        expect(row, ch).toMatch(/^[#.]+$/);
      }
    }
  });

  it('spells the name and fits the 240 px buffer at its scale', () => {
    const mask = logoMask('WYRDHAM');
    expect(mask).not.toBeNull();
    expect(mask![0]!.length * 2 + 3).toBeLessThanOrEqual(228);
    expect(logoMask('WYRD HAM')).toBeNull();
  });
});
