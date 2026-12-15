// Every row of art-direction.md → "Motion and juice": the event goes in, the reaction comes out.
import { describe, expect, it } from 'vitest';
import { SFX_IDS } from '../../audio';
import { TERROR_LINES } from '../../content/lines';
import { SHIRES } from '../../content/shires';
import type { GameEvents } from '../../engine/events';
import { tileCx, tileCy } from '../../sim/grid';
import { FOE_KINDS, MAP_H, MAP_W, MAP_X, MAP_Y, type Hero } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import type { Renderer } from '../renderer';
import { BANNER_TIME } from './banner';
import {
  Fx,
  HIT_SFX_GAP,
  PARTICLE_BUDGET,
  SMASH_SFX_GAP,
  buildingFlash,
  buildingLift,
  fxFor,
  initFx,
} from './fxSystem';
import { HITSTOP_MAX } from './hitstop';
import { PK, type ParticleKind } from './particles';
import { SHAKE_MAX } from './shake';
import { ARROW_TIME } from './shots';

const DT = 1 / 60;

interface Rig {
  w: World;
  fx: Fx;
  sfx: string[];
  shakes: GameEvents['shake'][];
  hitstops: number[];
}

function rig(): Rig {
  const w = createWorld({ seed: 'reactions' });
  const fx = new Fx({ haptic: () => {}, hitstop: () => {} });
  fx.attach(w);
  const out: Rig = { w, fx, sfx: [], shakes: [], hitstops: [] };
  w.events.on('sfx', (e) => out.sfx.push(e.id));
  w.events.on('shake', (e) => out.shakes.push({ ...e }));
  w.events.on('hitstop', (e) => out.hitstops.push(e.dur));
  return out;
}

function count(fx: Fx, kind: ParticleKind): number {
  let n = 0;
  for (let i = 0; i < fx.particles.count; i++) if (fx.particles.kind[i] === kind) n++;
  return n;
}

function texts(fx: Fx): string[] {
  return fx.popups.items.filter((p) => p.active).map((p) => p.text);
}

function run(fx: Fx, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) fx.update(DT);
}

const PLOT = { tx: 2, ty: 8 };

