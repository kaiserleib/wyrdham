import type { Renderer } from '../gfx/renderer';
import {
  createWorld,
  type DrawLayer,
  type System,
  type World,
  type WorldOptions,
} from '../sim/world';
import { setStepper } from '../sim/stepper';
import type { GameModule } from './module';
import { MODULES, SIM_MODULES } from './modules';

export interface Game {
  readonly world: World;
  /** Advances one fixed tick. */
  step(dt: number): void;
  render(r: Renderer, alpha: number): void;
}

export interface GameOptions extends WorldOptions {
  /** Default: the full game. Pass `SIM_MODULES` for a headless run. */
  modules?: readonly GameModule[];
}

/** Builds a world and wires the modules to it. The only place system order is decided. */
export function createGame(opts: GameOptions = {}): Game {
  const modules = opts.modules ?? MODULES;
  const world = createWorld(opts);
  const systems: System[] = [];
  // The simulation alone, for the dev jump's fast-forward (sim/stepper.ts).
  const simSystems: System[] = [];
  const layers: DrawLayer[] = [];
  for (const m of modules) {
    m.init?.(world);
    if (m.systems) {
      systems.push(...m.systems);
      if (SIM_MODULES.includes(m)) simSystems.push(...m.systems);
    }
    if (m.layers) layers.push(...m.layers);
  }
  layers.sort((a, b) => a.z - b.z);
  function run(list: readonly System[], dt: number): void {
    world.tick++;
    world.time += dt;
    // A petition stops the clock: only the systems that hear the answer keep running.
    const frozen = world.moot.pending !== null || world.moot.oathOffer !== null;
    for (let i = 0; i < list.length; i++) {
      const s = list[i] as System;
      if (!frozen || s.whileFrozen) s.update(world, dt);
    }
    // Cleanup: pools compact once per tick, after every system has run.
    world.foes.compact();
    world.heroes.compact();
    world.input.action = false;
  }
  // A game built from hand-picked modules (tests) has no list to tell them apart: all of them step.
  const skipList = simSystems.length > 0 ? simSystems : systems;
  setStepper(world, (dt) => run(skipList, dt));
  return {
    world,
    step(dt) {
      run(systems, dt);
    },
    render(r, alpha) {
      for (let i = 0; i < layers.length; i++) (layers[i] as DrawLayer).draw(world, r, alpha);
    },
  };
}

/** A headless game: sim modules only. `issue()` commands before each `step`. */
export function createHeadlessGame(opts: WorldOptions = {}): Game {
  return createGame({ ...opts, modules: SIM_MODULES });
}
