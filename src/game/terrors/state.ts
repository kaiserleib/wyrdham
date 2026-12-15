// What the terrors module remembers about a terror beyond the contract's `Foe` fields.
import type { EntityId, Foe } from '../../sim/types';
import type { World } from '../../sim/world';

export interface TerrorExtra {
  /** The building it is after (0 = none), and the point where it stands to be at it. */
  targetId: EntityId;
  goalX: number;
  goalY: number;
  /** Greyback: seconds spent beside buildings since he last took one of the folk. */
  stayT: number;
  /** Greyback: buildings he has already been to. */
  visited: EntityId[];
  /** The Barrow-King: seconds since his last wight rose. */
  summonT: number;
  /** Skarde: boats landed so far, and seconds since the first. */
  boats: number;
  boatT: number;
  /** Hrimfang: perches so far, seconds of circling left, seconds until the next breath. */
  perches: number;
  airT: number;
  puffT: number;
}

export interface TerrorsState {
  /** One record per pooled object, made the first time that object is a terror. */
  extra: Map<Foe, TerrorExtra>;
}

const states = new WeakMap<World, TerrorsState>();

export function stateOf(w: World): TerrorsState {
  let st = states.get(w);
  if (!st) {
    st = { extra: new Map() };
    states.set(w, st);
  }
  return st;
}

/** The record for a terror. `fresh` wipes it (a pooled foe just spawned as one). */
export function extraOf(st: TerrorsState, f: Foe, fresh = false): TerrorExtra {
  let ex = st.extra.get(f);
  if (!ex) {
    ex = {
      targetId: 0,
      goalX: 0,
      goalY: 0,
      stayT: 0,
      visited: [],
      summonT: 0,
      boats: 0,
      boatT: 0,
      perches: 0,
      airT: 0,
      puffT: 0,
    };
    st.extra.set(f, ex);
  } else if (fresh) {
    ex.targetId = 0;
    ex.goalX = 0;
    ex.goalY = 0;
    ex.stayT = 0;
    ex.visited.length = 0;
    ex.summonT = 0;
    ex.boats = 0;
    ex.boatT = 0;
    ex.perches = 0;
    ex.airT = 0;
    ex.puffT = 0;
  }
  return ex;
}
