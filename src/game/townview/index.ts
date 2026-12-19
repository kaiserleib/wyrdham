// The town view: everything standing or moving on the map, drawn back to front. It reads
// the world and never writes it; what it remembers (flashes, rubble, the decorative folk)
// lives in its own per-world state.
import { CAL } from '../../content/economy';
import { FOES } from '../../content/foes';
import { terrorTitle } from '../../content/shires2';
import { lerp } from '../../engine/math';
import { FLAME, GOLDLEAF, INK, MADDER, MEADOW, WHITE } from '../../gfx/palette';
import type { Renderer, SpriteOpts, TextOpts } from '../../gfx/renderer';
import { getSpriteEntry } from '../../gfx/sprite';
import { inMap, plotDist, tileCx, tileCy, tileIndex, tileTx, tileTy } from '../../sim/grid';
import { isWorking, rangeOf } from '../../sim/queries';
import {
  MAP_X,
  MAP_Y,
  TILE,
  TILE_COUNT,
  WORLD_W,
  type Bounty,
  type Building,
  type BuildingKind,
  type Foe,
  type FoeKind,
  type Hero,
  type Lair,
  type Season,
} from '../../sim/types';
import type { DrawLayer, System, World } from '../../sim/world';
import { seasonAtRow } from '../land';
import type { GameModule } from '../module';
import { viewOf } from '../view';
import {
  D_BOAT,
  D_BUILDING,
  D_FOE,
  D_FOLK,
  D_HERO,
  D_LAIR,
  D_RUBBLE,
  clearList,
  createDrawList,
  pushSorted,
  type DrawList,
} from './drawlist';
import {
  createFolk,
  noteArrival,
  noteDeparture,
  updateFolk,
  type FolkState,
  type Walker,
} from './folk';
import {
  HRIMFANG_PERCH,
  RUBBLE_SPRITE,
  buildingFrame,
  buildingSprite,
  fireCount,
  foeHasHit,
  foeSprite,
  heroSprite,
  lairSprite,
  showsSmoke,
  showsZzz,
} from './sprites';

export { D_BOAT, D_BUILDING, D_FOE, D_FOLK, D_HERO, D_LAIR, D_RUBBLE } from './drawlist';
export type { DrawList } from './drawlist';
export { folkWanted } from './folk';
export {
  buildingFrame,
  buildingSprite,
  fireCount,
  foeSprite,
  heroSprite,
  lairSprite,
  showsSmoke,
  showsZzz,
} from './sprites';

/** Ticks a hit building is drawn white, and ticks a finished one stands 2 px tall. */
const FLASH_TICKS = 2;
const POP_TICKS = 3;
const POP_PX = 2;
export const RUBBLE_SECONDS = 10;
/** Seconds the `_hit` pose is held after a blow. */
export const HIT_SECONDS = 0.2;
/** A walker this close to its next blow raises its arm. */
const WINDUP_SECONDS = 0.15;
/** Hrimfang flies this far above the spot it is over. */
export const AIR_LIFT = 30;
/** Perched on a building, it sits this far up the roof. */
export const PERCH_LIFT = 10;
/** A tap this near a foe or hero picks it. */
export const PICK_RADIUS = 10;
/** Wolves' eyes show in the trees for this many days before winter. */
export const EYES_DAYS = 3;

const WALK_FPS = 6;
const BUMPS = 8;
const RUBBLE = 16;
/** Twice the foe pool: every sea-wolf ashore, and the ones before them. */
const BOAT_LOG = 64;
const AUTUMN: Season = 2;

interface Track {
  id: number;
  /** `attackT` at the last tick: a jump upward is a blow struck. */
  last: number;
  hitT: number;
}

interface TownviewState {
  folk: FolkState;
  /** Buildings flashing or popping, by id (0 = free slot). */
  bumpId: Int32Array;
  bumpFlash: Uint8Array;
  bumpPop: Uint8Array;
  /** Where rubble lies and for how much longer. */
  rubbleTile: Int16Array;
  rubbleT: Float32Array;
  /** One per pool slot, made the first time the slot is seen and then reused. */
  tracks: Map<Foe | Hero, Track>;
  /** Which landing each sea-borne foe came ashore at: a ring of the last `BOAT_LOG`. */
  boatFoe: Int32Array;
  boatAt: Int8Array;
  boatNext: number;
  list: DrawList;
}

