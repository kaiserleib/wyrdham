// Foes: what a wolf, a wight, a sea-wolf and an ettin do once the director has sent them.
// Rules: docs/design.md → "Foes". The terrors are the terrors module's; it spawns through
// `spawnFoe` here and may leave its following (kind wolf, wight, raider) to this system.
import { FOE_RULES, FOES } from '../../content/foes';
import { HEROES } from '../../content/heroes';
import { SHIRES } from '../../content/shires';
import { addFear, damageBuilding, damageHero, findFoe, findHero } from '../../sim/combat';
import { tileAtPx, tileIndex, tileTx, tileTy } from '../../sim/grid';
import type { Building, EntityId, Foe, FoeKind, Hero, Season } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';
import { extraOf, stateOf, type FoeExtra, type FoesState } from './state';
import {
  buildingCx,
  costliestBuilding,
  doorY,
  isWightHouse,
  isWolfBait,
  nearestBuilding,
  warded,
  wightHouse,
  wolfBait,
} from './targets';

export { nearestBuilding } from './targets';

/** Seconds between looks for a target while there is none. */
const THINK_SECONDS = 0.5;

/**
 * Puts a foe on the map at (x, y) (its feet), walking, with every field set. `lairId` is
 * the lair it came from (0 = map edge, boat, sky). Null when the pool is full.
 */
export function spawnFoe(
  w: World,
  kind: FoeKind,
  x: number,
  y: number,
  lairId: EntityId,
): Foe | null {
  const f = w.foes.spawn();
  if (!f) return null;
  const def = FOES[kind];
  f.id = w.nextId();
  f.x = x;
  f.y = y;
  f.prevX = x;
  f.prevY = y;
  f.vx = 0;
  f.vy = 0;
  f.r = def.r;
  f.kind = kind;
  f.hp = def.hp;
  f.maxHp = def.hp;
  f.state = 'approach';
  f.stateT = 0;
  f.targetTile = -1;
  f.targetHero = 0;
  f.attackT = 0;
  f.lairId = lairId;
  f.loot = 0;
  f.flashT = 0;
  f.facing = 1;
  f.t = 0;
  const ex = extraOf(stateOf(w), f);
  ex.homeX = x;
  ex.homeY = y;
  const tile = tileAtPx(x, y);
  ex.landing = kind === 'raider' && w.map.landings.includes(tile) ? tile : -1;
  ex.party = 0;
  ex.targetId = 0;
  ex.goalX = x;
  ex.goalY = y;
  ex.thinkT = 0;
  ex.idleT = 0;
  ex.lastHp = f.hp;
  ex.wrecks = 0;
  ex.leave = false;
  ex.relentless = false;
  w.events.emit('foeSpawned', { id: f.id, kind, x, y });
  return f;
}

/** A new party id. Raiders in a party go home together once half of them are dead. */
export function newParty(w: World): number {
  const st = stateOf(w);
  st.partySize.push(0);
  st.partyDead.push(0);
  return st.partySize.length - 1;
}

export function joinParty(w: World, f: Foe, party: number): void {
  const st = stateOf(w);
  extraOf(st, f).party = party;
  st.partySize[party] = (st.partySize[party] ?? 0) + 1;
}

/**
 * A relentless foe never goes home by itself: winter's end, the time ashore, a broken
 * party and the geld all leave it be, and after its harm it picks again. For a terror's
 * following. (A minster still turns a relentless wight.)
 */
export function setRelentless(w: World, f: Foe, on = true): void {
  extraOf(stateOf(w), f).relentless = on;
}

/** The landing plot a raider came ashore at, or -1. */
export function partyLanding(w: World, foeId: EntityId): number {
  const f = findFoe(w, foeId);
  return f ? extraOf(stateOf(w), f).landing : -1;
}

// --- Moving ---------------------------------------------------------------------------------

/** One tick's walk toward a point. True on arrival. */
function walk(f: Foe, x: number, y: number, speed: number, dt: number): boolean {
  const dx = x - f.x;
  const dy = y - f.y;
  if (dx > 0) f.facing = 1;
  else if (dx < 0) f.facing = -1;
  const d = Math.sqrt(dx * dx + dy * dy);
  const step = speed * dt;
  if (d <= step) {
    f.x = x;
    f.y = y;
    return true;
  }
  f.vx = (dx / d) * speed;
  f.vy = (dy / d) * speed;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  return false;
}

