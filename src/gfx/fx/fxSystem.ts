import { FOES } from '../../content/foes';
import { TERROR_LINES, type TerrorLines } from '../../content/lines';
import { SHIRES } from '../../content/shires';
import type { GameEvents } from '../../engine/events';
import { createRng, type Rng } from '../../engine/rng';
import { platform, type HapticKind } from '../../platform';
import { findHero } from '../../sim/combat';
import { tileCx, tileCy } from '../../sim/grid';
import { TILE, WORLD_W, type BuildingKind, type EntityId, type FoeKind } from '../../sim/types';
import type { DrawLayer, System, World } from '../../sim/world';
import { GOLDLEAF, IRON, MADDER, VELLUM, WHITE } from '../palette';
import type { Renderer } from '../renderer';
import { Banner } from './banner';
import { requestHitstop } from './hitstop';
import { initMusic } from './music';
import { PK, ParticlePool, RAMP, type RampId } from './particles';
import { Popups, numLabel, plusLabel } from './popups';
import { Shake } from './shake';
import { Shots } from './shots';
import { Toasts } from './toasts';
import { SNOW_CAPACITY, Weather } from './weather';

export const FX_Z = 70;
/** Above the playfield and the stick, below the HUD (100): toasts never shake. */
export const FX_OVERLAY_Z = 95;

let hapticsEnabled = true;

/** The settings screen flips this; on by default. */
export function setHapticsEnabled(on: boolean): void {
  hapticsEnabled = on;
}

export function hapticsAreEnabled(): boolean {
  return hapticsEnabled;
}

export interface FxOptions {
  /** Default: `platform.haptics.impact`, when haptics are enabled. */
  haptic?: (kind: HapticKind) => void;
  /** Default: `requestHitstop` (gated, wired to the loop by main.ts). */
  hitstop?: (dur: number) => void;
}

function defaultHaptic(kind: HapticKind): void {
  if (hapticsEnabled) platform.haptics.impact(kind);
}

function defaultHitstop(dur: number): void {
  requestHitstop(dur);
}

/** Live particles of every sort (bursts and weather together) never pass this. */
export const PARTICLE_BUDGET = 200;
/** A blow this hard, or harder, shows its number. */
export const POPUP_DMG = 8;
export const HIT_SFX_GAP = 0.08;
export const SMASH_SFX_GAP = 0.15;
/** A finished building stands 2 px tall for 3 frames; a flash lasts 2. */
const POP_TIME = 3 / 60;
const POP_LIFT = 2;
const FLASH_TIME = 2 / 60;
const MARKS = 8;

// Payloads that never vary are made once: an event costs no allocation.
const SHAKE_DAMAGED = Object.freeze({ mag: 1, dur: 0.1 });
const SHAKE_DESTROYED = Object.freeze({ mag: 3, dur: 0.3 });
const SHAKE_TERROR = Object.freeze({ mag: 3, dur: 0.5 });
const HITSTOP_DESTROYED = Object.freeze({ dur: 0.08 });
const HITSTOP_TERROR = Object.freeze({ dur: 0.12 });

const HOUSE_WORDS = ['', 'COT', 'CROFT!', 'LONGHOUSE!'] as const;
const LEVEL_WORDS = ['', 'LEVEL 1', 'LEVEL 2', 'LEVEL 3'] as const;

/** The colour a foe goes up in. */
const FOE_RAMP: Readonly<Record<FoeKind, RampId>> = {
  wolf: RAMP.iron,
  wight: RAMP.wight,
  raider: RAMP.madder,
  ettin: RAMP.oak,
  greyback: RAMP.snow,
  barrowking: RAMP.wight,
  skarde: RAMP.madder,
  grumgrim: RAMP.smoke,
  hrimfang: RAMP.frost,
};

const TERROR_TEXT = TERROR_LINES as Readonly<Record<string, TerrorLines | undefined>>;

/** Centre of a building's footprint: the hall covers 2×2 plots from its top-left. */
function plotX(kind: BuildingKind, tx: number): number {
  return tileCx(tx) + (kind === 'hall' ? TILE / 2 : 0);
}

function plotY(kind: BuildingKind, ty: number): number {
  return tileCy(ty) + (kind === 'hall' ? TILE / 2 : 0);
}

/**
 * Listens to world events and draws the juice. Never writes world state and
 * never touches `world.rng`: it has its own rng, so having fx attached can't
 * change the sim.
 */