const states = new WeakMap<World, TownviewState>();

function stateOf(w: World): TownviewState {
  let s = states.get(w);
  if (!s) {
    s = {
      folk: createFolk(w.run.seed),
      bumpId: new Int32Array(BUMPS),
      bumpFlash: new Uint8Array(BUMPS),
      bumpPop: new Uint8Array(BUMPS),
      rubbleTile: new Int16Array(RUBBLE).fill(-1),
      rubbleT: new Float32Array(RUBBLE),
      tracks: new Map(),
      boatFoe: new Int32Array(BOAT_LOG),
      boatAt: new Int8Array(BOAT_LOG),
      boatNext: 0,
      list: createDrawList(),
    };
    states.set(w, s);
  }
  return s;
}

// --- What the events leave behind ---

function bumpSlot(s: TownviewState, id: number): number {
  let free = 0;
  for (let i = 0; i < BUMPS; i++) {
    if (s.bumpId[i] === id) return i;
    if (s.bumpId[i] === 0) free = i;
  }
  s.bumpFlash[free] = 0;
  s.bumpPop[free] = 0;
  s.bumpId[free] = id;
  return free;
}

function bumpOf(s: TownviewState, id: number): number {
  for (let i = 0; i < BUMPS; i++) if (s.bumpId[i] === id) return i;
  return -1;
}

function addRubble(s: TownviewState, tile: number): void {
  // The plot's own heap if it has one, else a spent slot, else the oldest heap goes.
  let slot = 0;
  for (let i = 0; i < RUBBLE; i++) {
    if (s.rubbleTile[i] === tile) {
      slot = i;
      break;
    }
    if ((s.rubbleT[i] as number) < (s.rubbleT[slot] as number)) slot = i;
  }
  s.rubbleTile[slot] = tile;
  s.rubbleT[slot] = RUBBLE_SECONDS;
}

function isSeaborne(kind: FoeKind): boolean {
  return kind === 'raider' || kind === 'skarde';
}

