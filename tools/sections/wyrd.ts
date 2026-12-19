import { FOES } from '../../src/content/foes';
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
import { MAP_COLS, MAP_ROWS } from '../../src/sim/types';
import { generateWyrdmark, parseSeed, planWyrdmark, randomSeed, seedText } from '../../src/wyrd';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

/** Plot size in a thumbnail, logical px. */
const P = 8;
const COUNT = 24;

const FILL: Readonly<Record<string, string>> = {
  '.': MEADOW.base,
  f: FOREST.base,
  '~': WATER.base,
  '^': ROCK.base,
  H: THATCH.base,
  D: FOREST.dark,
  B: WIGHT.dark,
  C: ROCK.dark,
  L: WATER.dark,
};
const MARK: Readonly<Record<string, string>> = {
  H: INK,
  D: WHITE,
  B: WHITE,
  C: WHITE,
  L: GOLDLEAF.light,
};

function drawMap(map: readonly string[], zoom: number): HTMLCanvasElement {
  const { canvas, ctx } = pixelCanvas(MAP_COLS * P, MAP_ROWS * P, zoom, INK);
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  map.forEach((row, ty) => {
    for (let tx = 0; tx < row.length; tx++) {
      const ch = row[tx] as string;
      ctx.fillStyle = FILL[ch] ?? MADDER.base;
      ctx.fillRect(tx * P, ty * P, P, P);
      const ink = MARK[ch];
      if (ink) {
        ctx.fillStyle = ink;
        ctx.fillText(ch, tx * P + P / 2, ty * P + P / 2 + 0.5);
      }
    }
  });
  return canvas;
}

function card(seed: number, depth: number, zoom: number): HTMLElement {
  const def = generateWyrdmark(seed, depth);
  const plan = planWyrdmark(seed);
  const meadow = def.map.join('').split('.').length - 1;
  const lines = [
    def.blurb,
    `Terror: ${FOES[def.terror].name} ×${def.terrorMul?.hp ?? 1} hp`,
    ...def.charter.map((g) => `◆ ${g.text}`),
    ...def.threats.map((t) => `${t.kind}: ${t.party}→${t.max} every ${t.every} s`),
    `${meadow} meadow, ${plan.attempts === 0 ? 'FALLBACK layout' : `draw ${plan.attempts}`}`,
    `Gold torc at ${def.goldRenown}`,
  ];
  const info = el('div');
  info.style.fontSize = '11px';
  info.style.maxWidth = '170px';
  for (const line of lines) info.append(el('div', { text: line }));
  const body = el('div', { class: 'row' }, drawMap(def.map, Math.max(2, zoom)), info);
  body.style.alignItems = 'flex-start';
  return el('div', { class: 'card' }, el('h3', { text: `${seedText(seed)}  ${def.name}` }), body);
}

registerGallerySection('Wyrdmark', (root, g) => {
  const seedBox = el('input');
  seedBox.type = 'text';
  seedBox.inputMode = 'numeric';
  seedBox.maxLength = 6;
  seedBox.size = 8;
  seedBox.value = '000000';
  seedBox.title = 'First seed of the grid (one to six digits)';
  const depthBox = el('input');
  depthBox.type = 'number';
  depthBox.min = '1';
  depthBox.max = '99';
  depthBox.value = '1';
  depthBox.style.width = '48px';
  const die = el('button', { text: 'Random' });
  const note = el('span');
  const grid = el('div', { class: 'grid' });

  const draw = (): void => {
    const first = parseSeed(seedBox.value);
    const depth = Math.max(1, Math.floor(Number(depthBox.value) || 1));
    if (first === null) {
      note.textContent = 'A seed is one to six digits.';
      return;
    }
    note.textContent = `Seeds ${seedText(first)} to ${seedText(first + COUNT - 1)}, Wyrd ${depth}`;
    grid.replaceChildren();
    // Past 999999 the grid wraps to 000000, so every card is a seed a player can type.
    for (let i = 0; i < COUNT; i++) grid.append(card((first + i) % 1000000, depth, g.zoom));
  };
  seedBox.addEventListener('input', draw);
  depthBox.addEventListener('input', draw);
  die.addEventListener('click', () => {
    // A tools page, outside the sim: the one place the seed may come from Math.random.
    seedBox.value = seedText(randomSeed(Math.random()));
    draw();
  });

  root.append(el('div', { class: 'row' }, 'Seed ', seedBox, ' Wyrd ', depthBox, die, note), grid);
  draw();
});
