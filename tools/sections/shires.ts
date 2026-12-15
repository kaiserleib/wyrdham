import { BUILDINGS } from '../../src/content/buildings';
import { FOES } from '../../src/content/foes';
import { SHIRES, type ThreatRule } from '../../src/content/shires';
import {
  FOREST,
  GOLDLEAF,
  INK,
  MADDER,
  MEADOW,
  ROCK,
  THATCH,
  WATER,
  WHITE,
  WIGHT,
} from '../../src/gfx/palette';
import { MAP_COLS, MAP_ROWS, SEASONS, SHIRE_IDS } from '../../src/sim/types';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

/** Plot size in the drawing, logical px. */
const P = 12;

interface Key {
  fill: string;
  /** A mark drawn on the plot, and its colour. */
  mark?: string;
  ink?: string;
  label: string;
}

const LEGEND: Readonly<Record<string, Key>> = {
  '.': { fill: MEADOW.base, label: 'meadow' },
  f: { fill: FOREST.base, label: 'forest' },
  '~': { fill: WATER.base, label: 'water' },
  '^': { fill: ROCK.base, label: 'rock' },
  H: { fill: THATCH.base, mark: 'H', ink: INK, label: 'mead hall' },
  D: { fill: FOREST.dark, mark: 'D', ink: WHITE, label: 'wolf den' },
  B: { fill: WIGHT.dark, mark: 'B', ink: WHITE, label: 'barrow' },
  C: { fill: ROCK.dark, mark: 'C', ink: WHITE, label: 'ettin cave' },
  L: { fill: WATER.dark, mark: 'L', ink: GOLDLEAF.light, label: 'landing' },
};

function drawMap(map: readonly string[], zoom: number): HTMLCanvasElement {
  const { canvas, ctx } = pixelCanvas(MAP_COLS * P, MAP_ROWS * P, zoom, INK);
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      const key = LEGEND[row[tx] as string];
      ctx.fillStyle = key ? key.fill : MADDER.base;
      ctx.fillRect(tx * P, ty * P, P - 1, P - 1);
      if (key?.mark) {
        ctx.fillStyle = key.ink ?? INK;
        ctx.fillText(key.mark, tx * P + P / 2 - 0.5, ty * P + P / 2 + 0.5);
      }
    }
  });
  return canvas;
}

function count(map: readonly string[], chars: string): number {
  let n = 0;
  for (const row of map) for (const ch of row) if (chars.includes(ch)) n++;
  return n;
}

function threatText(t: ThreatRule): string {
  const seasons = t.seasons.map((s) => SEASONS[s]).join(', ');
  const sizes: number[] = [];
  for (let y = t.fromYear; y <= 5; y++) {
    sizes.push(Math.min(t.max, Math.floor(t.party + t.perYear * (y - t.fromYear))));
  }
  return `${FOES[t.kind].name}: ${seasons}, from year ${t.fromYear}, every ${t.every} s; party ${sizes.join(' → ')}`;
}

function list(title: string, items: readonly string[]): HTMLElement {
  const ul = el('ul');
  ul.style.margin = '2px 0 8px';
  ul.style.paddingLeft = '18px';
  for (const item of items) ul.append(el('li', { text: item }));
  return el('div', {}, el('h3', { text: title }), ul);
}

registerGallerySection('Shires', (root, g) => {
  const legend = el('div', { class: 'row' });
  for (const [ch, key] of Object.entries(LEGEND)) {
    const chip = el('div');
    chip.style.background = key.fill;
    legend.append(el('div', { class: 'swatch', title: key.fill }, chip, `${ch}  ${key.label}`));
  }
  root.append(legend);

  const grid = el('div', { class: 'grid' });
  for (const id of SHIRE_IDS) {
    const def = SHIRES[id];
    const s = def.start;
    const info = el(
      'div',
      {},
      list(
        'Charter',
        def.charter.map((c) => c.text),
      ),
      list('Trouble', [...def.threats.map(threatText), `Terror: ${FOES[def.terror].name}`]),
      list('Start', [
        `${s.food} food, ${s.wood} wood, ${s.silver} silver, ${s.folk} folk`,
        `Gold torc at ${def.goldRenown} renown`,
      ]),
      list('Land', [
        `${count(def.map, '.')} meadow, ${count(def.map, 'fD')} forest, ${count(def.map, '~L')} water, ${count(def.map, '^C')} rock`,
      ]),
      list('On offer', [def.buildings.map((k) => BUILDINGS[k].name).join(', ')]),
    );
    info.style.maxWidth = '300px';
    info.style.fontSize = '12px';
    const body = el('div', { class: 'row' }, drawMap(def.map, Math.max(2, g.zoom)), info);
    body.style.alignItems = 'flex-start';
    grid.append(
      el('div', { class: 'card' }, el('h3', { text: `${def.name}: ${def.blurb}` }), body),
    );
  }
  root.append(grid);
});