function nearestLanding(w: World, x: number, y: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < w.map.landings.length; i++) {
    const tile = w.map.landings[i] as number;
    const dx = tileCx(tileTx(tile)) - x;
    const dy = tileCy(tileTy(tile)) - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// --- The tick: only this module's own memory moves ---

function trackBlows(s: TownviewState, e: Foe | Hero, dt: number): void {
  let t = s.tracks.get(e);
  if (!t) {
    t = { id: 0, last: 0, hitT: 0 };
    s.tracks.set(e, t);
  }
  if (t.id !== e.id) {
    t.id = e.id;
    t.last = e.attackT;
    t.hitT = 0;
    return;
  }
  if (e.attackT > t.last + 0.05) t.hitT = HIT_SECONDS;
  else if (t.hitT > 0) t.hitT -= dt;
  t.last = e.attackT;
}

const townviewSystem: System = {
  name: 'townview',
  update(w, dt) {
    const s = stateOf(w);
    for (let i = 0; i < BUMPS; i++) {
      if (s.bumpId[i] === 0) continue;
      const flash = s.bumpFlash[i] as number;
      const pop = s.bumpPop[i] as number;
      if (flash > 0) s.bumpFlash[i] = flash - 1;
      if (pop > 0) s.bumpPop[i] = pop - 1;
      if (s.bumpFlash[i] === 0 && s.bumpPop[i] === 0) s.bumpId[i] = 0;
    }
    for (let i = 0; i < RUBBLE; i++) {
      if ((s.rubbleT[i] as number) > 0) s.rubbleT[i] = (s.rubbleT[i] as number) - dt;
    }
    for (let i = 0; i < w.foes.count; i++) {
      const f = w.foes.items[i] as Foe;
      if (f.active) trackBlows(s, f, dt);
    }
    for (let i = 0; i < w.heroes.count; i++) {
      const h = w.heroes.items[i] as Hero;
      if (h.active) trackBlows(s, h, dt);
    }
    updateFolk(w, s.folk, dt);
  },
};

// --- Drawing ---

// One options object for every sprite call, one per kind of text: the draw path allocates nothing.
const opt: SpriteOpts = { frame: 0, flash: false, flipX: false, alpha: 1 };
const NAME_TEXT: TextOpts = { color: WHITE, align: 'center', font: 'small' };
const COIN_TEXT: TextOpts = { color: GOLDLEAF.hot, align: 'left', font: 'small' };
const TERROR_TEXT: TextOpts = { color: WHITE, align: 'center' };
const TERROR_NAMES = new Map<FoeKind, string>();
const numbers = new Map<number, string>();

function numStr(n: number): string {
  let s = numbers.get(n);
  if (s === undefined) {
    s = String(n);
    numbers.set(n, s);
  }
  return s;
}

function sprite(
  r: Renderer,
  id: string,
  x: number,
  y: number,
  frame = 0,
  flash = false,
  flipX = false,
  alpha = 1,
): void {
  opt.frame = frame;
  opt.flash = flash;
  opt.flipX = flipX;
  opt.alpha = alpha;
  r.sprite(id, x, y, opt);
}

function heightOf(id: string): number {
  // The registry, not the baked sheet: the layers then draw without a canvas (tests).
  return getSpriteEntry(id)?.h ?? TILE;
}

function outline(r: Renderer, x: number, y: number, w: number, h: number, color: string): void {
  r.rect(x, y, w, 1, color);
  r.rect(x, y + h - 1, w, 1, color);
  r.rect(x, y + 1, 1, h - 2, color);
  r.rect(x + w - 1, y + 1, 1, h - 2, color);
}

/** A thin bar centred on `cx`: an ink bed, the fill in green, gold or madder by how much is left. */
function hpBar(r: Renderer, cx: number, y: number, width: number, hp: number, max: number): void {
  const share = max > 0 ? Math.max(0, Math.min(1, hp / max)) : 0;
  const x = Math.round(cx - width / 2);
  r.rect(x - 1, y - 1, width + 2, 3, INK);
  const fill = Math.max(1, Math.round(width * share));
  const color = share < 0.3 ? MADDER.light : share < 0.6 ? GOLDLEAF.base : MEADOW.light;
  r.rect(x, y, fill, 1, color);
}

function footOf(b: Building): number {
  return MAP_Y + (b.ty + (b.kind === 'hall' ? 2 : 1)) * TILE;
}

function centreOf(b: Building): number {
  return MAP_X + b.tx * TILE + (b.kind === 'hall' ? TILE : TILE / 2);
}

/** The row whose season a building wears (the hall: its lower row, where its feet are). */
function rowOf(b: Building): number {
  return b.kind === 'hall' ? b.ty + 1 : b.ty;
}

function isAir(f: Foe): boolean {
  return f.state === 'air';
}

function bountyOn(w: World, target: Bounty['target'], id: number): number {
  let silver = 0;
  for (let i = 0; i < w.bounties.length; i++) {
    const b = w.bounties[i] as Bounty;
    if (b.target === target && b.targetId === id) silver += b.silver;
  }
  return silver;
}

/** A coin and the silver on its head, centred above (cx, y). */
function bountyMark(r: Renderer, cx: number, y: number, silver: number): void {
  const str = numStr(Math.floor(silver));
  const x = Math.round(cx) - 2 * str.length - 3;
  r.rect(x, y + 1, 5, 3, GOLDLEAF.outline);
  r.rect(x + 1, y, 3, 5, GOLDLEAF.outline);
  r.rect(x + 1, y + 1, 3, 3, GOLDLEAF.base);
  r.rect(x + 1, y + 1, 1, 1, GOLDLEAF.hot);
  r.text(str, x + 7, y, COIN_TEXT);
}

/**
 * Fills the world's draw list: everything with feet on the map, back to front. Hrimfang
 * in the air is left out (the sky layer draws it). Returned for tests; the list is reused.
 */
export function buildDrawList(w: World): DrawList {
  const s = stateOf(w);
  const l = s.list;
  clearList(l);

  for (let i = 0; i < RUBBLE; i++) {
    const tile = s.rubbleTile[i] as number;
    if ((s.rubbleT[i] as number) <= 0 || tile < 0 || w.map.building[tile]) continue;
    pushSorted(l, D_RUBBLE, i, MAP_Y + (tileTy(tile) + 1) * TILE);
  }
  for (let i = 0; i < w.buildings.length; i++) {
    pushSorted(l, D_BUILDING, i, footOf(w.buildings[i] as Building));
  }
  for (let i = 0; i < w.lairs.length; i++) {
    pushSorted(l, D_LAIR, i, MAP_Y + ((w.lairs[i] as Lair).ty + 1) * TILE);
  }

  // A boat lies at every landing some living sea-wolf came ashore at. One we never saw land
  // (no `foeSpawned` reached us) puts a boat at them all.
  const landings = w.map.landings;
  let boats = 0;
  let unknown = false;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active || f.lairId !== 0 || !isSeaborne(f.kind)) continue;
    let at = -1;
    for (let j = 0; j < BOAT_LOG; j++) {
      if (s.boatFoe[j] === f.id) {
        at = s.boatAt[j] as number;
        break;
      }
    }
    if (at < 0) unknown = true;
    else boats |= 1 << at;
  }
  for (let i = 0; i < landings.length && i < 31; i++) {
    if (!unknown && (boats & (1 << i)) === 0) continue;
    pushSorted(l, D_BOAT, i, MAP_Y + (tileTy(landings[i] as number) + 1) * TILE - 4);
  }

  const walkers = s.folk.walkers;
  for (let i = 0; i < walkers.length; i++) {
    const wk = walkers[i] as Walker;
    if (wk.active) pushSorted(l, D_FOLK, i, wk.y);
  }
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active) pushSorted(l, D_HERO, i, h.y);
  }
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (f.active && !isAir(f)) pushSorted(l, D_FOE, i, f.y);
  }
  return l;
}