// --- States ---------------------------------------------------------------------------------

function resume(f: Foe, ex: FoeExtra): void {
  f.state = 'approach';
  f.stateT = 0;
  f.targetHero = 0;
  f.targetTile = -1;
  ex.targetId = 0;
  ex.thinkT = 0;
}

function startFlee(f: Foe, ex: FoeExtra): void {
  f.state = 'flee';
  f.stateT = 0;
  f.targetHero = 0;
  f.targetTile = -1;
  ex.targetId = 0;
}

function depart(w: World, f: Foe): void {
  w.foes.release(f);
  w.events.emit('foeFled', { id: f.id, kind: f.kind, loot: f.loot });
}

/** After its harm: home, or the next target for a foe that never leaves. */
function done(f: Foe, ex: FoeExtra): void {
  if (ex.relentless) resume(f, ex);
  else startFlee(f, ex);
}

function wolfSeason(w: World, season: Season): boolean {
  const rules = SHIRES[w.run.shire].threats;
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (rule && rule.kind === 'wolf' && rule.seasons.includes(season)) return true;
  }
  return false;
}

function mustLeave(w: World, f: Foe, ex: FoeExtra): boolean {
  if (f.kind === 'wight') {
    const tile = tileAtPx(f.x, f.y);
    if (tile >= 0 && warded(w, tileTx(tile), tileTy(tile))) {
      w.events.emit('sfx', { id: 'bell', x: f.x });
      return true;
    }
    return false;
  }
  if (ex.relentless) return false;
  if (f.kind === 'raider') return ex.leave || f.t >= FOE_RULES.raider.ashoreSeconds;
  return ex.leave;
}

function engage(f: Foe, h: Hero): void {
  f.state = 'fight';
  f.stateT = 0;
  f.targetHero = h.id;
  f.attackT = FOES[f.kind].attackEvery / 2;
}

/** Turns on a hero that has come close, or (wolves) on the hunter shooting it. */
function noticeHeroes(w: World, f: Foe, hurt: boolean): void {
  let near: Hero | null = null;
  let nearD = FOE_RULES.aggroPx * FOE_RULES.aggroPx;
  let striker: Hero | null = null;
  let strikerD = Infinity;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active) continue;
    const dx = h.x - f.x;
    const dy = h.y - f.y;
    const d = dx * dx + dy * dy;
    if (d <= nearD) {
      near = h;
      nearD = d;
    }
    if (hurt && h.targetFoe === f.id && d < strikerD) {
      striker = h;
      strikerD = d;
    }
  }
  if (near) engage(f, near);
  // Arrows don't turn a foe from its business, except a wolf, which goes for the archer.
  else if (striker && (f.kind === 'wolf' || HEROES[striker.kind].reach <= FOE_RULES.meleePx)) {
    engage(f, striker);
  }
}

function fight(w: World, f: Foe, ex: FoeExtra, dt: number): void {
  const h = findHero(w, f.targetHero);
  if (!h) {
    resume(f, ex);
    return;
  }
  const dx = h.x - f.x;
  const dy = h.y - f.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > FOE_RULES.leashPx && h.targetFoe !== f.id) {
    resume(f, ex);
    return;
  }
  if (d > FOE_RULES.meleePx) {
    walk(f, h.x, h.y, FOES[f.kind].speed, dt);
    return;
  }
  if (dx > 0) f.facing = 1;
  else if (dx < 0) f.facing = -1;
  if (f.attackT <= 0) {
    f.attackT = FOES[f.kind].attackEvery;
    damageHero(w, h, FOES[f.kind].dmg);
  }
}

function target(w: World, f: Foe, ex: FoeExtra): Building | null {
  if (f.targetTile < 0) return null;
  const b = w.map.building[f.targetTile];
  return b && b.id === ex.targetId ? b : null;
}

