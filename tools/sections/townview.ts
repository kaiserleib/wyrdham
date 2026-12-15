// T10: the town view on a staged Meadowham. One of every building in summer and in winter,
// burning, haunted, idle and half-built ones, every foe and hero on parade, a duel, a boat,
// Hrimfang in the air and on a roof; then autumn's eve with the eyes in the trees, the
// preview rings and the bounty marks.
import '../../src/art';
import { BUILDINGS } from '../../src/content/buildings';
import { FOES } from '../../src/content/foes';
import { HEROES } from '../../src/content/heroes';
import { createGame, type Game } from '../../src/game/game';
import { landModule } from '../../src/game/land';
import { townviewModule } from '../../src/game/townview';
import { viewOf } from '../../src/game/view';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { INK } from '../../src/gfx/palette';
import { tileCx, tileIndex } from '../../src/sim/grid';
import {
  MAP_H,
  MAP_W,
  MAP_Y,
  TILE,
  type Building,
  type BuildingKind,
  type Foe,
  type FoeKind,
  type Hero,
  type HeroKind,
  type Season,
} from '../../src/sim/types';
import { placeBuilding, type World } from '../../src/sim/world';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const DT = 1 / 60;

function foot(ty: number): number {
  return MAP_Y + (ty + 1) * TILE;
}

function spawnFoe(w: World, kind: FoeKind, x: number, y: number, patch: Partial<Foe> = {}): Foe {
  const f = w.foes.spawn();
  if (!f) throw new Error('foe pool full');
  const def = FOES[kind];
  Object.assign(f, {
    id: w.nextId(),
    kind,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    state: 'approach',
    stateT: 0,
    targetTile: -1,
    targetHero: 0,
    attackT: 0,
    lairId: 1,
    loot: 0,
    flashT: 0,
    facing: 1,
    t: 0,
    ...patch,
  });
  return f;
}

function spawnHero(
  w: World,
  kind: HeroKind,
  level: 1 | 2 | 3,
  name: string,
  x: number,
  y: number,
  patch: Partial<Hero> = {},
): Hero {
  const h = w.heroes.spawn();
  if (!h) throw new Error('hero pool full');
  const def = HEROES[kind];
  Object.assign(h, {
    id: w.nextId(),
    kind,
    name,
    level,
    xp: 0,
    kills: 0,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    r: def.r,
    hp: def.hp,
    maxHp: def.hp,
    state: 'idle',
    stateT: 0,
    targetFoe: 0,
    targetLair: 0,
    homeTile: 0,
    attackT: 0,
    flashT: 0,
    facing: 1,
    lifeT: 0,
    t: 0,
    ...patch,
  });
  return h;
}

interface Patrol {
  body: Foe | Hero;
  x0: number;
  x1: number;
  speed: number;
}

interface Stage {
  game: Game;
  patrols: Patrol[];
  /** Standing fighters whose blows the stage counts out. */
  duel: { body: Foe | Hero; every: number }[];
}

function build(w: World, kind: BuildingKind, tx: number, ty: number, staffed = true): Building {
  const b = placeBuilding(w, kind, tx, ty);
  if (staffed) b.staff = BUILDINGS[kind].workers;
  return b;
}