function drawBuilding(w: World, s: TownviewState, r: Renderer, b: Building): void {
  const season = seasonAtRow(w, rowOf(b));
  const id = buildingSprite(b.kind, b.level, season, b.buildT > 0);
  const cx = centreOf(b);
  const bump = bumpOf(s, b.id);
  const foot = footOf(b) - (bump >= 0 && (s.bumpPop[bump] as number) > 0 ? POP_PX : 0);
  const flash = bump >= 0 && (s.bumpFlash[bump] as number) > 0;
  // The hall's door and the forge flicker like firelight, not like a blinker.
  const glow = Math.sin(w.time * 5 + b.id) + Math.sin(w.time * 1.7) > 0.3 ? 1 : 0;
  sprite(r, id, cx, foot, buildingFrame(b, season, isWorking(b), glow), flash);

  const h = heightOf(id);
  const hall = b.kind === 'hall';
  if (showsSmoke(b, season)) {
    // Three puffs a third of a cycle apart, each growing and thinning as it climbs.
    const sx = cx + (hall ? -1 : 2);
    const top = foot - h + (hall ? 8 : 2);
    for (let i = 0; i < 3; i++) {
      const p = (w.time * 0.45 + i / 3 + b.id * 0.37) % 1;
      const drift = p > 0.66 ? 2 : p > 0.33 ? 1 : 0;
      sprite(r, 'fx_smoke', sx + drift, top - p * 18, Math.min(2, Math.floor(p * 3)));
    }
  }
  const fires = fireCount(b.hp, b.maxHp);
  if (fires > 0) {
    const f = Math.floor(w.time * 8) + b.id;
    sprite(r, 'fx_fire', cx - (hall ? 11 : 2), foot - (hall ? 30 : Math.round(h * 0.6)), f);
    if (fires > 1) {
      sprite(r, 'fx_fire', cx + (hall ? 12 : 5), foot - (hall ? 36 : Math.round(h * 0.75)), f + 1);
    }
  }
  if (b.hauntT > 0) {
    // Over its own roof: any higher and it haunts the house behind.
    sprite(r, 'fx_haunt', cx, foot - h + 3 + Math.sin(w.time * 3 + b.id), Math.floor(w.time * 3));
  }
}

function hitPose(s: TownviewState, e: Foe | Hero): boolean {
  const t = s.tracks.get(e);
  return t !== undefined && t.id === e.id && t.hitT > 0;
}

function moved(e: Foe | Hero): boolean {
  return Math.abs(e.x - e.prevX) + Math.abs(e.y - e.prevY) > 0.001;
}

function drawHero(s: TownviewState, r: Renderer, h: Hero, alpha: number): void {
  const x = lerp(h.prevX, h.x, alpha);
  const y = lerp(h.prevY, h.y, alpha);
  const blow = hitPose(s, h);
  const still = !moved(h);
  const windup =
    !blow &&
    still &&
    (h.targetFoe !== 0 || h.targetLair !== 0) &&
    h.attackT > 0 &&
    h.attackT <= WINDUP_SECONDS;
  const hit = blow || windup;
  const f = hit ? (blow ? 1 : 0) : still ? 0 : Math.floor(h.t * WALK_FPS);
  sprite(r, heroSprite(h.kind, h.level, hit), x, y, f, h.flashT > 0, h.facing < 0);
}