export class Fx {
  readonly particles = new ParticlePool();
  readonly shake = new Shake();
  readonly toasts = new Toasts();
  readonly popups = new Popups();
  readonly weather = new Weather();
  readonly banner = new Banner();
  readonly shots = new Shots();

  private rng: Rng = createRng('fx');
  private w: World | null = null;
  private offs: (() => void)[] = [];
  private tick = 0;
  /** Seconds this Fx has run: what the sound rate limits are measured on. */
  private clock = 0;
  private lastHit = -Infinity;
  private lastSmash = -Infinity;
  /** False until the reign's first `seasonChanged`, which arrives without a sweep or a horn. */
  private begun = false;
  // Buildings popping or flashing right now, for the town view to read.
  private readonly markId = new Int32Array(MARKS);
  private readonly markPop = new Float32Array(MARKS);
  private readonly markFlash = new Float32Array(MARKS);
  private readonly sfxPayloads = new Map<string, { id: string }>();
  private readonly haptic: (kind: HapticKind) => void;
  private readonly hitstop: (dur: number) => void;

  constructor(opts: FxOptions = {}) {
    this.haptic = opts.haptic ?? defaultHaptic;
    this.hitstop = opts.hitstop ?? defaultHitstop;
    // Weather has its own fixed pool; together they stay inside the budget.
    this.particles.budget = PARTICLE_BUDGET - SNOW_CAPACITY;
  }

  /** Subscribes to `w.events` and resets all effects. Returns an unsubscribe. */
  attach(w: World): () => void {
    this.detach();
    this.w = w;
    // Seeded from the run so replays look the same, but a separate stream from world.rng.
    this.rng = createRng(`${w.run.seed}#fx`);
    this.clear();
    const ev = w.events;
    this.offs = [
      ev.on('shake', this.onShake),
      ev.on('hitstop', this.onHitstop),
      ev.on('haptic', this.onHaptic),
      ev.on('toast', this.onToast),
      // The rows of art-direction.md → "Motion and juice", in its order.
      ev.on('buildingPlaced', this.onPlaced),
      ev.on('buildingFinished', this.onFinished),
      ev.on('buildingRazed', this.onRazed),
      ev.on('houseChanged', this.onHouse),
      ev.on('tithePaid', this.onTithe),
      ev.on('hit', this.onHit),
      ev.on('shot', this.onShot),
      ev.on('buildingDamaged', this.onDamaged),
      ev.on('buildingDestroyed', this.onDestroyed),
      ev.on('foeDied', this.onFoeDied),
      ev.on('heroDied', this.onHeroDied),
      ev.on('heroLeveled', this.onLeveled),
      ev.on('lairCleared', this.onLair),
      ev.on('terrorArrived', this.onTerror),
      ev.on('seasonChanged', this.onSeason),
      ev.on('charterGoalMet', this.onGoal),
    ];
    return () => this.detach();
  }

  detach(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.w = null;
  }

  clear(): void {
    this.particles.clear();
    this.shake.reset();
    this.toasts.clear();
    this.popups.clear();
    this.weather.clear();
    this.banner.clear();
    this.shots.clear();
    this.markPop.fill(0);
    this.markFlash.fill(0);
    this.begun = false;
    this.lastHit = this.lastSmash = -Infinity;
  }

  update(dt: number): void {
    this.tick++;
    this.clock += dt;
    this.particles.update(dt);
    this.shots.update(dt);
    this.weather.update(dt);
    this.popups.update(dt);
    this.toasts.update(dt);
    this.banner.update(dt);
    this.shake.update(dt, this.rng);
    for (let i = 0; i < MARKS; i++) {
      if ((this.markPop[i] as number) > 0) this.markPop[i] = (this.markPop[i] as number) - dt;
      if ((this.markFlash[i] as number) > 0) this.markFlash[i] = (this.markFlash[i] as number) - dt;
    }
  }

  /** Bursts, weather and banners alive right now: what the budget counts. */
  get live(): number {
    return this.particles.count + this.weather.flakes + this.weather.petals;
  }

  /** Playfield effects: everything that shakes with the world. */
  draw(r: Renderer, alpha = 1): void {
    this.weather.draw(r, this.tick);
    this.shots.draw(r);
    // Seconds behind the latest tick this frame shows (0 at alpha 1).
    this.particles.draw(r, this.tick, (1 - alpha) / 60);
    this.popups.draw(r, this.tick);
  }

  /** Banners: drawn unshaken, over everything but the HUD. */
  drawOverlay(r: Renderer): void {
    this.banner.draw(r);
    this.toasts.draw(r, WORLD_W);
  }

