import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { MEADOW, SNOW, THATCH } from '../../src/gfx/palette';
import { hasSprite } from '../../src/gfx/sprite';
import { getCompiled } from '../../src/gfx/spriteCache';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const BUILDINGS = [
  'bld_hall',
  'bld_cot',
  'bld_cot_2',
  'bld_cot_3',
  'bld_fisher',
  'bld_woodcutter',
  'bld_well',
  'bld_alehouse',
  'bld_market',
  'bld_minster',
  'bld_smithy',
  'bld_tower',
  'bld_lodge',
  'bld_hide',
  'bld_runestone',
  'bld_site',
  'bld_rubble',
] as const;
const OVERLAYS = ['fx_fire', 'fx_smoke', 'fx_haunt', 'fx_zzz'] as const;
const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const GRASS = MEADOW.base;
const WHITE_GROUND = SNOW.light;
const PAD = 3;

/** Every frame of `ids` side by side, feet on a common line, each on its own ground colour. */
function lineup(ids: readonly (readonly [string, string])[], zoom: number): HTMLCanvasElement {
  const cells: { id: string; frame: number; bg: string; w: number }[] = [];
  let h = 0;
  for (const [id, bg] of ids) {
    const c = getCompiled(id);
    if (!c) continue;
    h = Math.max(h, c.h);
    for (let f = 0; f < c.frames; f++) cells.push({ id, frame: f, bg, w: c.w });
  }
  const width = cells.reduce((sum, c) => sum + c.w + PAD * 2, 0);
  const { canvas, ctx } = pixelCanvas(width, h + PAD * 2, zoom);
  const r = new CanvasRenderer(ctx);
  let x = 0;
  for (const c of cells) {
    r.rect(x, 0, c.w + PAD * 2, h + PAD * 2, c.bg);
    r.sprite(c.id, x + PAD + c.w / 2, h + PAD, { frame: c.frame });
    x += c.w + PAD * 2;
  }
  return canvas;
}

function card(title: string, ids: readonly (readonly [string, string])[]): HTMLElement {
  return el(
    'div',
    { class: 'card' },
    el('h3', { text: title }),
    el('div', { class: 'row' }, lineup(ids, 1), lineup(ids, 3)),
  );
}

/** Two rows of plots, drawn back to front so that roofs overlap the plot behind. */
function street(snow: boolean): HTMLCanvasElement {
  const s = snow ? '_snow' : '';
  const { canvas, ctx } = pixelCanvas(240, 124, 3, snow ? WHITE_GROUND : GRASS);
  const r = new CanvasRenderer(ctx);
  const ground = snow ? SNOW : MEADOW;
  for (let ty = 0; ty < 6; ty++) {
    for (let tx = 0; tx < 10; tx++) {
      if ((tx + ty) % 2 === 0) r.rect(tx * 24, ty * 24 + 4, 24, 24, ground.light);
    }
  }
  const rows: (readonly [string, number, number?])[][] = [
    [
      ['bld_tower', 12],
      ['bld_lodge', 36],
      ['bld_smithy', 60, 1],
      ['bld_market', 84],
      ['bld_hide', 108],
      ['bld_runestone', 132],
      ['bld_fisher', 156],
      ['bld_woodcutter', 180],
      ['bld_site', 204],
      ['bld_rubble', 228],
    ],
    [
      ['bld_cot', 60],
      ['bld_cot_2', 84],
      ['bld_cot_3', 108],
      ['bld_alehouse', 132],
      ['bld_well', 156],
      ['bld_farm', 204, snow ? 3 : 1],
    ],
    [
      ['bld_hall', 24, 1],
      ['bld_cot', 60],
      ['bld_cot_2', 84],
      ['bld_cot_3', 108],
      ['bld_well', 132],
      ['bld_alehouse', 156],
      ['bld_minster', 180],
      ['bld_cot_2', 204],
      ['bld_cot', 228],
    ],
  ];
  rows.forEach((row, i) => {
    const y = 52 + i * 24 + (i === 2 ? 24 : 0);
    for (const [id, x, frame] of row) {
      r.sprite(hasSprite(id + s) ? id + s : id, x, y, { frame: frame ?? 0 });
    }
  });
  // The overlays, where the town view will put them.
  r.sprite('fx_fire', 106, 108);
  r.sprite('fx_fire', 113, 104, { frame: 1 });
  r.sprite('fx_zzz', 160, 92);
  r.sprite('fx_haunt', 204, 96);
  r.sprite('fx_smoke', 62, 99);
  r.sprite('fx_smoke', 64, 92, { frame: 1 });
  r.sprite('fx_smoke', 63, 84, { frame: 2 });
  return canvas;
}

registerGallerySection(
  'Buildings',
  (root) => {
    root.append(
      el('p', {
        class: 'label',
        text: 'Each building at 1× and 3×: thatch on meadow, then its snow twin on snow. Animated ones show every frame.',
      }),
    );
    const grid = el('div', { class: 'grid' });
    for (const id of BUILDINGS) {
      const pair: (readonly [string, string])[] = [[id, GRASS]];
      if (hasSprite(`${id}_snow`)) pair.push([`${id}_snow`, WHITE_GROUND]);
      grid.append(card(id, pair));
    }
    grid.append(
      card(`bld_farm: ${SEASONS.join(', ')}`, [['bld_farm', GRASS]]),
      card(
        'overlays on thatch',
        OVERLAYS.map((id) => [id, THATCH.base] as const),
      ),
      card(
        'overlays on snow',
        OVERLAYS.map((id) => [id, WHITE_GROUND] as const),
      ),
    );
    root.append(
      grid,
      el('h3', { text: 'A street, back to front, with the overlays' }),
      el('div', { class: 'row' }, street(false)),
      el('div', { class: 'row' }, street(true)),
    );
  },
  20,
);