function drawFoe(w: World, s: TownviewState, r: Renderer, f: Foe, alpha: number): void {
  const x = lerp(f.prevX, f.x, alpha);
  const y = lerp(f.prevY, f.y, alpha);
  const flash = f.flashT > 0;
  const flip = f.facing < 0;
  if (f.kind === 'hrimfang') {
    // On a roof, not in front of the door.
    const lift = f.targetTile >= 0 && w.map.building[f.targetTile] ? PERCH_LIFT : 0;
    const breath = f.state === 'act' ? Math.floor(f.t * 4) : 0;
    sprite(r, HRIMFANG_PERCH, x, y - lift, breath, flash, flip);
    return;
  }
  const strikes = foeHasHit(f.kind);
  const blow = strikes && hitPose(s, f);
  const still = !moved(f);
  const windup =
    !blow &&
    strikes &&
    still &&
    (f.state === 'fight' || f.state === 'act') &&
    f.attackT > 0 &&
    f.attackT <= WINDUP_SECONDS;
  const hit = blow || windup;
  // Wights drift and wolves worry at things: only what marches stands still between steps.
  const step = still && strikes ? 0 : Math.floor(f.t * WALK_FPS);
  sprite(r, foeSprite(f.kind, hit), x, y, hit ? (blow ? 1 : 0) : step, flash, flip);
}

function drawSorted(w: World, s: TownviewState, r: Renderer, alpha: number): void {
  const l = buildDrawList(w);
  for (let k = 0; k < l.n; k++) {
    const e = l.order[k] as number;
    const ref = l.ref[e] as number;
    switch (l.type[e]) {
      case D_RUBBLE: {
        const tile = s.rubbleTile[ref] as number;
        sprite(r, RUBBLE_SPRITE, tileCx(tileTx(tile)), MAP_Y + (tileTy(tile) + 1) * TILE);
        break;
      }
      case D_BUILDING:
        drawBuilding(w, s, r, w.buildings[ref] as Building);
        break;
      case D_LAIR: {
        const lair = w.lairs[ref] as Lair;
        const id = lairSprite(lair.kind, lair.cleared);
        sprite(r, id, tileCx(lair.tx), MAP_Y + (lair.ty + 1) * TILE);
        break;
      }
      case D_BOAT: {
        const tile = w.map.landings[ref] as number;
        const bob = Math.floor(w.time * 1.5 + ref * 0.5);
        sprite(r, 'foe_boat', tileCx(tileTx(tile)), MAP_Y + (tileTy(tile) + 1) * TILE - 4, bob);
        break;
      }
      case D_FOLK: {
        const wk = s.folk.walkers[ref] as Walker;
        const x = lerp(wk.prevX, wk.x, alpha);
        const y = lerp(wk.prevY, wk.y, alpha);
        const step = wk.moving ? Math.floor(wk.t * WALK_FPS) : 0;
        sprite(r, wk.sprite, x, y, step, false, wk.facing < 0);
        break;
      }
      case D_HERO:
        drawHero(s, r, w.heroes.items[ref] as Hero, alpha);
        break;
      case D_FOE:
        drawFoe(w, s, r, w.foes.items[ref] as Foe, alpha);
        break;
    }
  }
}

/** Yellow eyes in the trees round an uncleared den, the last days before the wolves come. */
function drawEyes(w: World, r: Renderer): void {
  if (w.cal.season !== AUTUMN || w.cal.day < CAL.daysPerSeason - EYES_DAYS) return;
  for (let i = 0; i < w.lairs.length; i++) {
    const lair = w.lairs[i] as Lair;
    if (lair.kind !== 'den' || lair.cleared) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = lair.tx + dx;
        const ty = lair.ty + dy;
        if ((dx === 0 && dy === 0) || !inMap(tx, ty)) continue;
        if (w.map.terrain[tileIndex(tx, ty)] !== 'forest') continue;
        // Each pair blinks on its own beat, and sits somewhere of its own under the crowns.
        const n = tx * 7 + ty * 13;
        const blink = (w.time * 1.3 + n * 0.37) % 2.5 < 0.2 ? 1 : 0;
        sprite(r, 'fx_eyes', tileCx(tx) + (n % 9) - 4, tileCy(ty) + 5 + (n % 4), blink);
      }
    }
  }
}

