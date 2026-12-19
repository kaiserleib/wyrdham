// Harm, in one place, so the foes, heroes, towers and terrors tickets can be written
// apart and still agree on what a hit does and which event says so.
import { FOLK } from '../content/economy';
import { FOES } from '../content/foes';
import { HEIRLOOM_RULES } from '../content/heirlooms';
import type { Building, EntityId, Foe, Hero, Lair } from './types';
import { removeBuilding, type World } from './world';

export function findFoe(w: World, id: EntityId): Foe | null {
  if (id === 0) return null;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (f.active && f.id === id) return f;
  }
  return null;
}

export function findHero(w: World, id: EntityId): Hero | null {
  if (id === 0) return null;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.id === id) return h;
  }
  return null;
}

export function findLair(w: World, id: EntityId): Lair | null {
  for (let i = 0; i < w.lairs.length; i++) if (w.lairs[i]?.id === id) return w.lairs[i] as Lair;
  return null;
}

/** Fear is what attacks cost the town's mood. Clamped to FOLK.fearMax. */
export function addFear(w: World, n: number): void {
  w.town.fear = Math.min(FOLK.fearMax, w.town.fear + n);
}

/** Hurts a foe. At 0 hp it is released and `foeDied` says who did it (0 = a tower or nobody). */
export function damageFoe(w: World, f: Foe, dmg: number, byHero: EntityId): void {
  if (!f.active || dmg <= 0) return;
  f.hp -= dmg;
  f.flashT = 0.1;
  w.events.emit('hit', { x: f.x, y: f.y - 6, dmg, on: 'foe' });
  if (f.hp > 0) return;
  w.foes.release(f);
  w.run.stats.kills++;
  w.events.emit('foeDied', {
    id: f.id,
    kind: f.kind,
    x: f.x,
    y: f.y,
    byHero,
    xp: FOES[f.kind].xp,
  });
}

/** Hurts a hero. At 0 hp it is released and `heroDied` is emitted. */
export function damageHero(w: World, h: Hero, dmg: number): void {
  if (!h.active || dmg <= 0) return;
  h.hp -= dmg;
  h.flashT = 0.1;
  w.events.emit('hit', { x: h.x, y: h.y - 6, dmg, on: 'hero' });
  if (h.hp > 0) return;
  w.heroes.release(h);
  w.events.emit('heroDied', { id: h.id, kind: h.kind, name: h.name, x: h.x, y: h.y });
}

/**
 * Hurts a building. At 0 hp it is taken off the map and `buildingDestroyed` is emitted
 * (the rules module ends the reign if it was the hall). The hall is unhurt under `world.god`.
 */
export function damageBuilding(w: World, b: Building, dmg: number): void {
  if (dmg <= 0 || b.hp <= 0) return;
  if (b.kind === 'hall' && w.god) return;
  b.hp -= w.perks.linden ? dmg * HEIRLOOM_RULES.lindenMul : dmg;
  b.sinceHit = 0;
  w.events.emit('buildingDamaged', { id: b.id, kind: b.kind, tx: b.tx, ty: b.ty, hp: b.hp });
  if (b.hp > 0) return;
  removeBuilding(w, b);
  w.events.emit('buildingDestroyed', { id: b.id, kind: b.kind, tx: b.tx, ty: b.ty });
}

/** Hurts a lair. At 0 hp it is cleared for the rest of the reign and `lairCleared` is emitted. */
export function damageLair(w: World, lair: Lair, dmg: number, byHero: EntityId): void {
  if (lair.cleared || dmg <= 0) return;
  lair.hp -= dmg;
  lair.sinceHit = 0;
  if (lair.hp > 0) return;
  lair.hp = 0;
  lair.cleared = true;
  w.lairsCleared++;
  w.events.emit('lairCleared', { id: lair.id, kind: lair.kind, tx: lair.tx, ty: lair.ty, byHero });
}
