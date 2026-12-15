import { describe, expect, it } from 'vitest';
import { FOES } from '../../content/foes';
import { HERO_RULES, TOWER } from '../../content/heroes';
import { tileCx, tileCy } from '../../sim/grid';
import type { Foe } from '../../sim/types';
import { placeBuilding, type World } from '../../sim/world';
import { createGame, type Game } from '../game';
import { towersModule } from './index';

const DT = 1 / 60;
const TOWER_AT = [2, 8] as const;

function setup() {
  const game = createGame({ seed: 'towers', modules: [towersModule] });
  const w = game.world;
  const tower = placeBuilding(w, 'tower', TOWER_AT[0], TOWER_AT[1]);
  tower.staff = 1;
  const shots: { x0: number; y0: number; x1: number; y1: number }[] = [];
  w.events.on('shot', (e) => shots.push({ x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1 }));
  const kills: number[] = [];
  w.events.on('foeDied', (e) => kills.push(e.byHero));
  const sfx: string[] = [];
  w.events.on('sfx', (e) => sfx.push(e.id));
  return { game, w, tower, shots, kills, sfx };
}

function run(game: Game, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
}

function wolfOn(w: World, tx: number, ty: number, hp = 9999): Foe {
  const f = w.foes.spawn() as Foe;
  Object.assign(f, {
    id: w.nextId(),
    x: tileCx(tx),
    y: tileCy(ty),
    prevX: tileCx(tx),
    prevY: tileCy(ty),
    vx: 0,
    vy: 0,
    r: FOES.wolf.r,
    kind: 'wolf',
    hp,
    maxHp: hp,
    state: 'approach',
    stateT: 0,
    targetTile: -1,
    targetHero: 0,
    attackT: 0,
    lairId: 0,
    loot: 0,
    flashT: 0,
    facing: 1,
    t: 0,
  } satisfies Partial<Foe>);
  return f;
}

describe('watchtowers', () => {
  it('shoot a foe within 3 plots once a second, from the tower top', () => {
    const { game, w, shots, sfx } = setup();
    const wolf = wolfOn(w, TOWER_AT[0] + 3, TOWER_AT[1] - 3);
    game.step(DT);
    expect(shots).toHaveLength(1);
    run(game, 4.5);
    expect(shots).toHaveLength(5);
    expect(wolf.hp).toBe(9999 - 5 * TOWER.dmg);
    expect(shots[0]).toEqual({
      x0: tileCx(TOWER_AT[0]),
      y0: tileCy(TOWER_AT[1]) - 30,
      x1: wolf.x,
      y1: wolf.y - 6,
    });
    expect(sfx).toEqual(['arrow', 'arrow', 'arrow', 'arrow', 'arrow']);
  });

  it('leave a foe 4 plots off alone', () => {
    const { game, w, shots } = setup();
    const wolf = wolfOn(w, TOWER_AT[0] + 4, TOWER_AT[1]);
    run(game, 3);
    expect(shots).toHaveLength(0);
    expect(wolf.hp).toBe(9999);
  });

  it('pick the nearest foe in range, and the kill is nobody’s', () => {
    const { game, w, kills } = setup();
    const far = wolfOn(w, TOWER_AT[0] + 3, TOWER_AT[1], 4);
    const near = wolfOn(w, TOWER_AT[0] + 1, TOWER_AT[1], 4);
    game.step(DT);
    expect(near.active).toBe(false);
    expect(far.active).toBe(true);
    run(game, 1.1);
    expect(far.active).toBe(false);
    expect(kills).toEqual([0, 0]);
  });

  it('do nothing unstaffed, scared off or unfinished', () => {
    const { game, w, tower, shots } = setup();
    wolfOn(w, TOWER_AT[0] + 1, TOWER_AT[1]);
    tower.staff = 0;
    run(game, 2);
    tower.staff = 1;
    tower.scaredT = 5;
    run(game, 2);
    tower.scaredT = 0;
    tower.buildT = 1;
    run(game, 2);
    expect(shots).toHaveLength(0);
    tower.buildT = 0;
    game.step(DT);
    expect(shots).toHaveLength(1);
  });

  it('hit a quarter harder with a working smithy', () => {
    const { game, w } = setup();
    placeBuilding(w, 'smithy', 0, 8).staff = 1;
    const wolf = wolfOn(w, TOWER_AT[0] + 1, TOWER_AT[1]);
    game.step(DT);
    expect(wolf.hp).toBe(9999 - TOWER.dmg * HERO_RULES.smithyMul);
  });

  it('each keep their own time', () => {
    const { game, w, shots } = setup();
    wolfOn(w, TOWER_AT[0] + 1, TOWER_AT[1]);
    run(game, 0.5);
    placeBuilding(w, 'tower', TOWER_AT[0] + 2, TOWER_AT[1]).staff = 1;
    run(game, 1.1);
    // The first tower at 0 and 1 s, the second at 0.5 and 1.5 s.
    expect(shots.map((s) => s.x0)).toEqual([
      tileCx(TOWER_AT[0]),
      tileCx(TOWER_AT[0] + 2),
      tileCx(TOWER_AT[0]),
      tileCx(TOWER_AT[0] + 2),
    ]);
  });
});
