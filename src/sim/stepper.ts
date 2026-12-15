// How code that only holds a `World` advances it: the game that owns a world registers
// its tick here. Used by the dev jump (`startRun(w, startT)`), which plays a bot on the
// world it was given before the first frame.
import type { World } from './world';

const steppers = new WeakMap<World, (dt: number) => void>();

/** Called by `createGame`: `step` runs one tick of the simulation systems only (no input, no presentation systems). */
export function setStepper(w: World, step: (dt: number) => void): void {
  steppers.set(w, step);
}

/** Advances the world one sim tick. False if no game owns this world (a bare `createWorld`). */
export function stepSim(w: World, dt: number): boolean {
  const step = steppers.get(w);
  if (!step) return false;
  step(dt);
  return true;
}