function choose(w: World, f: Foe): Building | null {
  switch (f.kind) {
    case 'wolf':
      return wolfBait(w, f);
    case 'wight':
      return wightHouse(w, f.x, f.y);
    case 'raider':
      return nearestBuilding(w, f.x, f.y);
    case 'ettin':
      return costliestBuilding(w, f.x, f.y);
    default:
      return null;
  }
}

/** Still worth walking to? (Once there, it only has to be standing.) */
function wanted(w: World, f: Foe, b: Building): boolean {
  if (f.kind === 'wolf') return isWolfBait(b);
  if (f.kind === 'wight') return isWightHouse(w, b);
  return true;
}

function aim(f: Foe, ex: FoeExtra, b: Building): void {
  f.targetTile = tileIndex(b.tx, b.ty);
  ex.targetId = b.id;
  // Each stands at its own spot in front of the building, so a party doesn't stack up
  // and none is hidden behind the building's sprite.
  ex.goalX = buildingCx(b) + ((f.id * 5) % 11) - 5;
  ex.goalY = doorY(b) + ((f.id * 3) % 4);
}

function approach(w: World, f: Foe, ex: FoeExtra, dt: number): void {
  let b = target(w, f, ex);
  if (b && !wanted(w, f, b)) b = null;
  if (!b) {
    f.targetTile = -1;
    ex.targetId = 0;
    ex.thinkT -= dt;
    if (ex.thinkT <= 0) {
      ex.thinkT = THINK_SECONDS;
      b = choose(w, f);
      if (b) aim(f, ex, b);
    }
  }
  if (!b) {
    ex.idleT += dt;
    // A wight with no house to reach fades; the others wait where they stand.
    if (f.kind === 'wight' && ex.idleT >= FOE_RULES.wight.fadeSeconds) depart(w, f);
    // An ettin never takes the hall: with nothing else standing it loses interest.
    else if (f.kind === 'ettin' && ex.idleT >= FOE_RULES.ettin.waitSeconds && !ex.relentless) {
      startFlee(f, ex);
    }
    return;
  }
  ex.idleT = 0;
  if (!walk(f, ex.goalX, ex.goalY, FOES[f.kind].speed, dt)) return;
  f.state = 'act';
  f.stateT = 0;
  f.attackT = FOES[f.kind].attackEvery / 2;
  if (f.kind === 'wight') w.events.emit('sfx', { id: 'wight', x: f.x });
}

function struck(w: World, f: Foe, b: Building, what: 'steal' | 'haunt' | 'loot' | 'smash'): void {
  addFear(w, FOES[f.kind].fear);
  w.events.emit('foeStruck', { kind: f.kind, tx: b.tx, ty: b.ty, what });
}

/** One blow at a building when it is due. True if that brought it down. */
function blow(w: World, f: Foe, b: Building): boolean {
  if (f.attackT > 0) return false;
  f.attackT = FOES[f.kind].attackEvery;
  const mul = f.kind === 'raider' && b.kind === 'hall' ? FOE_RULES.raider.hallDmgMul : 1;
  damageBuilding(w, b, FOES[f.kind].dmg * mul);
  return b.hp <= 0;
}

function act(w: World, f: Foe, ex: FoeExtra): void {
  const b = target(w, f, ex);
  if (!b) {
    resume(f, ex);
    return;
  }
  const cx = buildingCx(b);
  if (cx > f.x) f.facing = 1;
  else if (cx < f.x) f.facing = -1;
  switch (f.kind) {
    case 'wolf': {
      if (f.stateT < FOE_RULES.wolf.harrySeconds) return;
      const take = Math.min(FOE_RULES.wolf.steal, w.town.food);
      w.town.food -= take;
      f.loot += take;
      b.scaredT = FOE_RULES.wolf.scareSeconds;
      struck(w, f, b, 'steal');
      // On to the next: this one is no longer working, so it won't be picked again yet.
      resume(f, ex);
      return;
    }
    case 'wight':
      if (f.stateT < FOE_RULES.wight.hauntSeconds) return;
      b.hauntT = FOE_RULES.wight.hauntedFor;
      struck(w, f, b, 'haunt');
      done(f, ex);
      return;
    case 'raider': {
      const wrecked = blow(w, f, b);
      const rich = b.kind === 'hall' || b.kind === 'market';
      if (!wrecked && !(rich && f.stateT >= FOE_RULES.raider.lootSeconds)) return;
      // Skarde's crew came to burn, not to carry: only raiders who go home take silver.
      const take = ex.relentless ? 0 : Math.min(FOE_RULES.raider.loot, Math.floor(w.town.silver));
      w.town.silver -= take;
      f.loot += take;
      struck(w, f, b, 'loot');
      done(f, ex);
      return;
    }
    case 'ettin':
      if (!blow(w, f, b)) return;
      struck(w, f, b, 'smash');
      if (++ex.wrecks >= FOE_RULES.ettin.wrecks) done(f, ex);
      else resume(f, ex);
      return;
    default:
  }
}

