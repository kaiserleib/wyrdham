import { TOWER } from '../../content/heroes';
import { damageFoe } from '../../sim/combat';
import { plotDist, tileCx, tileCy } from '../../sim/grid';
import { isWorking, rangeOf, smithyMul } from '../../sim/queries';
import { MAP_X, MAP_Y, TILE, type Building, type Foe } from '../../sim/types';
import type { System, World } from '../../sim/world';
import { thegnsDamage } from '../favor';
import type { GameModule } from '../module';

/** Sixty steps of 1/60 don't sum to exactly 1: a reload this close to done is done. */
const READY = 1e-6;
/** Arrows leave from the tower's top, this far above its plot's centre. */
const TOP_PX = 30;

// Seconds until each tower may loose again. Keyed by the building, so it dies with it.
const reload = new WeakMap<Building, number>();

/** The nearest active foe whose plot is within `range` plots of the tower's, or null. */
function nearestInRange(w: World, b: Building, range: number): Foe | null {
  const cx = tileCx(b.tx);
  const cy = tileCy(b.ty);
  const foes = w.foes;
  let best: Foe | null = null;
  let bestD = Infinity;
  for (let i = 0; i < foes.count; i++) {
    const f = foes.items[i] as Foe;
    if (!f.active) continue;
    const tx = Math.floor((f.x - MAP_X) / TILE);
    const ty = Math.floor((f.y - MAP_Y) / TILE);
    if (plotDist(b.tx, b.ty, tx, ty) > range) continue;
    const dx = f.x - cx;
    const dy = f.y - cy;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

const towersSystem: System = {
  name: 'towers',
  update(w, dt) {
    if (w.phase !== 'play') return;
    const range = rangeOf(w, 'tower');
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i] as Building;
      if (b.kind !== 'tower') continue;
      const t = Math.max(0, (reload.get(b) ?? 0) - dt);
      reload.set(b, t);
      // An unmanned tower still finishes its reload, so the watch shoots as soon as it is back.
      if (t > READY || w.foes.count === 0 || !isWorking(b)) continue;
      const f = nearestInRange(w, b, range);
      if (!f) continue;
      reload.set(b, TOWER.every);
      const x = tileCx(b.tx);
      const y = tileCy(b.ty) - TOP_PX;
      w.events.emit('shot', { x0: x, y0: y, x1: f.x, y1: f.y - 6, kind: 'arrow' });
      w.events.emit('sfx', { id: 'arrow', x });
      damageFoe(w, f, TOWER.dmg * smithyMul(w) * thegnsDamage(w), 0);
    }
  },
};

export const towersModule: GameModule = {
  name: 'towers',
  systems: [towersSystem],
};