describe('building rows', () => {
  it('buildingPlaced: a dust puff at the plot centre, and no sound of its own', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('buildingPlaced', { id: 5, kind: 'cot', ...PLOT });
    expect(count(fx, PK.puff)).toBe(6);
    for (let i = 0; i < fx.particles.count; i++) {
      expect(Math.abs((fx.particles.x[i] as number) - tileCx(PLOT.tx))).toBeLessThanOrEqual(12);
      expect(Math.abs((fx.particles.y[i] as number) - tileCy(PLOT.ty))).toBeLessThanOrEqual(12);
    }
    expect(sfx).toEqual([]);
  });

  it('buildingFinished: 6 gold sparkles and the sprite stands 2 px tall for 3 frames', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('buildingFinished', { id: 5, kind: 'cot', ...PLOT });
    expect(count(fx, PK.sparkle)).toBe(6);
    expect(fx.buildingLift(5)).toBe(2);
    expect(fx.buildingLift(6)).toBe(0);
    fx.update(DT);
    fx.update(DT);
    expect(fx.buildingLift(5)).toBe(2);
    fx.update(DT);
    fx.update(DT);
    expect(fx.buildingLift(5)).toBe(0);
    expect(sfx).toEqual([]);
  });

  it('a finished minster rings the bell; nothing else does', () => {
    const { w, sfx } = rig();
    w.events.emit('buildingFinished', { id: 5, kind: 'well', ...PLOT });
    w.events.emit('buildingFinished', { id: 6, kind: 'minster', ...PLOT });
    expect(sfx).toEqual(['bell']);
  });

  it('houseChanged up: a flash, 10 sparkles rising and the new name', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('houseChanged', { id: 9, ...PLOT, from: 1, to: 2 });
    expect(count(fx, PK.sparkle)).toBe(10);
    expect(count(fx, PK.flash)).toBe(1);
    expect(fx.buildingFlash(9)).toBe(true);
    expect(texts(fx)).toEqual(['CROFT!']);
    for (let i = 0; i < fx.particles.count; i++) {
      if (fx.particles.kind[i] === PK.sparkle) expect(fx.particles.vy[i] as number).toBeLessThan(0);
    }
    w.events.emit('houseChanged', { id: 9, ...PLOT, from: 2, to: 3 });
    expect(texts(fx)).toEqual(['CROFT!', 'LONGHOUSE!']);
    fx.update(DT);
    fx.update(DT);
    fx.update(DT);
    expect(fx.buildingFlash(9)).toBe(false);
    expect(sfx).toEqual([]);
  });

  it('houseChanged down: a grey puff and "..."', () => {
    const { w, fx } = rig();
    w.events.emit('houseChanged', { id: 9, ...PLOT, from: 3, to: 2 });
    expect(count(fx, PK.puff)).toBe(6);
    expect(count(fx, PK.sparkle)).toBe(0);
    expect(texts(fx)).toEqual(['...']);
  });

  it('tithePaid: a coin "+N" floats up from the hall', () => {
    const { w, fx, sfx } = rig();
    const hall = w.buildings.find((b) => b.kind === 'hall')!;
    w.events.emit('tithePaid', { silver: 14 });
    const p = fx.popups.items.find((x) => x.active)!;
    expect(p.text).toBe('+14');
    expect(p.icon).toBe('icon_silver');
    expect(Math.abs(p.x - (tileCx(hall.tx) + 12))).toBeLessThanOrEqual(8);
    // `coins` is the folk module's to play.
    expect(sfx).toEqual([]);
  });

  it('buildingDamaged: shake 1 px 0.1 s, a flash for the town view, embers', () => {
    const { w, fx, shakes, hitstops } = rig();
    w.events.emit('buildingDamaged', { id: 9, kind: 'cot', ...PLOT, hp: 20 });
    expect(shakes).toEqual([{ mag: 1, dur: 0.1 }]);
    expect(hitstops).toEqual([]);
    expect(count(fx, PK.ember)).toBe(4);
    expect(fx.buildingFlash(9)).toBe(true);
    expect(fx.shake.active).toBe(true);
  });

  it('buildingDestroyed: shake 3 px 0.3 s, hitstop 0.08 s, 16 embers and smoke, burn', () => {
    const { w, fx, shakes, hitstops, sfx } = rig();
    w.events.emit('buildingDestroyed', { id: 9, kind: 'cot', ...PLOT });
    expect(shakes).toEqual([{ mag: 3, dur: 0.3 }]);
    expect(hitstops).toEqual([0.08]);
    expect(count(fx, PK.ember)).toBe(16);
    expect(count(fx, PK.puff)).toBe(8);
    expect(sfx).toEqual(['burn']);
  });

  it('the hall is 2×2: its reactions sit on the middle of the four plots', () => {
    const { w, fx } = rig();
    const hall = w.buildings.find((b) => b.kind === 'hall')!;
    w.events.emit('buildingPlaced', { id: hall.id, kind: 'hall', tx: hall.tx, ty: hall.ty });
    let sum = 0;
    for (let i = 0; i < fx.particles.count; i++) sum += fx.particles.x[i] as number;
    expect(Math.abs(sum / fx.particles.count - (tileCx(hall.tx) + 12))).toBeLessThan(6);
  });

  it('the module-level lift and flash read the world’s own Fx, and are 0 without one', () => {
    const w = createWorld({ seed: 'marks' });
    expect(buildingLift(w, 1)).toBe(0);
    expect(buildingFlash(w, 1)).toBe(false);
    initFx(w);
    w.events.emit('buildingFinished', { id: 1, kind: 'cot', ...PLOT });
    w.events.emit('buildingDamaged', { id: 2, kind: 'cot', ...PLOT, hp: 5 });
    expect(buildingLift(w, 1)).toBe(2);
    expect(buildingFlash(w, 2)).toBe(true);
    expect(buildingFlash(w, 1)).toBe(false);
    expect(fxFor(w)).toBeDefined();
  });
});