  /** Px to draw building `id` higher this frame: 2 for the 3 frames after it is finished. */
  buildingLift(id: EntityId): number {
    for (let i = 0; i < MARKS; i++) {
      if (this.markId[i] === id && (this.markPop[i] as number) > 0) return POP_LIFT;
    }
    return 0;
  }

  /** Building `id` should be drawn all white this frame (a house bettered itself, or it was hit). */
  buildingFlash(id: EntityId): boolean {
    for (let i = 0; i < MARKS; i++) {
      if (this.markId[i] === id && (this.markFlash[i] as number) > 0) return true;
    }
    return false;
  }

  /** An expanding outline circle. */
  ring(x: number, y: number, ramp: RampId, r0: number, grow: number, ttl = 0.22): void {
    this.particles.spawn(PK.ring, x, y, 0, 0, ttl, ramp, r0, 0, 1, grow);
  }

  /** `n` sparks fanned ±`spread` rad around direction `dir`. */
  sparks(
    n: number,
    x: number,
    y: number,
    dir: number,
    spread: number,
    ramp: RampId,
    speed = 90,
    size = 1,
  ): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      const a = dir + rng.range(-spread, spread);
      const s = speed * rng.range(0.6, 1.4);
      this.particles.spawn(
        PK.spark,
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s,
        rng.range(0.12, 0.24),
        ramp,
        size,
        120,
        0.05,
      );
    }
  }

  /** `n` square shards thrown outward and pulled down by gravity. */
  shards(n: number, x: number, y: number, ramp: RampId, gravity = 420): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      this.particles.spawn(
        PK.shard,
        x + rng.range(-3, 3),
        y + rng.range(-3, 3),
        rng.range(-70, 70),
        rng.range(-110, -20),
        rng.range(0.3, 0.5),
        ramp,
        rng.int(2, 3),
        gravity,
      );
    }
  }

  /** `n` soft puffs spreading sideways and drifting up: dust, smoke, a foe's end. */
  puffs(n: number, x: number, y: number, ramp: RampId, size = 3, rise = 14, ttl = 0.45): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      this.particles.spawn(
        PK.puff,
        x + rng.range(-7, 7),
        y + rng.range(-3, 3),
        rng.range(-40, 40),
        -rise * rng.range(0.4, 1.6),
        ttl * rng.range(0.7, 1.3),
        ramp,
        size + rng.int(0, 1),
        0,
        0.08,
      );
    }
  }

  /** `n` twinkles rising from around a point. */
  sparkles(n: number, x: number, y: number, ramp: RampId, spread = 9): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      this.particles.spawn(
        PK.sparkle,
        x + rng.range(-spread, spread),
        y + rng.range(-spread, spread * 0.6),
        rng.range(-6, 6),
        rng.range(-42, -16),
        rng.range(0.45, 0.9),
        ramp,
        1,
        0,
        0.4,
      );
    }
  }

  /** `n` twinkles thrown outward in a ring: a terror's end. */
  burst(n: number, x: number, y: number, ramp: RampId): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const s = rng.range(30, 110);
      this.particles.spawn(
        PK.sparkle,
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s - 10,
        rng.range(0.55, 1.1),
        ramp,
        1,
        0,
        0.12,
      );
    }
  }

  /** `n` embers floating up off a burning plot. */
  embers(n: number, x: number, y: number, spread = 8): void {
    const rng = this.rng;
    for (let i = 0; i < n; i++) {
      this.particles.spawn(
        PK.ember,
        x + rng.range(-spread, spread),
        y + rng.range(-6, 6),
        rng.range(-16, 16),
        rng.range(-55, -18),
        rng.range(0.4, 0.95),
        RAMP.flame,
        1,
        -24,
        0.5,
      );
    }
  }

  private mark(id: EntityId, pop: number, flash: number): void {
    let slot = -1;
    for (let i = 0; i < MARKS; i++) {
      if (this.markId[i] === id) {
        slot = i;
        break;
      }
      if (slot < 0 && (this.markPop[i] as number) <= 0 && (this.markFlash[i] as number) <= 0) {
        slot = i;
      }
    }
    // All eight busy in the same three frames: the first gives way.
    if (slot < 0) slot = 0;
    if (this.markId[slot] !== id) {
      this.markId[slot] = id;
      this.markPop[slot] = 0;
      this.markFlash[slot] = 0;
    }
    if (pop > 0) this.markPop[slot] = pop;
    if (flash > 0) this.markFlash[slot] = flash;
  }

  /** Only the sounds no other module plays (see the ticket): one cached payload per id. */
  private sfx(id: string): void {
    let p = this.sfxPayloads.get(id);
    if (!p) {
      p = { id };
      this.sfxPayloads.set(id, p);
    }
    this.w?.events.emit('sfx', p);
  }

  // Listeners copy what they need off the payload and never keep it.

  private readonly onShake = (p: GameEvents['shake']): void => this.shake.add(p.mag, p.dur);
  private readonly onHitstop = (p: GameEvents['hitstop']): void => this.hitstop(p.dur);
  private readonly onHaptic = (p: GameEvents['haptic']): void => this.haptic(p.kind);
  private readonly onToast = (p: GameEvents['toast']): void => this.toasts.push(p.text);

  private readonly onPlaced = (e: GameEvents['buildingPlaced']): void => {
    this.puffs(6, plotX(e.kind, e.tx), plotY(e.kind, e.ty) + 8, RAMP.dust);
  };

  private readonly onFinished = (e: GameEvents['buildingFinished']): void => {
    this.mark(e.id, POP_TIME, 0);
    this.sparkles(6, plotX(e.kind, e.tx), plotY(e.kind, e.ty) - 2, RAMP.gold);
    if (e.kind === 'minster') this.sfx('bell');
  };

  private readonly onRazed = (e: GameEvents['buildingRazed']): void => {
    this.puffs(8, plotX(e.kind, e.tx), plotY(e.kind, e.ty) + 4, RAMP.dust, 3, 10);
  };

  private readonly onHouse = (e: GameEvents['houseChanged']): void => {
    const x = tileCx(e.tx);
    const y = tileCy(e.ty);
    if (e.to > e.from) {
      this.mark(e.id, 0, FLASH_TIME);
      this.particles.spawn(PK.flash, x, y, 0, 0, FLASH_TIME + 0.02, RAMP.white, 9);
      this.sparkles(10, x, y, RAMP.gold);
      this.popups.spawnText(x, y - 10, HOUSE_WORDS[e.to] ?? '', GOLDLEAF.light, 'ui');
    } else {
      this.puffs(6, x, y, RAMP.smoke);
      this.popups.spawnText(x, y - 10, '...', IRON.light, 'ui');
    }
  };

  private readonly onTithe = (e: GameEvents['tithePaid']): void => {
    const w = this.w;
    if (!w || e.silver <= 0) return;
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i];
      if (!b || b.kind !== 'hall') continue;
      const x = plotX('hall', b.tx);
      this.popups.spawnText(
        x + 5,
        plotY('hall', b.ty) - 26,
        plusLabel(e.silver),
        VELLUM.light,
        'ui',
        'icon_silver',
      );
      this.sparkles(3, x, plotY('hall', b.ty) - 22, RAMP.gold, 6);
      return;
    }
  };

  private readonly onHit = (e: GameEvents['hit']): void => {
    const hero = e.on === 'hero';
    this.sparks(3, e.x, e.y, -Math.PI / 2, Math.PI, hero ? RAMP.madder : RAMP.gold, 80, 2);
    if (e.dmg >= POPUP_DMG) {
      this.popups.spawnText(e.x, e.y - 6, numLabel(e.dmg), hero ? MADDER.hot : WHITE);
    }
    if (this.clock - this.lastHit >= HIT_SFX_GAP) {
      this.lastHit = this.clock;
      this.sfx('hit');
    }
  };

  private readonly onShot = (e: GameEvents['shot']): void => {
    if (e.kind === 'frost') this.shots.frost(e.x0, e.y0, e.x1, e.y1);
    else this.shots.arrow(e.x0, e.y0, e.x1, e.y1);
  };

  private readonly onDamaged = (e: GameEvents['buildingDamaged']): void => {
    this.mark(e.id, 0, FLASH_TIME);
    this.embers(4, plotX(e.kind, e.tx), plotY(e.kind, e.ty));
    this.w?.events.emit('shake', SHAKE_DAMAGED);
    if (this.clock - this.lastSmash >= SMASH_SFX_GAP) {
      this.lastSmash = this.clock;
      this.sfx('smash');
    }
  };

  private readonly onDestroyed = (e: GameEvents['buildingDestroyed']): void => {
    const x = plotX(e.kind, e.tx);
    const y = plotY(e.kind, e.ty);
    const wide = e.kind === 'hall' ? 18 : 9;
    this.particles.spawn(PK.flash, x, y, 0, 0, 0.05, RAMP.flame, wide + 2);
    this.embers(16, x, y, wide);
    this.puffs(8, x, y - 2, RAMP.smoke, 5, 34, 1.1);
    this.w?.events.emit('shake', SHAKE_DESTROYED);
    this.w?.events.emit('hitstop', HITSTOP_DESTROYED);
    this.sfx('burn');
  };

  private readonly onFoeDied = (e: GameEvents['foeDied']): void => {
    const terror = FOES[e.kind].terror === true;
    this.puffs(terror ? 12 : 6, e.x, e.y - 5, FOE_RAMP[e.kind], terror ? 4 : 3);
    this.sfx('foe_die');
    if (!terror) return;
    this.burst(30, e.x, e.y - 8, RAMP.gold);
    this.w?.events.emit('shake', SHAKE_TERROR);
    this.w?.events.emit('hitstop', HITSTOP_TERROR);
  };

  private readonly onHeroDied = (e: GameEvents['heroDied']): void => {
    this.puffs(6, e.x, e.y - 5, RAMP.woad);
    this.sfx('hero_die');
  };

  private readonly onLeveled = (e: GameEvents['heroLeveled']): void => {
    const h = this.w ? findHero(this.w, e.id) : null;
    if (!h) return;
    this.ring(h.x, h.y - 6, RAMP.gold, 3, 46, 0.4);
    this.ring(h.x, h.y - 6, RAMP.gold, 1, 34, 0.4);
    this.popups.spawnText(h.x, h.y - 16, LEVEL_WORDS[e.level] ?? '', GOLDLEAF.light, 'ui');
  };

  private readonly onLair = (e: GameEvents['lairCleared']): void => {
    this.puffs(6, tileCx(e.tx), tileCy(e.ty) + 4, RAMP.dust);
    this.sparkles(6, tileCx(e.tx), tileCy(e.ty), RAMP.gold);
  };

  private readonly onTerror = (e: GameEvents['terrorArrived']): void => {
    const lines = TERROR_TEXT[e.kind];
    this.banner.show(lines?.title ?? FOES[e.kind].name.toUpperCase(), lines?.subtitle ?? '');
    this.sfx('horn');
  };

  private readonly onSeason = (e: GameEvents['seasonChanged']): void => {
    // The first season of a reign just is: the land does not sweep in, and nothing sounds.
    const sweep = this.begun;
    this.begun = true;
    this.weather.turn(e.season, sweep, this.rng);
    if (!sweep) return;
    if (e.season === 3) this.sfx('winter');
    else this.sfx('season');
  };

  private readonly onGoal = (e: GameEvents['charterGoalMet']): void => {
    const goal = this.w ? SHIRES[this.w.run.shire].charter[e.index] : undefined;
    if (goal) this.toasts.push(`CHARTER: ${goal.text.toUpperCase()}`, true);
  };
}

