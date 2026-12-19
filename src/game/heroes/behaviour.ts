// What a hero does with its day. One state at a time (design.md → Heroes): rest when
// badly hurt, else defend the burh, else go after a bounty worth its while, else loaf.
import { HEROES, HERO_RULES, type HeroDef } from '../../content/heroes';
import { damageFoe, damageLair, findFoe, findLair } from '../../sim/combat';
import { tileCx, tileCy } from '../../sim/grid';
import { heroPrice } from '../../sim/queries';
import {
  MAP_H,
  MAP_W,
  MAP_X,
  MAP_Y,
  TILE,
  type Building,
  type Foe,
  type Hero,
  type HeroState,
  type Lair,
} from '../../sim/types';
import type { World } from '../../sim/world';
import { thegnsHeal } from '../favor';
import { bestBounty, bountyOn } from './bounties';
import { hallOf, hallX, hallY, homeX, homeY } from './roster';
import { heroDamage, stateOf } from './state';

/** A hero looks for something better to do this often (0.3 s), staggered by id. */
const RETHINK_TICKS = 18;
/** A hunter gives ground to any foe this close. */
const CROWDED_PX = 14;
/** Hunters loose from this share of their reach. */
const BOW_STAND = 0.8;
/** Seconds an idle hero stays at each end of its amble. */
const AMBLE_SECONDS = 8;
/** How far past its `r` of 5 a big foe's body brings it into a blade's reach. */
const BASE_R = 5;
/** A lair is struck from its edge, not its middle. */
const LAIR_R = 8;

function setState(h: Hero, s: HeroState): void {
  if (h.state === s) return;
  h.state = s;
  h.stateT = 0;
}

/** Walks toward (x, y), stopping `stop` px short. Returns the distance left before the step. */
function walk(h: Hero, x: number, y: number, speed: number, stop: number, dt: number): number {
  const dx = x - h.x;
  const dy = y - h.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const room = d - stop;
  if (room <= 0.01 || d === 0) return d;
  const step = Math.min(speed * dt, room);
  h.vx = (dx / d) * speed;
  h.vy = (dy / d) * speed;
  h.x += (dx / d) * step;
  h.y += (dy / d) * step;
  if (dx !== 0) h.facing = dx < 0 ? -1 : 1;
  return d;
}

function keepOnMap(h: Hero): void {
  if (h.x < MAP_X + 2) h.x = MAP_X + 2;
  else if (h.x > MAP_X + MAP_W - 2) h.x = MAP_X + MAP_W - 2;
  if (h.y < MAP_Y + 2) h.y = MAP_Y + 2;
  else if (h.y > MAP_Y + MAP_H - 2) h.y = MAP_Y + MAP_H - 2;
}

/** Marks which foes are within `defendPlots` of a building, once per tick at most. */
function markNear(w: World): Uint8Array {
  const st = stateOf(w);
  if (st.nearTick === w.tick) return st.near;
  st.nearTick = w.tick;
  const near = st.near;
  const reach = HERO_RULES.defendPlots;
  const foes = w.foes;
  for (let i = 0; i < foes.count; i++) {
    const f = foes.items[i] as Foe;
    near[i] = 0;
    if (!f.active) continue;
    const tx = Math.floor((f.x - MAP_X) / TILE);
    const ty = Math.floor((f.y - MAP_Y) / TILE);
    for (let j = 0; j < w.buildings.length; j++) {
      const b = w.buildings[j] as Building;
      const far = b.kind === 'hall' ? 1 : 0;
      const dx = Math.max(b.tx - tx, tx - b.tx - far, 0);
      const dy = Math.max(b.ty - ty, ty - b.ty - far, 0);
      if (dx <= reach && dy <= reach) {
        near[i] = 1;
        break;
      }
    }
  }
  return near;
}