describe('fighting rows', () => {
  it('hit: 3 sparks; a number only for a blow of 8 or more', () => {
    const { w, fx } = rig();
    w.events.emit('hit', { x: 100, y: 200, dmg: 7, on: 'foe' });
    expect(count(fx, PK.spark)).toBe(3);
    expect(texts(fx)).toEqual([]);
    w.events.emit('hit', { x: 100, y: 200, dmg: 8, on: 'hero' });
    expect(count(fx, PK.spark)).toBe(6);
    expect(texts(fx)).toEqual(['8']);
  });

  it('the hit sound plays at most once per 80 ms', () => {
    const { w, fx, sfx } = rig();
    const hit = (): void => w.events.emit('hit', { x: 100, y: 200, dmg: 3, on: 'foe' });
    hit();
    hit();
    expect(sfx).toEqual(['hit']);
    // 4 ticks = 67 ms: still too soon.
    for (let i = 0; i < 4; i++) fx.update(DT);
    hit();
    expect(sfx).toEqual(['hit']);
    fx.update(DT);
    hit();
    expect(sfx).toEqual(['hit', 'hit']);
    // A long fight: never more than one per gap.
    sfx.length = 0;
    for (let i = 0; i < 120; i++) {
      hit();
      fx.update(DT);
    }
    expect(sfx.length).toBeLessThanOrEqual(Math.ceil(2 / HIT_SFX_GAP));
    expect(sfx.length).toBeGreaterThan(20);
  });

  it('the smash sound plays at most once per 150 ms', () => {
    const { w, fx, sfx } = rig();
    const smash = (): void =>
      w.events.emit('buildingDamaged', { id: 9, kind: 'cot', ...PLOT, hp: 20 });
    smash();
    smash();
    for (let i = 0; i < 8; i++) fx.update(DT);
    smash();
    expect(sfx).toEqual(['smash']);
    fx.update(DT);
    fx.update(DT);
    smash();
    expect(sfx).toEqual(['smash', 'smash']);
    expect(SMASH_SFX_GAP).toBe(0.15);
  });

  it('shot: an arrow rides the line for 0.12 s; frost leaves puffs along it', () => {
    const { w, fx, sfx } = rig();
    const sprites: { id: string; x: number; y: number }[] = [];
    const r = {
      sprite: (id: string, x: number, y: number) => sprites.push({ id, x, y }),
      rect: () => {},
      text: () => {},
      circle: () => {},
    } as unknown as Renderer;
    w.events.emit('shot', { x0: 10, y0: 100, x1: 110, y1: 100, kind: 'arrow' });
    expect(fx.shots.count).toBe(1);
    fx.update(DT);
    fx.draw(r);
    expect(sprites).toHaveLength(1);
    expect(sprites[0]!.id).toBe('fx_arrow');
    expect(sprites[0]!.x).toBeGreaterThan(10);
    expect(sprites[0]!.x).toBeLessThan(110);
    expect(sprites[0]!.y).toBe(100);
    run(fx, ARROW_TIME);
    expect(fx.shots.count).toBe(0);

    sprites.length = 0;
    w.events.emit('shot', { x0: 10, y0: 100, x1: 110, y1: 100, kind: 'frost' });
    expect(fx.shots.count).toBe(8);
    run(fx, 0.25);
    fx.draw(r);
    expect(sprites.length).toBeGreaterThan(3);
    for (const s of sprites) {
      expect(s.id).toBe('fx_frost');
      expect(s.x).toBeGreaterThan(10);
      expect(s.x).toBeLessThanOrEqual(110);
    }
    run(fx, 1);
    expect(fx.shots.count).toBe(0);
    // `arrow` is the shooter's sound.
    expect(sfx).toEqual([]);
  });

  it('a flood of shots reuses the ring', () => {
    const { w, fx } = rig();
    const before = fx.shots.t;
    for (let i = 0; i < 200; i++) {
      w.events.emit('shot', { x0: 0, y0: 50, x1: 200, y1: 300, kind: i % 2 ? 'frost' : 'arrow' });
    }
    expect(fx.shots.count).toBeLessThanOrEqual(fx.shots.t.length);
    expect(fx.shots.t).toBe(before);
  });

  it('foeDied: a puff and the death sound; shake and hitstop only for a terror', () => {
    const { w, fx, shakes, hitstops, sfx } = rig();
    w.events.emit('foeDied', { id: 3, kind: 'wolf', x: 100, y: 200, byHero: 0, xp: 1 });
    expect(count(fx, PK.puff)).toBe(6);
    expect(count(fx, PK.sparkle)).toBe(0);
    expect(shakes).toEqual([]);
    expect(hitstops).toEqual([]);
    expect(sfx).toEqual(['foe_die']);
  });

  it('a terror dies: shake 3 px 0.5 s, hitstop 0.12 s, 30 sparkles', () => {
    const { w, fx, shakes, hitstops } = rig();
    w.events.emit('foeDied', { id: 3, kind: 'hrimfang', x: 100, y: 200, byHero: 0, xp: 10 });
    expect(shakes).toEqual([{ mag: 3, dur: 0.5 }]);
    expect(hitstops).toEqual([0.12]);
    expect(count(fx, PK.sparkle)).toBe(30);
  });

  it('every foe kind has a puff colour of its own material', () => {
    const { w, fx } = rig();
    const seen = new Set<number>();
    for (const kind of FOE_KINDS) {
      fx.particles.clear();
      w.events.emit('foeDied', { id: 3, kind, x: 100, y: 200, byHero: 0, xp: 1 });
      seen.add(fx.particles.ramp[0] as number);
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('heroDied: a puff and the hero’s death sound', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('heroDied', { id: 3, kind: 'huscarl', name: 'Wulf', x: 100, y: 200 });
    expect(count(fx, PK.puff)).toBe(6);
    expect(sfx).toEqual(['hero_die']);
  });

  it('heroLeveled: a gold ring from the hero and "LEVEL 2"', () => {
    const { w, fx, sfx } = rig();
    const h = w.heroes.spawn() as Hero;
    Object.assign(h, { id: 77, x: 120, y: 180, level: 2 });
    w.events.emit('heroLeveled', { id: 77, kind: 'huscarl', name: 'Wulf', level: 2 });
    expect(count(fx, PK.ring)).toBe(2);
    expect(fx.particles.x[0]).toBe(120);
    expect(texts(fx)).toEqual(['LEVEL 2']);
    // A hero that has since died: nothing to ring.
    w.events.emit('heroLeveled', { id: 78, kind: 'huscarl', name: 'Gone', level: 3 });
    expect(count(fx, PK.ring)).toBe(2);
    // `level_up` is the heroes module's.
    expect(sfx).toEqual([]);
  });
});

describe('caps', () => {
  it('no shake fx asks for passes 3 px, no hitstop 0.12 s, whatever happens', () => {
    const { w, fx, shakes, hitstops } = rig();
    for (const kind of FOE_KINDS) {
      w.events.emit('foeDied', { id: 3, kind, x: 100, y: 200, byHero: 0, xp: 1 });
      w.events.emit('buildingDestroyed', { id: 9, kind: 'hall', tx: 3, ty: 5 });
      w.events.emit('buildingDamaged', { id: 9, kind: 'cot', ...PLOT, hp: 1 });
    }
    expect(shakes.length).toBeGreaterThan(10);
    for (const s of shakes) expect(s.mag).toBeLessThanOrEqual(SHAKE_MAX);
    for (const d of hitstops) expect(d).toBeLessThanOrEqual(HITSTOP_MAX);
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      fx.update(DT);
      seen = Math.max(seen, Math.abs(fx.shake.x), Math.abs(fx.shake.y));
    }
    expect(seen).toBeGreaterThan(0);
    expect(seen).toBeLessThanOrEqual(SHAKE_MAX);
  });

  it('a battle in a blizzard stays inside the particle budget and never grows a pool', () => {
    const { w, fx } = rig();
    const arrays = [fx.particles.x, fx.weather.x, fx.weather.px, fx.shots.t];
    w.events.emit('seasonChanged', { year: 1, season: 2 });
    w.events.emit('seasonChanged', { year: 1, season: 3 });
    let peak = 0;
    for (let i = 0; i < 300; i++) {
      w.events.emit('foeDied', { id: i, kind: 'skarde', x: 100, y: 200, byHero: 0, xp: 1 });
      w.events.emit('buildingDestroyed', { id: 9, kind: 'cot', ...PLOT });
      w.events.emit('hit', { x: 100, y: 200, dmg: 9, on: 'foe' });
      w.events.emit('houseChanged', { id: 9, ...PLOT, from: 1, to: 2 });
      fx.update(DT);
      peak = Math.max(peak, fx.live);
    }
    expect(peak).toBeGreaterThan(100);
    expect(peak).toBeLessThanOrEqual(PARTICLE_BUDGET);
    expect(PARTICLE_BUDGET).toBe(200);
    expect([fx.particles.x, fx.weather.x, fx.weather.px, fx.shots.t]).toEqual(arrays);
    expect(fx.particles.x).toBe(arrays[0]);
  });
});

describe('banners and toasts', () => {
  it('terrorArrived: a 2 s banner with the terror’s title and subtitle, and one horn', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('terrorArrived', { id: 50, kind: 'barrowking' });
    expect(fx.banner.visible).toBe(true);
    expect(fx.banner.title).toBe(TERROR_LINES.barrowking.title);
    expect(fx.banner.subtitle).toBe(TERROR_LINES.barrowking.subtitle);
    expect(sfx).toEqual(['horn']);
    run(fx, BANNER_TIME - 0.1);
    expect(fx.banner.visible).toBe(true);
    run(fx, 0.2);
    expect(fx.banner.visible).toBe(false);
    expect(BANNER_TIME).toBe(2);
  });

  it('a foe with no banner lines falls back to its name', () => {
    const { w, fx } = rig();
    w.events.emit('terrorArrived', { id: 50, kind: 'ettin' });
    expect(fx.banner.title).toBe('ETTIN');
    expect(fx.banner.subtitle).toBe('');
  });

  it('the banner is a madder band across the middle of the map, drawn unshaken', () => {
    const { w, fx } = rig();
    const rects: { y: number; w: number; h: number }[] = [];
    const words: string[] = [];
    const r = {
      shakeX: 0,
      shakeY: 0,
      sprite: () => {},
      rect: (_x: number, y: number, rw: number, h: number) => rects.push({ y, w: rw, h }),
      text: (s: string) => words.push(s),
      circle: () => {},
    } as unknown as Renderer;
    w.events.emit('terrorArrived', { id: 50, kind: 'greyback' });
    run(fx, 0.5);
    fx.drawOverlay(r);
    const band = rects[0]!;
    expect(band.w).toBe(MAP_W);
    expect(band.y).toBeGreaterThan(MAP_Y + MAP_H / 4);
    expect(band.y + band.h).toBeLessThan(MAP_Y + (MAP_H * 3) / 4);
    expect(band.y + band.h / 2).toBe(MAP_Y + MAP_H / 2);
    expect(words).toEqual(['GREYBACK', 'The wolf-king and all his kin']);
  });

  it('charterGoalMet: a gold toast naming the goal', () => {
    const { w, fx, sfx } = rig();
    w.events.emit('charterGoalMet', { index: 0 });
    const goal = SHIRES[w.run.shire].charter[0]!;
    expect(fx.toasts.text).toBe(`CHARTER: ${goal.text.toUpperCase()}`);
    expect(fx.toasts.gold).toBe(true);
    w.events.emit('charterGoalMet', { index: 99 });
    expect(fx.toasts.queued).toBe(0);
    // `goal` is the rules module's.
    expect(sfx).toEqual([]);
  });

  it('an ordinary toast is not gold', () => {
    const { w, fx } = rig();
    w.events.emit('toast', { text: 'SOON' });
    expect(fx.toasts.gold).toBe(false);
  });
});

