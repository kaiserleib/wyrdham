import { attachAudio } from '../audio';
import { flags } from '../debug/flags';
import type { Scene, ScenePointer } from '../engine/scene';
import { createGame, type Game } from '../game/game';
import { playUi } from '../game/playui';
import { startRun } from '../game/rules';
import type { Renderer } from '../gfx/renderer';
import type { UiEvent } from '../input';
import { recordRun, type RunResult } from '../meta';
import type { Foe, Hero, ShireId } from '../sim/types';
import { DEFAULT_SEED, type World } from '../sim/world';
import { flow } from './flow';

export interface GameSceneData {
  seed?: string;
  /** Default: the first shire. */
  shire?: ShireId;
  /** Start this many seconds into the run ("jump to moment", `?t=`). */
  startT?: number;
}

/** Seconds between the run ending and the results overlay. */
export const OVER_DELAY = 1.0;

/**
 * Owns one run: a `Game` from launch until the run ends or the player leaves. Pause
 * and results are overlays pushed over this scene; it doesn't update while one is
 * up, which is what pauses the sim.
 */
export class GameScene implements Scene {
  /** The run in progress, also while an overlay is on top of it (dev hooks, lifecycle). */
  static current: GameScene | null = null;
  private game: Game | null = null;
  private data: GameSceneData = {};
  private detachAudio: (() => void) | null = null;
  private detachKeys: (() => void) | null = null;
  // Requests are acted on after the tick's systems, never mid-tick.
  private pauseWanted = false;
  private result: RunResult | null = null;
  private overT = 0;

  get world(): World | null {
    return this.game?.world ?? null;
  }

  /** What RESTART and RETRY relaunch: the same seed and shire, from the start. */
  get relaunch(): GameSceneData {
    return { seed: this.data.seed, shire: this.data.shire };
  }

  enter(data?: unknown): void {
    this.data = (data ?? {}) as GameSceneData;
    this.game = createGame({
      seed: this.data.seed ?? flags.seed ?? DEFAULT_SEED,
      god: flags.god,
      shire: this.data.shire,
    });
    const w = this.game.world;
    GameScene.current = this;
    this.detachAudio = attachAudio(w.events);
    this.pauseWanted = false;
    this.result = null;
    w.events.on('pauseRequested', () => {
      this.pauseWanted = true;
    });
    w.events.on('runOver', () => {
      if (this.result) return;
      // Saved right away: a closed tab mustn't lose the score.
      this.result = recordRun(w.run.score);
      this.overT = OVER_DELAY;
    });
    startRun(w, this.data.startT ?? 0);
    if (flags.sandbox) this.detachKeys = bindSandboxKeys(w);
  }

  exit(): void {
    if (GameScene.current === this) GameScene.current = null;
    this.detachKeys?.();
    this.detachKeys = null;
    this.detachAudio?.();
    this.detachAudio = null;
    this.game?.world.events.clear();
    this.game = null;
  }

  /** Opens the pause overlay now (page hidden: no tick will run until it is back). */
  pauseNow(): void {
    this.pauseWanted = false;
    if (!this.game || this.result) return;
    flow.pause(this);
  }

  onPointer(e: ScenePointer): void {
    const w = this.world;
    if (w && !this.result) playUi.onPointer(w, e);
  }

  /** Menu keys (main.ts sends them to whichever scene is on top). Esc/P pause by `pauseRequested`. */
  onUi(e: UiEvent): void {
    const w = this.world;
    if (w && !this.result) playUi.onUi(w, e);
  }

  /** Every other key (main.ts): digits pick a sheet button, F is speed, D and C the bar. */
  onKey(code: string): void {
    const w = this.world;
    if (w && !this.result) playUi.onKey(w, code);
  }

  update(dt: number): void {
    const game = this.game;
    if (!game) return;
    const w = game.world;
    // Sheets slide and buttons spring back on the frame clock, also while the sim is stopped.
    playUi.update(w, dt);
    // An open sheet stops the sim; 2x steps it twice a frame.
    const steps = playUi.modal(w) ? 0 : playUi.speed(w);
    for (let i = 0; i < steps; i++) game.step(dt);
    if (this.result) {
      this.pauseWanted = false;
      if (this.overT <= 0) return;
      this.overT -= dt;
      if (this.overT <= 0) flow.results({ launch: this.relaunch, result: this.result });
    } else if (this.pauseWanted) {
      this.pauseNow();
    }
  }

  render(r: Renderer, alpha: number): void {
    const game = this.game;
    if (!game) return;
    r.ctx.fillStyle = '#000';
    r.ctx.fillRect(0, 0, r.width, r.height);
    game.render(r, alpha);
    if (flags.debug) drawHitboxes(game.world, r);
  }
}

/** `?debug`: reach circles straight from the sim, so a module can be seen before its art exists. */
function drawHitboxes(w: World, r: Renderer): void {
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (f.active) r.circle(f.x, f.y, f.r, '#f0f');
  }
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active) r.circle(h.x, h.y, h.r, '#0ff');
  }
}

/** `?sandbox` test keys: none yet. A feature ticket that wants one binds it here. */
function bindSandboxKeys(_w: World): () => void {
  return () => {};
}