function serves(kind: BuildingKind): boolean {
  return kind === 'well' || kind === 'alehouse' || kind === 'minster' || kind === 'market';
}

/**
 * Would a `kind` raised on plot (tx, ty) touch building `b`? A well, alehouse, minster or
 * market touches the houses in its reach; a cot is touched by each of those that reaches it.
 */
export function previewTouches(
  w: World,
  kind: BuildingKind,
  b: Building,
  tx: number,
  ty: number,
): boolean {
  if (serves(kind)) return b.kind === 'cot' && plotDist(b.tx, b.ty, tx, ty) <= rangeOf(w, kind);
  if (kind === 'cot') return serves(b.kind) && plotDist(b.tx, b.ty, tx, ty) <= rangeOf(w, b.kind);
  return false;
}

function drawRings(w: World, r: Renderer): void {
  const view = viewOf(w);
  const kind = view.preview;
  if (kind === null || view.selected < 0 || view.selected >= TILE_COUNT) return;
  const tx = tileTx(view.selected);
  const ty = tileTy(view.selected);
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (!previewTouches(w, kind, b, tx, ty)) continue;
    outline(r, MAP_X + b.tx * TILE, MAP_Y + b.ty * TILE, TILE, TILE, GOLDLEAF.hot);
  }
}

/** Bars, marks and names: drawn after everything standing, so a roof in front never hides them. */
function drawMarks(w: World, r: Renderer, alpha: number): void {
  const fyrd = w.moot.fyrdT > 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    const cx = centreOf(b);
    const foot = footOf(b);
    if (showsZzz(b, fyrd)) {
      const h = heightOf(buildingSprite(b.kind, b.level, 0, false));
      sprite(r, 'fx_zzz', cx + 6, foot - h + 3, Math.floor(w.time * 2 + b.id));
    }
    if (b.hp < b.maxHp) hpBar(r, cx, foot - 2, b.kind === 'hall' ? 32 : 16, b.hp, b.maxHp);
  }
  for (let i = 0; i < w.lairs.length; i++) {
    const lair = w.lairs[i] as Lair;
    if (lair.cleared) continue;
    const cx = tileCx(lair.tx);
    const foot = MAP_Y + (lair.ty + 1) * TILE;
    if (lair.hp < lair.maxHp) hpBar(r, cx, foot - 2, 16, lair.hp, lair.maxHp);
    const silver = bountyOn(w, 'lair', lair.id);
    if (silver > 0) bountyMark(r, cx, foot - TILE - 5, silver);
  }
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active) continue;
    const x = lerp(h.prevX, h.x, alpha);
    const top = lerp(h.prevY, h.y, alpha) - heightOf(heroSprite(h.kind, h.level, false));
    const hurt = h.hp < h.maxHp;
    if (hurt) hpBar(r, x, top - 3, 10, h.hp, h.maxHp);
    if (h.level >= 2) r.text(h.name, x, top - (hurt ? 11 : 7), NAME_TEXT);
  }
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active) continue;
    const def = FOES[f.kind];
    const x = lerp(f.prevX, f.x, alpha);
    const lift = isAir(f) ? AIR_LIFT : 0;
    const top = lerp(f.prevY, f.y, alpha) - lift - heightOf(def.sprite);
    // A terror's hp is the bar across the top of the map.
    const hurt = !def.terror && f.hp < f.maxHp;
    if (hurt) hpBar(r, x, top - 3, def.r > 5 ? 14 : 10, f.hp, f.maxHp);
    const silver = bountyOn(w, 'foe', f.id);
    if (silver > 0) bountyMark(r, x, top - (hurt ? 10 : 7), silver);
  }
}

const townLayer: DrawLayer = {
  name: 'town',
  z: 40,
  draw(w, r, alpha) {
    const s = stateOf(w);
    drawEyes(w, r);
    drawSorted(w, s, r, alpha);
    drawRings(w, r);
    drawMarks(w, r, alpha);
  },
};

function terrorName(w: World, kind: FoeKind): string {
  if (w.shire.terror === kind && w.shire.terrorName) return terrorTitle(w.shire) as string;
  let s = TERROR_NAMES.get(kind);
  if (s === undefined) {
    s = FOES[kind].name.toUpperCase();
    TERROR_NAMES.set(kind, s);
  }
  return s;
}