/** The nearest foe menacing the burh that this hero can reach, or null. */
function nearestThreat(w: World, h: Hero): Foe | null {
  const near = markNear(w);
  const bow = h.kind === 'hunter';
  const foes = w.foes;
  let best: Foe | null = null;
  let bestD = Infinity;
  for (let i = 0; i < foes.count; i++) {
    const f = foes.items[i] as Foe;
    if (!f.active || near[i] !== 1 || (f.state === 'air' && !bow)) continue;
    const dx = f.x - h.x;
    const dy = f.y - h.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function think(w: World, h: Hero): void {
  h.targetFoe = 0;
  h.targetLair = 0;
  const fyrd = h.kind === 'fyrd';
  if (!fyrd && h.state === 'rest' && h.hp < h.maxHp * HERO_RULES.rested) return;
  const threat = nearestThreat(w, h);
  if (threat) {
    h.targetFoe = threat.id;
    setState(h, 'defend');
    return;
  }
  if (!fyrd) {
    const b = bestBounty(w, heroPrice(w, h.level), h.kind === 'hunter');
    if (b) {
      if (b.target === 'foe') h.targetFoe = b.targetId;
      else h.targetLair = b.targetId;
      setState(h, 'bounty');
      return;
    }
  }
  setState(h, 'idle');
}

function loose(w: World, h: Hero, x: number, y: number): void {
  w.events.emit('shot', { x0: h.x, y0: h.y - 8, x1: x, y1: y, kind: 'arrow' });
  w.events.emit('sfx', { id: 'arrow', x: h.x });
}

/** The nearest grounded foe crowding a hunter, or null. */
function crowding(w: World, h: Hero): Foe | null {
  const foes = w.foes;
  let best: Foe | null = null;
  let bestD = CROWDED_PX * CROWDED_PX;
  for (let i = 0; i < foes.count; i++) {
    const f = foes.items[i] as Foe;
    if (!f.active || f.state === 'air') continue;
    const dx = f.x - h.x;
    const dy = f.y - h.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function fightFoe(w: World, h: Hero, def: HeroDef, f: Foe, dt: number): void {
  const bow = h.kind === 'hunter';
  const range = bow ? def.reach : def.reach + Math.max(0, f.r - BASE_R);
  const pest = bow ? crowding(w, h) : null;
  let d: number;
  if (pest) {
    // Step straight back from whoever is too close; the bow stays on the target.
    const ax = h.x - pest.x;
    const ay = h.y - pest.y;
    const len = Math.sqrt(ax * ax + ay * ay);
    const ux = len > 0 ? ax / len : -h.facing;
    const uy = len > 0 ? ay / len : 0;
    h.vx = ux * def.speed;
    h.vy = uy * def.speed;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    keepOnMap(h);
    const dx = f.x - h.x;
    const dy = f.y - h.y;
    d = Math.sqrt(dx * dx + dy * dy);
  } else {
    d = walk(h, f.x, f.y, def.speed, range * BOW_STAND, dt);
  }
  if (f.x !== h.x) h.facing = f.x < h.x ? -1 : 1;
  if (d > range || h.attackT > 0) return;
  h.attackT = def.attackEvery;
  if (bow) loose(w, h, f.x, f.y - 6);
  damageFoe(w, f, heroDamage(w, h), h.id);
}

function fightLair(w: World, h: Hero, def: HeroDef, lair: Lair, dt: number): void {
  const bow = h.kind === 'hunter';
  const x = tileCx(lair.tx);
  const y = tileCy(lair.ty);
  const range = bow ? def.reach : def.reach + LAIR_R;
  const d = walk(h, x, y, def.speed, range * BOW_STAND, dt);
  if (x !== h.x) h.facing = x < h.x ? -1 : 1;
  if (d > range || h.attackT > 0) return;
  h.attackT = def.attackEvery;
  if (bow) loose(w, h, x, y);
  damageLair(w, lair, heroDamage(w, h), h.id);
}

function heal(h: Hero, perSecond: number, dt: number): void {
  if (h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + perSecond * dt);
}

function amble(w: World, h: Hero, def: HeroDef, dt: number): void {
  const hall = hallOf(w);
  const atHall =
    hall !== null &&
    (h.kind === 'fyrd' || (Math.floor((h.t + (h.id % 5)) / AMBLE_SECONDS) & 1) === 1);
  if (atHall) walk(h, hallX(hall, h), hallY(hall, h), def.speed / 2, 0, dt);
  else walk(h, homeX(h), homeY(h), def.speed / 2, 0, dt);
}

export function updateHero(w: World, h: Hero, dt: number): void {
  h.prevX = h.x;
  h.prevY = h.y;
  h.vx = 0;
  h.vy = 0;
  h.t += dt;
  h.stateT += dt;
  if (h.flashT > 0) h.flashT = Math.max(0, h.flashT - dt);
  // Steps of 1/60 don't sum exactly: a blow this close to ready is ready.
  if (h.attackT > 0) h.attackT = h.attackT - dt < 1e-6 ? 0 : h.attackT - dt;

  const fyrd = h.kind === 'fyrd';
  if (fyrd) {
    h.lifeT -= dt;
    if (h.lifeT <= 0) {
      w.heroes.release(h);
      return;
    }
  } else {
    // A hero belongs to its lodge or hide: razed, wrecked or rebuilt, and it moves on.
    const home = w.map.building[h.homeTile];
    if (!home || home.heroId !== h.id) {
      w.heroes.release(h);
      return;
    }
    if (h.state !== 'rest' && h.hp < h.maxHp * HERO_RULES.retreatAt) {
      setState(h, 'rest');
      h.targetFoe = 0;
      h.targetLair = 0;
    }
  }

  const def = HEROES[h.kind];
  let foe = findFoe(w, h.targetFoe);
  let lair = h.targetLair === 0 ? null : findLair(w, h.targetLair);
  // A bounty someone else collected, or that was handed back, is no longer worth the walk.
  const stale =
    (h.state === 'defend' && !foe) ||
    (h.state === 'bounty' &&
      ((!foe && (!lair || lair.cleared)) ||
        bountyOn(w, foe ? 'foe' : 'lair', foe ? foe.id : h.targetLair) <= 0)) ||
    (foe !== null && foe.state === 'air' && h.kind !== 'hunter');
  if (stale || (w.tick + h.id * 7) % RETHINK_TICKS === 0) {
    think(w, h);
    foe = findFoe(w, h.targetFoe);
    lair = h.targetLair === 0 ? null : findLair(w, h.targetLair);
  }

  if (h.state === 'rest') {
    const d = walk(h, homeX(h), homeY(h), def.speed, 0, dt);
    if (d < 1) heal(h, HERO_RULES.healHome * thegnsHeal(w), dt);
  } else if (foe) {
    fightFoe(w, h, def, foe, dt);
  } else if (lair && !lair.cleared) {
    fightLair(w, h, def, lair, dt);
  } else {
    amble(w, h, def, dt);
    heal(h, HERO_RULES.healIdle * thegnsHeal(w), dt);
  }
}
