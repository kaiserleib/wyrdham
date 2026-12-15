// What the foes module remembers about each foe beyond the contract's `Foe` fields.
import type { EntityId, Foe } from '../../sim/types';
import type { World } from '../../sim/world';

export interface FoeExtra {
  /** Where it appeared, and where it walks back to. */
  homeX: number;
  homeY: number;
  /** Raiders: the landing plot they came ashore at, else -1. */
  landing: number;
  /** Party id (raiders leave together), or 0. */
  party: number;
  /** The building it is after (0 = none), and the point by it where it stands. */
  targetId: EntityId;
  goalX: number;
  goalY: number;
  /** Seconds until it next looks for something to do, and seconds it has found nothing. */
  thinkT: number;
  idleT: number;
  /** hp at the end of its last tick: a drop means something hurt it since. */
  lastHp: number;
  /** Buildings an ettin has wrecked. */
  wrecks: number;
  /** Told to go home (season over, party broken). */
  leave: boolean;
  /** Never goes home by itself and can't be bought off (a terror's following). */
  relentless: boolean;
}

export interface FoesState {
  /** One record per pooled object, made the first time that object is used. */
  extra: Map<Foe, FoeExtra>;
  /** By party id (index 0 unused). */
  partySize: number[];
  partyDead: number[];
}

const states = new WeakMap<World, FoesState>();

export function stateOf(w: World): FoesState {
  let st = states.get(w);
  if (!st) {
    st = { extra: new Map(), partySize: [0], partyDead: [0] };
    states.set(w, st);
  }
  return st;
}

export function extraOf(st: FoesState, f: Foe): FoeExtra {
  let ex = st.extra.get(f);
  if (!ex) {
    ex = {
      homeX: 0,
      homeY: 0,
      landing: -1,
      party: 0,
      targetId: 0,
      goalX: 0,
      goalY: 0,
      thinkT: 0,
      idleT: 0,
      lastHp: 0,
      wrecks: 0,
      leave: false,
      relentless: false,
    };
    st.extra.set(f, ex);
  }
  return ex;
}
