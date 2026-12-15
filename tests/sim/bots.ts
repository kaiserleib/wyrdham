// Bots for the headless harness. A bot plays the way the play UI does: by calling
// `issue(world, cmd)`, at most a few times a second. This file also loads in the
// browser (tools/autopilot.mjs imports it to play the game for screenshots and ads),
// so it must stay free of Node and Vitest imports. Keep the exported shape: `Bot`,
// `idleBot`, `reeveBot`, `godBot`, `SKILLS`.
//
// `reeveBot` only knows how to ask for cots and farms: the integration ticket teaches
// it to run a town and keeps the interface.
import { createRng, type Rng } from '../../src/engine/rng';
import { canBuild } from '../../src/sim/queries';
import { MAP_COLS, TILE_COUNT, type BuildingKind } from '../../src/sim/types';
import { issue, type World } from '../../src/sim/world';

export interface Bot {
  readonly name: string;
  /** The hall can't be hurt and the folk never leave (`world.god`) for the whole run. */
  readonly god: boolean;
  /** Called once per run, after the world is built. Bots seed their own rng from the run seed. */
  start(w: World): void;
  /** Called every tick before the systems run. */
  decide(w: World): void;
}

/** Never gives an order: proves nothing crashes with no player. */
export function idleBot(): Bot {
  return { name: 'idle', god: false, start() {}, decide() {} };
}

/** Human-ish skill knobs, so balance runs play like a person would. */
export interface BotSkill {
  name: string;
  /** Ticks between decisions (human reaction granularity). */
  reactTicks: number;
  /** Seconds of look-ahead when projecting threats. */
  lookahead: number;
  /** Extra clearance kept from threats, px. */
  margin: number;
  /** Aim error, px, applied to where it thinks a target is. */
  aimNoise: number;
}

export const SKILLS = {
  novice: { name: 'novice', reactTicks: 14, lookahead: 0.3, margin: 0, aimNoise: 24 },
  typical: { name: 'typical', reactTicks: 10, lookahead: 0.45, margin: 3, aimNoise: 10 },
  expert: { name: 'expert', reactTicks: 4, lookahead: 0.7, margin: 6, aimNoise: 2 },
} as const satisfies Record<string, BotSkill>;

export type SkillId = keyof typeof SKILLS;

/** Ticks between the reeve's orders. */
const ORDER_TICKS = 120;
const WANTS: readonly BuildingKind[] = ['cot', 'farm'];

/** Plays for real: a reeve raising a town. */
export function reeveBot(skill: BotSkill = SKILLS.typical): Bot {
  return reeve(`reeve-${skill.name}`, false);
}

/** The same reeve with the hall unhurtable: for filming, screenshots and "does the run hold up" tests. */
export function godBot(skill: BotSkill = SKILLS.expert): Bot {
  return reeve(`god-${skill.name}`, true);
}

function reeve(name: string, god: boolean): Bot {
  let rng: Rng = createRng('bot');
  let wait = 0;
  return {
    name,
    god,
    start(w) {
      // Its own stream: a bot must never draw from world.rng.
      rng = createRng(`${w.run.seed}#bot-${name}`);
      wait = ORDER_TICKS;
      w.god = god;
    },
    decide(w) {
      if (w.phase !== 'play' || --wait > 0) return;
      wait = ORDER_TICKS;
      const kind = rng.pick(WANTS);
      // The first legal plot from a random start: one order, no list of candidates.
      const from = rng.int(0, TILE_COUNT - 1);
      for (let n = 0; n < TILE_COUNT; n++) {
        const i = (from + n) % TILE_COUNT;
        const tx = i % MAP_COLS;
        const ty = Math.floor(i / MAP_COLS);
        if (canBuild(w, kind, tx, ty) !== null) continue;
        issue(w, { type: 'build', kind, tx, ty });
        return;
      }
    },
  };
}