function updateFoe(w: World, st: FoesState, f: Foe, dt: number): void {
  const ex = extraOf(st, f);
  f.prevX = f.x;
  f.prevY = f.y;
  f.vx = 0;
  f.vy = 0;
  f.t += dt;
  f.stateT += dt;
  if (f.flashT > 0) f.flashT = Math.max(0, f.flashT - dt);
  if (f.attackT > 0) f.attackT = Math.max(0, f.attackT - dt);
  const hurt = f.hp < ex.lastHp;
  ex.lastHp = f.hp;

  if (f.state !== 'flee') {
    if (mustLeave(w, f, ex)) startFlee(f, ex);
    else if (f.state !== 'fight') noticeHeroes(w, f, hurt);
  }
  switch (f.state) {
    case 'approach':
      approach(w, f, ex, dt);
      break;
    case 'act':
      act(w, f, ex);
      break;
    case 'fight':
      fight(w, f, ex, dt);
      break;
    case 'flee':
      if (walk(f, ex.homeX, ex.homeY, FOES[f.kind].speed * FOE_RULES.fleeMul, dt)) depart(w, f);
      break;
    default:
  }
}

const foesSystem: System = {
  name: 'foes',
  update(w, dt) {
    if (w.phase !== 'play') return;
    const st = stateOf(w);
    const n = w.foes.count;
    for (let i = 0; i < n; i++) {
      const f = w.foes.items[i] as Foe;
      if (f.active && !FOES[f.kind].terror) updateFoe(w, st, f, dt);
    }
  },
};

// --- Events ---------------------------------------------------------------------------------

function onSeason(w: World, season: Season): void {
  if (wolfSeason(w, season)) return;
  const st = stateOf(w);
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (f.active && f.kind === 'wolf') extraOf(st, f).leave = true;
  }
}

/** The geld: every ordinary raider goes home at once and the hoard gets its silver back. */
function onGeld(w: World): void {
  const st = stateOf(w);
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active || f.kind !== 'raider') continue;
    const ex = extraOf(st, f);
    if (ex.relentless) continue;
    w.town.silver += f.loot;
    f.loot = 0;
    if (f.state !== 'flee') startFlee(f, ex);
  }
}

function onRaiderDied(w: World, id: EntityId): void {
  const st = stateOf(w);
  // Already released, but still in its slot until the end of the tick.
  let dead: Foe | null = null;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (f.id === id && !f.active) dead = f;
  }
  if (!dead) return;
  // What it was carrying is picked up again.
  w.town.silver += dead.loot;
  dead.loot = 0;
  const party = extraOf(st, dead).party;
  if (party === 0) return;
  const killed = (st.partyDead[party] ?? 0) + 1;
  st.partyDead[party] = killed;
  if (killed * 2 < (st.partySize[party] ?? 0)) return;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active || f.kind !== 'raider') continue;
    const ex = extraOf(st, f);
    if (ex.party === party) ex.leave = true;
  }
}

export const foesModule: GameModule = {
  name: 'foes',
  init(w) {
    stateOf(w);
    w.events.on('seasonChanged', (e) => onSeason(w, e.season));
    w.events.on('doomProclaimed', (e) => {
      if (e.id === 'geld') onGeld(w);
    });
    w.events.on('foeDied', (e) => {
      if (e.kind === 'raider') onRaiderDied(w, e.id);
    });
  },
  systems: [foesSystem],
};
