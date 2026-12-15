import { FAVOR } from '../../content/economy';
import { MAX_FOES } from '../../content/foes';
import { HEROES, HERO_RULES } from '../../content/heroes';
import { BYNAMES } from '../../content/names';
import { smithyMul } from '../../sim/queries';
import type { EntityId, Hero, HeroKind } from '../../sim/types';
import type { World } from '../../sim/world';

/** A hero who reached level 3 this reign, living or dead: what the hall of records keeps. */
export interface ReignRecord {
  /** The hero's entity id (stale once it has died). */
  id: EntityId;
  /** With the byname. */
  name: string;
  kind: HeroKind;
  kills: number;
  /** The year it reached level 3. */
  year: number;
}

export interface HeroesState {
  usedNames: Set<string>;
  usedBynames: Set<string>;
  /** Lodges and hides whose first arrival countdown has been started. */
  armed: Set<EntityId>;
  /** The reign's first hero has come (the Old Sword is spent). */
  firstCame: boolean;
  records: ReignRecord[];
  /** Per foe pool slot: is it within `defendPlots` of a building? Valid for `nearTick` only. */
  near: Uint8Array;
  nearTick: number;
}

const states = new WeakMap<World, HeroesState>();

export function stateOf(w: World): HeroesState {
  let s = states.get(w);
  if (!s) {
    s = {
      usedNames: new Set(),
      usedBynames: new Set(),
      armed: new Set(),
      firstCame: false,
      records: [],
      near: new Uint8Array(MAX_FOES),
      nearTick: -1,
    };
    states.set(w, s);
  }
  return s;
}

/** hp and damage multiplier of a level. */
export function levelMul(level: number): number {
  return 1 + HERO_RULES.levelMul * (level - 1);
}

/** What one blow or arrow of this hero does right now. */
export function heroDamage(w: World, h: Hero): number {
  const thegns = w.town.favor.thegns >= FAVOR.boon ? FAVOR.thegnsBoon : 1;
  return HEROES[h.kind].dmg * levelMul(h.level) * smithyMul(w) * thegns;
}

/** A hero's name without its byname, as the chronicle lines want it. */
export function shortName(h: Hero): string {
  if (h.level < 3) return h.name;
  for (const b of BYNAMES) {
    if (h.name.endsWith(' ' + b)) return h.name.slice(0, -b.length - 1);
  }
  return h.name;
}
