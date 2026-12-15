// T03: folk, heroes, foes, terrors and lairs. A size line-up on meadow and on snow
// (can you tell the foes apart at 1×?), then every sprite at 1× and 4×, animating.
import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { MEADOW, SNOW } from '../../src/gfx/palette';
import { getSpriteEntry, spriteIds } from '../../src/gfx/sprite';
import { el, pixelCanvas, registerGallerySection, type GalleryContext } from '../galleryRegistry';

const FPS = 4;
const GROUNDS: readonly (readonly [string, string, string])[] = [
  ['meadow', MEADOW.base, MEADOW.dark],
  ['snow', SNOW.light, SNOW.base],
];

const LINEUP: readonly (readonly string[])[] = [
  [
    'folk_man_a',
    'folk_woman_b',
    'folk_man_c',
    'folk_woman_a',
    'folk_monk',
    'hero_fyrd',
    'hero_huscarl',
    'hero_huscarl_2',
    'hero_huscarl_3',
    'hero_hunter',
    'hero_hunter_2',
    'hero_hunter_3',
    'foe_wolf',
    'foe_wight',
    'foe_raider',
    'foe_ettin',
  ],
  ['foe_greyback', 'foe_barrowking', 'foe_skarde', 'foe_grumgrim', 'foe_hrimfang'],
  [
    'lair_den',
    'lair_den_cleared',
    'lair_barrow',
    'lair_barrow_cleared',
    'lair_cave',
    'lair_cave_cleared',
    'foe_boat',
    'foe_hrimfang_perch',
  ],
  [
    'hero_fyrd_hit',
    'hero_huscarl_hit',
    'hero_hunter_hit',
    'foe_raider_hit',
    'foe_ettin_hit',
    'foe_skarde_hit',
    'foe_grumgrim_hit',
    'fx_eyes',
    'fx_arrow',
    'fx_frost',
  ],
];
const LINE_W = 236;
const ROW_H = 34;
const GAP = 4;

function size(id: string): { w: number; h: number; frames: number } {
  const e = getSpriteEntry(id);
  return e ? { w: e.w, h: e.h, frames: e.frameCount } : { w: 8, h: 8, frames: 1 };
}

function drawLineup(r: CanvasRenderer, frame: number): void {
  const h = LINEUP.length * ROW_H;
  GROUNDS.forEach(([, base, fleck], gi) => {
    const top = gi * h;
    r.rect(0, top, LINE_W, h, base);
    for (let i = 0; i < 60; i++) r.rect((i * 53) % LINE_W, top + ((i * 31) % h), 1, 1, fleck);
    LINEUP.forEach((row, ri) => {
      const feet = top + (ri + 1) * ROW_H - 3;
      let x = GAP;
      for (const id of row) {
        const s = size(id);
        const cx = x + Math.floor(s.w / 2);
        if (id === 'foe_hrimfang') r.sprite('fx_shadow', cx, feet - 3);
        // fx sprites are centre-anchored; lift them so they sit on the line like the rest.
        const y = id.startsWith('fx_') ? feet - Math.ceil(s.h / 2) : feet;
        r.sprite(id, cx, id === 'foe_hrimfang' ? feet - 8 : y, { frame: frame % s.frames });
        x += s.w + GAP;
      }
    });
  });
}

function lineup(root: HTMLElement, g: GalleryContext): void {
  const h = LINEUP.length * ROW_H * GROUNDS.length;
  const row = el('div', { class: 'row' });
  for (const zoom of [1, 4]) {
    const { canvas, ctx } = pixelCanvas(LINE_W, h, zoom);
    canvas.dataset.lineup = String(zoom);
    const r = new CanvasRenderer(ctx);
    g.animate((_dt, t) => drawLineup(r, Math.floor(t * FPS)));
    row.append(canvas);
  }
  root.append(
    el('p', {
      class: 'label',
      text: 'Line-up on meadow and on snow, 1× and 4×. Rows: folk, heroes (levels 1–3) and ordinary foes; the five terrors; lairs (live, cleared), the boat, Hrimfang perched; strikes and overlays.',
    }),
    row,
  );
}

function sheet(root: HTMLElement, g: GalleryContext): void {
  const grid = el('div', { class: 'grid' });
  const mine = spriteIds().filter(
    (id) =>
      /^(folk|hero|foe|lair)_/.test(id) ||
      ['fx_shadow', 'fx_arrow', 'fx_frost', 'fx_eyes'].includes(id),
  );
  for (const id of mine) {
    const s = size(id);
    const card = el('div', { class: 'card' });
    card.append(el('h3', { text: `${id}  ${s.w}×${s.h}  ${s.frames}f` }));
    const row = el('div', { class: 'row' });
    const fx = id.startsWith('fx_');
    for (const zoom of [1, 4]) {
      const { canvas, ctx } = pixelCanvas(s.w + 2, s.h + 2, zoom);
      const r = new CanvasRenderer(ctx);
      g.animate((_dt, t) => {
        r.rect(0, 0, s.w + 2, s.h + 2, MEADOW.base);
        const x = 1 + s.w / 2;
        r.sprite(id, x, fx ? 1 + s.h / 2 : 1 + s.h, { frame: Math.floor(t * FPS) % s.frames });
      });
      row.append(canvas);
    }
    card.append(row);
    grid.append(card);
  }
  root.append(el('p', { class: 'label', text: 'Every T03 sprite at 1× and 4×.' }), grid);
}

registerGallerySection(
  'Walkers and lairs',
  (root, g) => {
    lineup(root, g);
    sheet(root, g);
  },
  30,
);