describe('seasons', () => {
  it('the first season of a reign is silent; later turns sound, winter with the wind', () => {
    const { w, sfx } = rig();
    w.events.emit('seasonChanged', { year: 1, season: 0 });
    expect(sfx).toEqual([]);
    w.events.emit('seasonChanged', { year: 1, season: 1 });
    w.events.emit('seasonChanged', { year: 1, season: 2 });
    w.events.emit('seasonChanged', { year: 1, season: 3 });
    w.events.emit('seasonChanged', { year: 2, season: 0 });
    expect(sfx).toEqual(['season', 'season', 'winter', 'season']);
  });

  it('weather is drawn inside the map rect only', () => {
    const { w, fx } = rig();
    const r = {
      sprite: () => {},
      rect: (x: number, y: number, rw: number, h: number) => {
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
        expect(x).toBeGreaterThanOrEqual(MAP_X);
        expect(x + rw).toBeLessThanOrEqual(MAP_X + MAP_W);
        expect(y).toBeGreaterThanOrEqual(MAP_Y);
        expect(y + h).toBeLessThanOrEqual(MAP_Y + MAP_H);
      },
      text: () => {},
      circle: () => {},
    } as unknown as Renderer;
    w.events.emit('seasonChanged', { year: 1, season: 2 });
    w.events.emit('seasonChanged', { year: 1, season: 3 });
    for (let i = 0; i < 600; i++) {
      fx.update(DT);
      fx.weather.draw(r, i);
    }
    w.events.emit('seasonChanged', { year: 2, season: 0 });
    for (let i = 0; i < 180; i++) {
      fx.update(DT);
      fx.weather.draw(r, i);
    }
  });
});

