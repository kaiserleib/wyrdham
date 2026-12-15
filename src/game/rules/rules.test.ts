import { describe, expect, it } from 'vitest';
import { REIGN_SECONDS } from '../../content/economy';
import type { Building } from '../../sim/types';
import { createGame } from '../game';
import { rulesModule, startRun } from './index';

function setup() {
  const game = createGame({ seed: 'rules', modules: [rulesModule] });
  const log: string[] = [];
  const ev = game.world.events;
  ev.on('runStarted', (e) => log.push(`started ${e.time}`));
  ev.on('reignEnded', (e) => log.push(`ended ${e.cause} ${e.victory}`));
  ev.on('runOver', (e) => log.push(`over ${e.victory}`));
  return { game, w: game.world, log };
}

describe('rules (stub)', () => {
  it('startRun announces the reign and can skip ahead', () => {
    const { w, log } = setup();
    startRun(w, 90);
    expect(w.run.time).toBe(90);
    expect(log).toEqual(['started 90']);
  });

  it('the reign ends in victory at the last Yule, once', () => {
    const { game, w, log } = setup();
    w.run.time = REIGN_SECONDS;
    game.step(1 / 60);
    game.step(1 / 60);
    expect(w.phase).toBe('over');
    expect(w.run).toMatchObject({ victory: true, cause: 'yule' });
    expect(log).toEqual(['ended yule true', 'over true']);
  });

  it('the reign is lost when the hall is destroyed', () => {
    const { w, log } = setup();
    const hall = w.buildings.find((b) => b.kind === 'hall') as Building;
    w.events.emit('buildingDestroyed', { id: hall.id, kind: 'cot', tx: 0, ty: 0 });
    expect(w.phase).toBe('play');
    w.events.emit('buildingDestroyed', { id: hall.id, kind: 'hall', tx: hall.tx, ty: hall.ty });
    expect(w.run).toMatchObject({ victory: false, cause: 'hallBurned' });
    expect(log).toEqual(['ended hallBurned false', 'over false']);
  });
});
