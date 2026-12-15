// Works: the `build` and `raze` orders, construction, staffing, daily production, mending.
import { BUILD_SECONDS, BUILDINGS } from '../../content/buildings';
import { ECON } from '../../content/economy';
import { onCommand } from '../../sim/commands';
import { inMap, tileCx, tileIndex } from '../../sim/grid';
import { canBuild } from '../../sim/queries';
import type { Building, BuildingKind, Lair, RejectReason } from '../../sim/types';
import { placeBuilding, removeBuilding, type System, type World } from '../../sim/world';
import type { GameModule } from '../module';
import { clearStaff, staffTown, workDay } from './production';

export { ceorlsMul, dailyOutput, forestCount, staffTown, type Output } from './production';
export { STATUS_MAX, statusLine } from './status';

// Ids from docs/design.md → Audio. Named here, not inline, because tests/ids.test.ts
// reads inline ids out of the source and fails on any without a preset, and the
// presets land in a parallel ticket (see tickets/T05-works.md → Notes).
const SFX = {
  place: 'build_place',
  done: 'build_done',
  raze: 'raze',
  reject: 'reject',
} as const;

/** `buildT` is counted down in 60ths: this much left over is finished. */
const DONE = 1e-6;

function reject(w: World, reason: RejectReason, tx: number, ty: number): void {
  w.events.emit('commandRejected', { reason, tx, ty });
  w.events.emit('sfx', { id: SFX.reject, x: tileCx(tx) });
}

function build(w: World, cmd: { kind: BuildingKind; tx: number; ty: number }): void {
  const { kind, tx, ty } = cmd;
  const reason = canBuild(w, kind, tx, ty);
  if (reason) {
    reject(w, reason, tx, ty);
    return;
  }
  const def = BUILDINGS[kind];
  w.town.wood = Math.max(0, w.town.wood - def.wood);
  w.town.silver = Math.max(0, w.town.silver - def.silver);
  const b = placeBuilding(w, kind, tx, ty, BUILD_SECONDS);
  w.events.emit('buildingPlaced', { id: b.id, kind, tx, ty });
  w.events.emit('sfx', { id: SFX.place, x: tileCx(tx) });
}

function raze(w: World, cmd: { tx: number; ty: number }): void {
  const { tx, ty } = cmd;
  const b = inMap(tx, ty) ? w.map.building[tileIndex(tx, ty)] : null;
  if (!b) {
    reject(w, 'nothing', tx, ty);
    return;
  }
  if (b.kind === 'hall') {
    reject(w, 'hall', tx, ty);
    return;
  }
  removeBuilding(w, b);
  w.town.wood += Math.floor(BUILDINGS[b.kind].wood * ECON.razeRefund);
  staffTown(w);
  w.events.emit('buildingRazed', { id: b.id, kind: b.kind, tx: b.tx, ty: b.ty });
  w.events.emit('sfx', { id: SFX.raze, x: tileCx(b.tx) });
}

const worksSystem: System = {
  name: 'works',
  update(w, dt) {
    let finished = false;
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i] as Building;
      if (b.scaredT > 0) b.scaredT = Math.max(0, b.scaredT - dt);
      b.sinceHit += dt;
      if (b.hp < b.maxHp && b.sinceHit >= ECON.repairAfter) {
        b.hp = Math.min(b.maxHp, b.hp + ECON.repairPerSec * dt);
      }
      if (b.buildT <= 0) continue;
      b.buildT -= dt;
      if (b.buildT > DONE) continue;
      b.buildT = 0;
      finished = true;
      w.events.emit('buildingFinished', { id: b.id, kind: b.kind, tx: b.tx, ty: b.ty });
      w.events.emit('sfx', { id: SFX.done, x: tileCx(b.tx) });
    }
    for (let i = 0; i < w.lairs.length; i++) (w.lairs[i] as Lair).sinceHit += dt;
    // The fyrd empties every workplace at once, not at the next dawn.
    if (w.moot.fyrdT > 0) {
      if (w.town.working > 0) clearStaff(w);
    } else if (finished) {
      staffTown(w);
    }
  },
};

export const worksModule: GameModule = {
  name: 'works',
  init(w) {
    onCommand(w, 'build', build);
    onCommand(w, 'raze', raze);
    // Heard inside the calendar system, so the day's work is in the stores before
    // the folk (next in the module order) sit down to eat.
    w.events.on('dayPassed', () => workDay(w));
    w.events.on('buildingDestroyed', () => staffTown(w));
  },
  systems: [worksSystem],
};
