// T16: every row of art-direction.md → "Motion and juice", fired by hand at a sample
// town. Each button emits the events a gameplay module would; nothing here calls the fx
// directly, so what you see is what the game will do.
import '../../src/art';
import { BUILDINGS } from '../../src/content/buildings';
import { FOES } from '../../src/content/foes';
import { HEROES } from '../../src/content/heroes';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { buildingFlash, buildingLift, fxFor, fxModule, musicFor } from '../../src/gfx/fx';
import { INK } from '../../src/gfx/palette';
import { hasSprite } from '../../src/gfx/sprite';
import { createGame } from '../../src/game/game';
import { landModule, seasonAtRow } from '../../src/game/land';
import { tileCx, tileCy, tileIndex } from '../../src/sim/grid';
import {
  MAP_H,
  MAP_Y,
  SEASONS,
  TILE,
  WORLD_W,
  type Building,
  type FoeKind,
  type Hero,
  type Season,
} from '../../src/sim/types';
import { placeBuilding, removeBuilding, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;
const VIEW_H = MAP_Y + MAP_H + 6;

// Sample plots on Meadowham.
const SITE = { tx: 1, ty: 4 };
const HOUSE = { tx: 1, ty: 7 };
const MINSTER = { tx: 8, ty: 3 };
const TOWER = { tx: 8, ty: 6 };
const FOE = { x: tileCx(5), y: tileCy(8) + 8 };
const HERO = { x: tileCx(3), y: tileCy(8) + 8 };

const ORDINARY: readonly FoeKind[] = ['wolf', 'wight', 'raider', 'ettin'];
const TERRORS: readonly FoeKind[] = ['greyback', 'barrowking', 'skarde', 'grumgrim', 'hrimfang'];

interface Stage {
  w: World;
  house: Building;
  site: Building | null;
  hero: Hero;
  /** The foe standing at FOE (what the next "foe dies" kills). */
  foe: FoeKind;
  /** `w.time` until which the foe is hidden (it just died); the next kind then walks on. */
  foeBack: number;
  next: FoeKind;
  /** Raiders "ashore" and terrors announced, by id, for the music cue. */
  raiders: number[];
  terrors: number[];
}

function buildingSprite(w: World, b: Building): string {
  if (b.buildT > 0) return 'bld_site';
  let id = BUILDINGS[b.kind].sprite;
  if (b.kind === 'cot' && b.level > 1) id += `_${b.level}`;
  if (seasonAtRow(w, b.ty) === 3 && hasSprite(`${id}_snow`)) id += '_snow';
  return id;
}

type Action = readonly [name: string, fire: (s: Stage, n: number) => void];

const ACTIONS: readonly Action[] = [
  [
    'buildingPlaced',
    (s) => {
      if (s.site) removeBuilding(s.w, s.site);
      s.site = placeBuilding(s.w, 'well', SITE.tx, SITE.ty, 5);
      s.w.events.emit('buildingPlaced', { id: s.site.id, kind: 'well', ...SITE });
    },
  ],
  [
    'buildingFinished',
    (s) => {
      s.site ??= placeBuilding(s.w, 'well', SITE.tx, SITE.ty, 5);
      s.site.buildT = 0;
      s.w.events.emit('buildingFinished', { id: s.site.id, kind: 'well', ...SITE });
    },
  ],
  [
    'minster finished (bell)',
    (s) => {
      const b = s.w.map.building[tileIndex(MINSTER.tx, MINSTER.ty)];
      if (b) s.w.events.emit('buildingFinished', { id: b.id, kind: 'minster', ...MINSTER });
    },
  ],
  [
    'buildingRazed',
    (s) => {
      if (!s.site) return;
      removeBuilding(s.w, s.site);
      s.w.events.emit('buildingRazed', { id: s.site.id, kind: 'well', ...SITE });
      s.site = null;
    },
  ],
  [
    'house up',
    (s) => {
      const from = s.house.level === 3 ? 1 : s.house.level;
      s.house.level = (from + 1) as 2 | 3;
      s.w.events.emit('houseChanged', { id: s.house.id, ...HOUSE, from, to: s.house.level });
    },
  ],
  [
    'house down',
    (s) => {
      const from = s.house.level === 1 ? 3 : s.house.level;
      s.house.level = (from - 1) as 1 | 2;
      s.w.events.emit('houseChanged', { id: s.house.id, ...HOUSE, from, to: s.house.level });
    },
  ],
  ['tithePaid', (s, n) => s.w.events.emit('tithePaid', { silver: 6 + n * 7 })],
  ['hit (3)', (s) => s.w.events.emit('hit', { x: FOE.x, y: FOE.y - 6, dmg: 3, on: 'foe' })],
  ['hit (12)', (s) => s.w.events.emit('hit', { x: FOE.x, y: FOE.y - 6, dmg: 12, on: 'foe' })],
  ['hero hit (9)', (s) => s.w.events.emit('hit', { x: HERO.x, y: HERO.y - 6, dmg: 9, on: 'hero' })],
  [
    'shot: arrow',
    (s, n) => {
      // From the tower's top to the foe, then from the hunter's bow, then straight up.
      const from: readonly (readonly [number, number])[] = [
        [tileCx(TOWER.tx), tileCy(TOWER.ty) - 22],
        [HERO.x, HERO.y - 8],
        [FOE.x + 2, FOE.y + 50],
      ];
      const [x0, y0] = from[n % from.length]!;
      s.w.events.emit('shot', { x0, y0, x1: FOE.x, y1: FOE.y - 6, kind: 'arrow' });
    },
  ],
  [
    'shot: frost',
    (s) =>
      s.w.events.emit('shot', {
        x0: tileCx(8),
        y0: tileCy(9),
        x1: tileCx(HOUSE.tx + 2),
        y1: tileCy(HOUSE.ty + 2),
        kind: 'frost',
      }),
  ],
  [
    'buildingDamaged',
    (s) => s.w.events.emit('buildingDamaged', { id: s.house.id, kind: 'cot', ...HOUSE, hp: 10 }),
  ],
  [
    'buildingDestroyed',
    (s, n) => {
      // The house, then the hall (2×2: its embers spread wider).
      if (n % 2 === 0) {
        s.w.events.emit('buildingDestroyed', { id: s.house.id, kind: 'cot', ...HOUSE });
      } else {
        const hall = s.w.buildings.find((b) => b.kind === 'hall')!;
        s.w.events.emit('buildingDestroyed', {
          id: hall.id,
          kind: 'hall',
          tx: hall.tx,
          ty: hall.ty,
        });
      }
    },
  ],
  [
    'foeDied',
    (s, n) => {
      s.w.events.emit('foeDied', {
        id: 900 + n,
        kind: s.foe,
        x: FOE.x,
        y: FOE.y,
        byHero: 0,
        xp: 1,
      });
      s.next = ORDINARY[(n + 1) % ORDINARY.length]!;
      s.foeBack = s.w.time + 0.7;
    },
  ],
  [
    'terror dies',
    (s, n) => {
      // The one last announced, if any: its death also ends the fray.
      const kind = TERRORS[n % TERRORS.length]!;
      const id = s.terrors.pop() ?? 800 + n;
      s.w.events.emit('foeDied', { id, kind, x: FOE.x, y: FOE.y, byHero: 0, xp: 10 });
    },
  ],
  [
    'heroLeveled',
    (s) => {
      s.hero.level = s.hero.level === 3 ? 2 : ((s.hero.level + 1) as 2 | 3);
      s.w.events.emit('heroLeveled', {
        id: s.hero.id,
        kind: s.hero.kind,
        name: s.hero.name,
        level: s.hero.level,
      });
    },
  ],
  [
    'heroDied',
    (s) =>
      s.w.events.emit('heroDied', {
        id: s.hero.id,
        kind: s.hero.kind,
        name: s.hero.name,
        x: HERO.x,
        y: HERO.y,
      }),
  ],
  [
    'lairCleared',
    (s) => {
      const lair = s.w.lairs[0]!;
      s.w.events.emit('lairCleared', {
        id: lair.id,
        kind: lair.kind,
        tx: lair.tx,
        ty: lair.ty,
        byHero: 0,
      });
    },
  ],
  [
    'terrorArrived',
    (s, n) => {
      s.terrors.push(700 + n);
      s.w.events.emit('terrorArrived', { id: 700 + n, kind: TERRORS[n % TERRORS.length]! });
    },
  ],
  [
    'next season',
    (s) => {
      s.w.cal.season = ((s.w.cal.season + 1) % 4) as Season;
      s.w.events.emit('seasonChanged', { year: 1, season: s.w.cal.season });
    },
  ],
  ['charterGoalMet', (s, n) => s.w.events.emit('charterGoalMet', { index: n % 2 })],
  ['toast', (s, n) => s.w.events.emit('toast', { text: `Forest. Woodcutters want it. ${n + 1}` })],
  [
    'raider lands (fray)',
    (s) => {
      const id = s.w.nextId();
      s.raiders.push(id);
      s.w.events.emit('foeSpawned', { id, kind: 'raider', x: FOE.x, y: FOE.y });
    },
  ],
  [
    'raider flees',
    (s) => {
      const id = s.raiders.pop();
      if (id !== undefined) s.w.events.emit('foeFled', { id, kind: 'raider', loot: 0 });
    },
  ],
  ['runOver', (s) => s.w.events.emit('runOver', { victory: true })],
];

registerGallerySection('FX', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text:
        'Every reaction in "Motion and juice", fired as the event a module would emit. ' +
        'Not drawn by fx: the walker for folkArrived / folkLeft and rubble (town view), ' +
        'the season sweep itself (land), production (the top bar ticks). ' +
        'The line under the buttons shows the sounds fx asked for and the song cue.',
    }),
  );
  const game = createGame({ seed: 'gallery', modules: [landModule, fxModule] });
  const w = game.world;
  const fx = fxFor(w)!;
  const music = musicFor(w)!;

  const hero = w.heroes.spawn()!;
  Object.assign(hero, { id: w.nextId(), kind: 'huscarl', name: 'Wulf', level: 1, ...HERO });
  const stage: Stage = {
    w,
    house: placeBuilding(w, 'cot', HOUSE.tx, HOUSE.ty),
    site: null,
    hero,
    foe: 'wolf',
    foeBack: 0,
    next: 'wolf',
    raiders: [],
    terrors: [],
  };
  placeBuilding(w, 'minster', MINSTER.tx, MINSTER.ty);
  placeBuilding(w, 'tower', TOWER.tx, TOWER.ty);

  const sounds: string[] = [];
  w.events.on('sfx', (e) => {
    sounds.push(e.id);
    if (sounds.length > 6) sounds.shift();
  });
  w.events.emit('seasonChanged', { year: 1, season: 0 });

  const bar = el('div', { class: 'grid' });
  ACTIONS.forEach(([name, fire]) => {
    let n = 0;
    const b = el('button', { text: name });
    b.dataset.fx = name;
    b.addEventListener('click', () => fire(stage, n++));
    bar.append(b);
  });
  const winter = el('button', { text: 'winter on / off' });
  winter.dataset.fx = 'winter';
  winter.addEventListener('click', () => {
    w.cal.season = w.cal.season === 3 ? 0 : 3;
    w.events.emit('seasonChanged', { year: 1, season: w.cal.season });
  });
  bar.append(winter);
  const status = el('p', { class: 'label' });

  const { canvas, ctx } = pixelCanvas(WORLD_W, VIEW_H, g.zoom, INK);
  canvas.dataset.fx = 'canvas';
  const r = new CanvasRenderer(ctx);
  const [shakeLayer, fxLayer, overlayLayer] = fxModule.layers!;
  let acc = 0;
  g.animate((dt) => {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) {
      acc -= DT;
      game.step(DT);
    }
    const alpha = acc / DT;
    shakeLayer!.draw(w, r, alpha);
    for (const layer of landModule.layers ?? []) layer.draw(w, r, alpha);
    // A stand-in for the town view: it reads the pop and the flash the same way.
    const sorted = [...w.buildings].sort((a, b) => a.ty - b.ty);
    for (const b of sorted) {
      const size = b.kind === 'hall' ? 2 : 1;
      r.sprite(
        buildingSprite(w, b),
        tileCx(b.tx) + (size - 1) * (TILE / 2),
        MAP_Y + (b.ty + size) * TILE - buildingLift(w, b.id),
        { flash: buildingFlash(w, b.id) },
      );
    }
    r.sprite(HEROES.huscarl.sprite + (hero.level > 1 ? `_${hero.level}` : ''), HERO.x, HERO.y);
    if (w.time >= stage.foeBack) {
      stage.foe = stage.next;
      r.sprite(FOES[stage.foe].sprite, FOE.x, FOE.y, { flipX: true });
    }
    fxLayer!.draw(w, r, alpha);
    overlayLayer!.draw(w, r, alpha);
    status.textContent =
      `${SEASONS[w.cal.season]}  song: ${music.song || '—'}  fighting: ${music.fighting}  ` +
      `live: ${fx.live} (bursts ${fx.particles.count}, flakes ${fx.weather.flakes}, ` +
      `petals ${fx.weather.petals})  sfx: ${sounds.join(' ')}`;
  });
  root.append(bar, status, canvas);
});
