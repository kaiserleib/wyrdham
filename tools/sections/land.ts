import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { createGame } from '../../src/game/game';
import { landModule, seasonShown } from '../../src/game/land';
import { viewOf } from '../../src/game/view';
import { INK } from '../../src/gfx/palette';
import { tileIndex } from '../../src/sim/grid';
import {
  MAP_H,
  MAP_W,
  MAP_Y,
  SEASONS,
  TILE,
  type BuildingKind,
  type Season,
} from '../../src/sim/types';
import { createWorld, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;
const PAD = 4;

function drawLand(w: World, r: CanvasRenderer): void {
  // The layers draw in playfield coordinates; shift the map to the canvas's top.
  r.offsetY = -MAP_Y;
  for (const layer of landModule.layers ?? []) layer.draw(w, r, 1);
  r.offsetY = 0;
}

// Where the cursor goes and what it previews, a step every 1.5 s.
const TOUR: readonly (readonly [number, number, BuildingKind | null])[] = [
  [4, 3, null],
  [4, 3, 'well'],
  [1, 1, 'minster'],
  [5, 4, 'farm'],
  [5, 2, 'fisher'],
  [1, 3, 'woodcutter'],
  [8, 10, 'market'],
  [3, 8, 'cot'],
];

registerGallerySection('Land', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: 'Every tile in every season (meadow ×2, forest ×2 on grass, water ×2, rock ×2 on grass), the shore lips on a pond, the cursor.',
    }),
  );

  // --- Tiles ---
  const cols = 8;
  const cell = TILE + PAD;
  const rowH = 30 + PAD;
  const tiles = pixelCanvas(cols * cell + PAD, SEASONS.length * rowH + PAD, g.zoom, INK);
  const tr = new CanvasRenderer(tiles.ctx);
  const pond = pixelCanvas(TILE * 3, TILE * 3, g.zoom, INK);
  const pr = new CanvasRenderer(pond.ctx);
  const cur = pixelCanvas(2 * (26 + PAD) + PAD, 26 + PAD * 2, g.zoom, INK);
  const cr = new CanvasRenderer(cur.ctx);
  g.animate((_dt, t) => {
    const shimmer = Math.floor(t * 1.5);
    SEASONS.forEach((s, si) => {
      const foot = PAD + si * rowH + 30;
      for (let c = 0; c < cols; c++) {
        const x = PAD + c * cell + TILE / 2;
        const v = c % 2;
        const kind = Math.floor(c / 2);
        if (kind === 2) {
          tr.sprite(`tile_water_${s}`, x, foot - TILE / 2, { frame: v + shimmer });
          continue;
        }
        tr.sprite(`tile_meadow_${s}`, x, foot - TILE / 2, { frame: v });
        if (kind === 1) tr.sprite(`tile_forest_${s}`, x, foot, { frame: v });
        if (kind === 3) tr.sprite(`tile_rock_${s}`, x, foot, { frame: v });
      }
    });
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 3; tx++) {
        const mid = tx === 1 && ty === 1;
        pr.sprite(
          mid ? 'tile_water_summer' : 'tile_meadow_summer',
          tx * TILE + 12,
          ty * TILE + 12,
          {
            frame: mid ? shimmer : (tx + ty) % 2,
          },
        );
      }
    }
    for (let side = 0; side < 4; side++) pr.sprite('tile_shore', 36, 36, { frame: side });
    cr.rect(0, 0, cur.canvas.width, cur.canvas.height, INK);
    for (let f = 0; f < 2; f++) {
      const x = PAD + f * (26 + PAD) + 13;
      cr.sprite('tile_meadow_summer', x, PAD + 13);
      cr.sprite('fx_cursor', x, PAD + 13, { frame: f });
    }
  });
  root.append(
    el(
      'div',
      { class: 'grid' },
      el('div', { class: 'card' }, el('h3', { text: 'tiles × season' }), tiles.canvas),
      el('div', { class: 'card' }, el('h3', { text: 'tile_shore N E S W' }), pond.canvas),
      el('div', { class: 'card' }, el('h3', { text: 'fx_cursor' }), cur.canvas),
    ),
  );

  // --- Meadowham in each season ---
  root.append(el('p', { class: 'label', text: 'Meadowham, 10×12 plots, in each season.' }));
  const maps = el('div', { class: 'grid' });
  const zoom = Math.min(g.zoom, 2);
  SEASONS.forEach((name, si) => {
    const w = createWorld({ seed: 'gallery', shire: 'meadowham' });
    w.cal.season = si as Season;
    const { canvas, ctx } = pixelCanvas(MAP_W, MAP_H, zoom, INK);
    const r = new CanvasRenderer(ctx);
    g.animate((dt) => {
      w.time += dt;
      drawLand(w, r);
    });
    maps.append(el('div', { class: 'card' }, el('h3', { text: name }), canvas));
  });
  root.append(maps);

  // --- The sweep, the cursor and reach ---
  root.append(
    el('p', {
      class: 'label',
      text: 'Live: the season turns every 4 s (or on the button) with the sweep; the cursor and each kind of reach are set by hand through viewOf(w).',
    }),
  );
  const game = createGame({ seed: 'gallery', modules: [landModule] });
  const w = game.world;
  const view = viewOf(w);
  w.events.emit('seasonChanged', { year: 1, season: 0 });
  const turn = (): void => {
    w.cal.season = ((w.cal.season + 1) % 4) as Season;
    w.events.emit('seasonChanged', { year: 1, season: w.cal.season });
  };
  const button = el('button', { text: 'next season' });
  let sinceTurn = 0;
  button.addEventListener('click', () => {
    sinceTurn = 0;
    turn();
  });
  const status = el('span', { class: 'label' });
  const live = pixelCanvas(MAP_W, MAP_H, zoom, INK);
  const lr = new CanvasRenderer(live.ctx);
  let acc = 0;
  g.animate((dt) => {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT;
      game.step(DT);
      sinceTurn += DT;
      if (sinceTurn >= 4) {
        sinceTurn = 0;
        turn();
      }
    }
    const step = TOUR[Math.floor(w.time / 1.5) % TOUR.length]!;
    view.selected = tileIndex(step[0], step[1]);
    view.preview = step[2];
    drawLand(w, lr);
    const shown = seasonShown(w);
    status.textContent = ` ${SEASONS[shown.season]}  sweepY ${
      shown.sweepY === null ? '—' : Math.round(shown.sweepY)
    }  preview ${step[2] ?? 'none'}`;
  });
  root.append(el('div', { class: 'card' }, el('div', {}, button, status), live.canvas));
});