// One Fx per world: the module is a singleton, but tests and scenes make many worlds.
const instances = new WeakMap<World, Fx>();

/** The Fx attached to a world by `fxModule.init`, if any. */
export function fxFor(w: World): Fx | undefined {
  return instances.get(w);
}

export function initFx(w: World): void {
  const fx = new Fx();
  fx.attach(w);
  instances.set(w, fx);
  initMusic(w);
}

/** For the town view: px to raise building `id` this frame (the pop when it is finished). */
export function buildingLift(w: World, id: EntityId): number {
  return instances.get(w)?.buildingLift(id) ?? 0;
}

/** For the town view: draw building `id` all white this frame. */
export function buildingFlash(w: World, id: EntityId): boolean {
  return instances.get(w)?.buildingFlash(id) ?? false;
}

export const fxSystem: System = {
  name: 'fx',
  update(w, dt) {
    instances.get(w)?.update(dt);
  },
};

export const fxLayers: readonly DrawLayer[] = [
  {
    // Before the background (z 0), so the whole playfield shakes together.
    name: 'fxShake',
    z: -1,
    draw(w, r) {
      const fx = instances.get(w);
      r.shakeX = fx ? fx.shake.x : 0;
      r.shakeY = fx ? fx.shake.y : 0;
    },
  },
  {
    name: 'fx',
    z: FX_Z,
    draw(w, r, alpha) {
      instances.get(w)?.draw(r, alpha);
    },
  },
  {
    name: 'fxOverlay',
    z: FX_OVERLAY_Z,
    draw(w, r) {
      r.shakeX = 0;
      r.shakeY = 0;
      instances.get(w)?.drawOverlay(r);
    },
  },
];
