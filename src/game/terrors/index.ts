// The five terrors: each shire's named foe, arriving in the last autumn.
// Rules: docs/design.md → "Terrors". The foes system skips terror kinds; this one drives
// them, and leaves their followings (wolves, wights, sea-wolves) to the foes system.

import { FOES, TERROR_RULES } from '../../content/foes';
import { findFoe } from '../../sim/combat';
import { tileCx, tileCy, tileTx, tileTy } from '../../sim/grid';
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_W,
  MAP_X,
  MAP_Y,
  TILE,
  type Foe,
  type FoeKind,
  type Lair,
  type LairKind,
  type Terrain,
} from '../../sim/types';
import { reignYears, type System, type World } from '../../sim/world';
import { spawnFoe } from '../foes';
import type { GameModule } from '../module';
import {
  barrowking,
  boatLanding,
  greyback,
  grumgrim,
  hrimfang,
  landCrew,
  skarde,
  spawnPack,
} from './behaviour';
import { begin } from './moves';
import { extraOf, stateOf } from './state';

/** The terror, while it lives. */
export function terrorOf(w: World): Foe | null {
  const f = findFoe(w, w.terror.foeId);
  return f && FOES[f.kind].terror ? f : null;
}

// Where it comes from, written by `entry`.
let entryX = 0;
let entryY = 0;
let entryLair = 0;

function isEdge(tx: number, ty: number): boolean {
  return tx === 0 || ty === 0 || tx === MAP_COLS - 1 || ty === MAP_ROWS - 1;
}

/** A random plot of `terrain` on the map's edge, or -1. */
function edgePlot(w: World, terrain: Terrain): number {
  let found = -1;
  let n = 0;
  for (let i = 0; i < w.map.terrain.length; i++) {
    if (w.map.terrain[i] !== terrain || !isEdge(tileTx(i), tileTy(i))) continue;
    n++;
    if (w.rng.next() * n < 1) found = i;
  }
  return found;
}

function topEdge(w: World): void {
  entryX = w.rng.range(MAP_X + TILE, MAP_X + MAP_W - TILE);
  entryY = MAP_Y + 2;
}

/** From its lair if that still stands, else from an edge plot of `terrain`, else the top edge. */
function fromLair(w: World, kind: LairKind, terrain: Terrain | null): void {
  for (let i = 0; i < w.lairs.length; i++) {
    const l = w.lairs[i] as Lair;
    if (l.kind !== kind || l.cleared) continue;
    entryX = tileCx(l.tx);
    entryY = tileCy(l.ty);
    entryLair = l.id;
    return;
  }
  const plot = terrain ? edgePlot(w, terrain) : -1;
  if (plot < 0) {
    topEdge(w);
    return;
  }
  entryX = tileCx(tileTx(plot));
  entryY = tileCy(tileTy(plot));
}

function entry(w: World, kind: FoeKind): void {
  entryLair = 0;
  switch (kind) {
    case 'greyback':
      fromLair(w, 'den', 'forest');
      break;
    case 'barrowking':
      fromLair(w, 'barrow', null);
      break;
    case 'grumgrim':
      fromLair(w, 'cave', 'rock');
      break;
    case 'skarde': {
      const plot = boatLanding(w, 0);
      if (plot < 0) {
        // No landing in this shire: he comes up from the south.
        entryX = w.rng.range(MAP_X + TILE, MAP_X + MAP_W - TILE);
        entryY = MAP_Y + MAP_ROWS * TILE - 2;
      } else {
        entryX = tileCx(tileTx(plot));
        entryY = tileCy(tileTy(plot));
      }
      break;
    }
    default:
      // Hrimfang, out of the sky.
      entryX = w.rng.range(MAP_X + TILE, MAP_X + MAP_W - TILE);
      entryY = MAP_Y - TERROR_RULES.hrimfang.entryPx;
  }
}

/** Puts the shire's terror on the map. False if the pool had no room (it tries again). */
function arrive(w: World): boolean {
  if (w.foes.count >= w.foes.capacity) return false;
  const kind = w.shire.terror;
  if (!FOES[kind].terror) return false;
  entry(w, kind);
  const f = spawnFoe(w, kind, entryX, entryY, entryLair);
  if (!f) return false;
  // A shire's stronger form of its terror. Its following keeps its own stats.
  const hpMul = w.shire.terrorMul?.hp ?? 1;
  if (hpMul !== 1) {
    f.maxHp = Math.round(f.maxHp * hpMul);
    f.hp = f.maxHp;
  }
  const ex = extraOf(stateOf(w), f, true);
  w.terror.foeId = f.id;
  w.terror.arrived = true;
  w.terror.slain = false;
  if (kind === 'hrimfang') f.state = 'air';
  else if (kind === 'greyback') {
    spawnPack(w, f);
    w.events.emit('sfx', { id: 'wolf', x: f.x });
  } else if (kind === 'skarde') {
    ex.boats = 1;
    landCrew(w, f.x, f.y);
  }
  w.events.emit('terrorArrived', { id: f.id, kind });
  return true;
}

function due(w: World): boolean {
  const cal = w.cal;
  if (cal.year < reignYears(w.shire)) return false;
  return (
    cal.season > TERROR_RULES.season ||
    (cal.season === TERROR_RULES.season && cal.day >= TERROR_RULES.day)
  );
}

const terrorsSystem: System = {
  name: 'terrors',
  update(w, dt) {
    if (w.phase !== 'play') return;
    // Checked every tick, not on `dayPassed`, so a reign joined after the day (`?t=`) gets it at once.
    if (!w.terror.arrived && due(w)) arrive(w);
    const st = stateOf(w);
    const n = w.foes.count;
    for (let i = 0; i < n; i++) {
      const f = w.foes.items[i] as Foe;
      if (!f.active || !FOES[f.kind].terror) continue;
      const ex = extraOf(st, f);
      begin(f, dt);
      switch (f.kind) {
        case 'greyback':
          greyback(w, f, ex, dt);
          break;
        case 'barrowking':
          barrowking(w, f, ex, dt);
          break;
        case 'skarde':
          skarde(w, f, ex, dt);
          break;
        case 'grumgrim':
          grumgrim(w, f, ex, dt);
          break;
        case 'hrimfang':
          hrimfang(w, f, ex, dt);
          break;
        default:
      }
    }
  },
};

export const terrorsModule: GameModule = {
  name: 'terrors',
  init(w) {
    stateOf(w);
    w.events.on('foeDied', (e) => {
      if (e.id !== w.terror.foeId || !w.terror.arrived || w.terror.slain) return;
      w.terror.slain = true;
      w.events.emit('terrorSlain', { kind: e.kind, byHero: e.byHero });
    });
  },
  systems: [terrorsSystem],
};