describe('sounds', () => {
  it('fx only ever plays the nine ids it owns, and each has a preset', () => {
    const { w, fx, sfx } = rig();
    const h = w.heroes.spawn() as Hero;
    Object.assign(h, { id: 77, x: 120, y: 180, level: 2 });
    w.events.emit('seasonChanged', { year: 1, season: 2 });
    const all: (() => void)[] = [
      () => w.events.emit('buildingPlaced', { id: 5, kind: 'cot', ...PLOT }),
      () => w.events.emit('buildingFinished', { id: 5, kind: 'minster', ...PLOT }),
      () => w.events.emit('buildingRazed', { id: 5, kind: 'cot', ...PLOT }),
      () => w.events.emit('houseChanged', { id: 5, ...PLOT, from: 1, to: 2 }),
      () => w.events.emit('houseChanged', { id: 5, ...PLOT, from: 2, to: 1 }),
      () => w.events.emit('tithePaid', { silver: 9 }),
      () => w.events.emit('folkArrived', { count: 1 }),
      () => w.events.emit('folkLeft', { count: 1, cause: 'mood' }),
      () => w.events.emit('hit', { x: 1, y: 1, dmg: 9, on: 'foe' }),
      () => w.events.emit('shot', { x0: 0, y0: 50, x1: 9, y1: 90, kind: 'arrow' }),
      () => w.events.emit('buildingDamaged', { id: 5, kind: 'cot', ...PLOT, hp: 3 }),
      () => w.events.emit('buildingDestroyed', { id: 5, kind: 'cot', ...PLOT }),
      () => w.events.emit('foeDied', { id: 3, kind: 'wolf', x: 9, y: 99, byHero: 0, xp: 1 }),
      () => w.events.emit('heroDied', { id: 4, kind: 'hunter', name: 'A', x: 9, y: 99 }),
      () => w.events.emit('heroLeveled', { id: 77, kind: 'huscarl', name: 'W', level: 2 }),
      () => w.events.emit('lairCleared', { id: 1, kind: 'den', tx: 1, ty: 1, byHero: 0 }),
      () => w.events.emit('terrorArrived', { id: 8, kind: 'greyback' }),
      () => w.events.emit('seasonChanged', { year: 1, season: 3 }),
      () => w.events.emit('seasonChanged', { year: 2, season: 0 }),
      () => w.events.emit('charterGoalMet', { index: 0 }),
    ];
    for (const fire of all) {
      fire();
      run(fx, 0.2);
    }
    expect([...new Set(sfx)].sort()).toEqual(
      ['bell', 'burn', 'foe_die', 'hero_die', 'hit', 'horn', 'season', 'smash', 'winter'].sort(),
    );
    // Once each: nothing is doubled.
    expect(sfx).toHaveLength(9);
    for (const id of sfx) expect(SFX_IDS).toContain(id);
  });
});