function stage(season: Season, extras: 'parade' | 'eve'): Stage {
  const game = createGame({
    seed: 'gallery',
    shire: 'meadowham',
    modules: [landModule, townviewModule],
  });
  const w = game.world;
  w.cal.season = season;
  w.cal.day = extras === 'eve' ? 13 : 5;
  w.events.emit('seasonChanged', { year: 1, season });
  w.town.folk = 36;
  const patrols: Patrol[] = [];
  const duel: Stage['duel'] = [];

  build(w, 'woodcutter', 2, 2);
  const tower = build(w, 'tower', 4, 2);
  build(w, 'fisher', 5, 2);
  build(w, 'cot', 1, 3);
  build(w, 'cot', 2, 3).level = 2;
  build(w, 'cot', 3, 3).level = 3;
  build(w, 'well', 4, 3);
  build(w, 'farm', 5, 3);
  build(w, 'alehouse', 0, 4);
  build(w, 'market', 1, 4);
  build(w, 'minster', 2, 4);
  build(w, 'smithy', 5, 4);
  build(w, 'lodge', 0, 7);
  build(w, 'hide', 1, 7);
  build(w, 'runestone', 2, 7);
  placeBuilding(w, 'cot', 3, 7, 2);
  const singed = build(w, 'cot', 4, 7);
  singed.hp = singed.maxHp * 0.5;
  const burning = build(w, 'cot', 5, 7);
  burning.level = 2;
  burning.hp = burning.maxHp * 0.2;
  const haunted = build(w, 'cot', 0, 8);
  haunted.level = 2;
  haunted.hauntT = 1e9;
  build(w, 'farm', 2, 8, false);
  build(w, 'cot', 8, 3);
  build(w, 'farm', 9, 3);
  // Rubble where a market stood.
  w.events.emit('buildingDestroyed', { id: 0, kind: 'market', tx: 4, ty: 8 });

  if (extras === 'eve') {
    const view = viewOf(w);
    view.selected = tileIndex(3, 4);
    view.preview = 'alehouse';
    const den = w.lairs[0];
    if (den) {
      den.hp = den.maxHp * 0.5;
      w.bounties.push({ target: 'lair', targetId: den.id, silver: 40 });
    }
    const wolf = spawnFoe(w, 'wolf', 80, foot(9) - 6, { hp: 5 });
    w.bounties.push({ target: 'foe', targetId: wolf.id, silver: 20 });
    patrols.push({ body: wolf, x0: 70, x1: 130, speed: FOES.wolf.speed });
    const hurt = spawnHero(w, 'huscarl', 3, 'Hild', 110, foot(10) - 4, { hp: 20 });
    patrols.push({ body: hurt, x0: 84, x1: 136, speed: HEROES.huscarl.speed });
    return { game, patrols, duel };
  }

  // Heroes up the east bank, foes down it, terrors along the south.
  const heroes: readonly (readonly [HeroKind, 1 | 2 | 3, string])[] = [
    ['huscarl', 1, 'Wulfgar'],
    ['huscarl', 2, 'Hild'],
    ['huscarl', 3, 'Godric'],
    ['hunter', 1, 'Wyn'],
    ['hunter', 2, 'Tata'],
    ['hunter', 3, 'Tola'],
    ['fyrd', 1, ''],
  ];
  heroes.forEach(([kind, level, name], i) => {
    const y = MAP_Y + 14 + i * 13;
    const h = spawnHero(w, kind, level, name, 196 + ((i * 11) % 36), y);
    patrols.push({ body: h, x0: 192, x1: 234, speed: HEROES[kind].speed });
  });
  (['wolf', 'wight', 'raider', 'ettin'] as const).forEach((kind, i) => {
    const y = foot(4) + 10 + i * 20;
    const f = spawnFoe(w, kind, 200 + i * 8, y, i === 0 ? { hp: 6 } : {});
    patrols.push({ body: f, x0: 194, x1: 232, speed: FOES[kind].speed });
  });
  (['greyback', 'barrowking', 'skarde', 'grumgrim'] as const).forEach((kind, i) => {
    const y = foot(10) - 4 + (i % 2) * 22;
    const f = spawnFoe(w, kind, 80 + i * 14, y, { lairId: kind === 'skarde' ? 0 : 1 });
    patrols.push({ body: f, x0: 76, x1: 134, speed: FOES[kind].speed });
  });

  // A duel on the green: the blows are counted out by the stage.
  const raider = spawnFoe(w, 'raider', 136, foot(8) - 6, { state: 'fight', facing: -1, hp: 14 });
  const carl = spawnHero(w, 'huscarl', 2, 'Beorn', 124, foot(8) - 6, {
    state: 'defend',
    targetFoe: raider.id,
    hp: 40,
  });
  raider.targetHero = carl.id;
  duel.push({ body: raider, every: FOES.raider.attackEvery });
  duel.push({ body: carl, every: HEROES.huscarl.attackEvery });
  const ettin = spawnFoe(w, 'ettin', 150, foot(9) + 12, { state: 'act', facing: -1 });
  duel.push({ body: ettin, every: FOES.ettin.attackEvery });

  // Meadowham has no landing of its own: borrow a bend of the river for the boat.
  w.map.landings.push(tileIndex(7, 8));
  // Hrimfang twice: on the tower's roof, and over the hall.
  spawnFoe(w, 'hrimfang', tileCx(tower.tx), foot(tower.ty), {
    state: 'act',
    targetTile: tileIndex(tower.tx, tower.ty),
    hp: 320,
  });
  const flier = spawnFoe(w, 'hrimfang', 60, foot(6), { state: 'air', hp: 320 });
  patrols.push({ body: flier, x0: 40, x1: 150, speed: FOES.hrimfang.speed });
  return { game, patrols, duel };
}

function advance(s: Stage, dt: number): void {
  for (const p of s.patrols) {
    const b = p.body;
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.facing * p.speed * dt;
    if (b.x > p.x1) b.facing = -1;
    else if (b.x < p.x0) b.facing = 1;
    b.t += dt;
  }
  for (const d of s.duel) {
    d.body.prevX = d.body.x;
    d.body.prevY = d.body.y;
    d.body.t += dt;
    d.body.attackT -= dt;
    if (d.body.attackT <= 0) d.body.attackT = d.every;
  }
  // The rubble lies its ten seconds, the plot is bare for two, and the market falls again.
  const t = s.game.world.time;
  if (Math.floor(t / 12) !== Math.floor((t + dt) / 12)) {
    s.game.world.events.emit('buildingDestroyed', { id: 0, kind: 'market', tx: 4, ty: 8 });
  }
  s.game.step(dt);
}

registerGallerySection(
  'Town view',
  (root, g) => {
    root.append(
      el('p', {
        class: 'label',
        text: 'Summer, winter, and the last days of autumn (eyes round the den, an alehouse previewed at the cursor, silver on the den and a wolf). Everything is sorted by its feet.',
      }),
    );
    const scenes: readonly (readonly [Season, 'parade' | 'eve'])[] = [
      [1, 'parade'],
      [3, 'parade'],
      [2, 'eve'],
    ];
    const row = el('div', { class: 'row' });
    const views = scenes.map(([season, extras]) => {
      const s = stage(season, extras);
      // Let the street fill before the first frame.
      for (let i = 0; i < 300; i++) advance(s, DT);
      const { canvas, ctx } = pixelCanvas(MAP_W, MAP_H, g.zoom, INK);
      row.append(canvas);
      const r = new CanvasRenderer(ctx);
      // The layers draw in playfield coordinates; shift the map to the canvas's top.
      r.offsetY = -MAP_Y;
      return { s, r };
    });
    root.append(row);
    let acc = 0;
    g.animate((dt) => {
      acc = Math.min(acc + dt, 0.1);
      while (acc >= DT) {
        acc -= DT;
        for (const v of views) advance(v.s, DT);
      }
      for (const v of views) v.s.game.render(v.r, 1);
    });
  },
  30,
);