const TERROR_BAR = 60;

const skyLayer: DrawLayer = {
  name: 'sky',
  z: 65,
  draw(w, r, alpha) {
    let named = false;
    for (let i = 0; i < w.foes.count; i++) {
      const f = w.foes.items[i] as Foe;
      if (!f.active) continue;
      if (isAir(f)) {
        const x = lerp(f.prevX, f.x, alpha);
        const y = lerp(f.prevY, f.y, alpha);
        sprite(r, 'fx_shadow', x, y - 3, 0, false, false, 0.45);
        const flap = Math.floor(f.t * 4);
        sprite(r, foeSprite(f.kind, false), x, y - AIR_LIFT, flap, f.flashT > 0, f.facing < 0);
      }
      // One terror to a reign, one bar to the map.
      if (!named && FOES[f.kind].terror) {
        const cx = WORLD_W / 2;
        r.text(terrorName(w, f.kind), cx, MAP_Y + 3, TERROR_TEXT);
        const x = cx - TERROR_BAR / 2;
        const share = f.maxHp > 0 ? Math.max(0, Math.min(1, f.hp / f.maxHp)) : 0;
        r.rect(x - 1, MAP_Y + 13, TERROR_BAR + 2, 5, INK);
        r.rect(x, MAP_Y + 14, TERROR_BAR, 3, MADDER.outline);
        r.rect(x, MAP_Y + 14, Math.round(TERROR_BAR * share), 3, FLAME.base);
        r.rect(x, MAP_Y + 14, Math.round(TERROR_BAR * share), 1, FLAME.light);
        named = true;
      }
    }
  },
};

/**
 * The foe or hero under a tap at playfield point (x, y): the nearest within `PICK_RADIUS`
 * of its body (big foes reach further; Hrimfang in the air is picked where it is drawn).
 * Foes win over heroes. Null when the tap is on neither.
 */
export function pickAt(
  w: World,
  x: number,
  y: number,
): { type: 'foe' | 'hero'; id: number } | null {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active) continue;
    const dx = f.x - x;
    const dy = f.y - (isAir(f) ? AIR_LIFT : 0) - f.r - y;
    const reach = PICK_RADIUS + Math.max(0, f.r - 5);
    const d = dx * dx + dy * dy;
    if (d <= reach * reach && d < bestD) {
      bestD = d;
      best = f.id;
    }
  }
  if (best !== 0) return { type: 'foe', id: best };
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active) continue;
    const dx = h.x - x;
    const dy = h.y - h.r - y;
    const d = dx * dx + dy * dy;
    if (d <= PICK_RADIUS * PICK_RADIUS && d < bestD) {
      bestD = d;
      best = h.id;
    }
  }
  return best !== 0 ? { type: 'hero', id: best } : null;
}

/** For tests and tools: how many decorative walkers are on the map. */
export function walkerCount(w: World): number {
  let n = 0;
  const walkers = stateOf(w).folk.walkers;
  for (let i = 0; i < walkers.length; i++) if ((walkers[i] as Walker).active) n++;
  return n;
}

/** Presentation only: reads the world, never writes it. Its system moves only its own state. */
export const townviewModule: GameModule = {
  name: 'townview',
  init(w) {
    const s = stateOf(w);
    w.events.on('buildingDamaged', (e) => {
      s.bumpFlash[bumpSlot(s, e.id)] = FLASH_TICKS;
    });
    w.events.on('buildingFinished', (e) => {
      s.bumpPop[bumpSlot(s, e.id)] = POP_TICKS;
    });
    w.events.on('buildingDestroyed', (e) => {
      const size = e.kind === 'hall' ? 2 : 1;
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) addRubble(s, tileIndex(e.tx + dx, e.ty + dy));
      }
    });
    w.events.on('folkArrived', () => noteArrival(s.folk));
    w.events.on('folkLeft', (e) => {
      // The slain don't walk out: the street just thins.
      if (e.cause !== 'slain') noteDeparture(s.folk);
    });
    w.events.on('foeSpawned', (e) => {
      if (!isSeaborne(e.kind)) return;
      s.boatFoe[s.boatNext] = e.id;
      s.boatAt[s.boatNext] = nearestLanding(w, e.x, e.y);
      s.boatNext = (s.boatNext + 1) % BOAT_LOG;
    });
  },
  systems: [townviewSystem],
  layers: [townLayer, skyLayer],
};
