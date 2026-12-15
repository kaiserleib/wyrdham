import { describe, expect, it } from 'vitest';
import type { ScenePointer } from '../../engine/scene';
import type { Renderer } from '../../gfx/renderer';
import { createWorld } from '../../sim/world';
import { playUi, playUiLayout, playuiModule } from './index';
import { PAUSE_HIT_CSS } from './layout';

const pointer = (type: ScenePointer['type'], x: number, y: number): ScenePointer => ({
  type,
  id: 1,
  pointerType: 'touch',
  x,
  y,
});

describe('play UI (stub)', () => {
  it('a press on the pause button asks for a pause; elsewhere and on release it does not', () => {
    const w = createWorld();
    let asked = 0;
    w.events.on('pauseRequested', () => asked++);
    const p = playUi.pausePoint();
    playUi.onPointer(w, pointer('down', 120, 200));
    playUi.onPointer(w, pointer('up', p.x, p.y));
    expect(asked).toBe(0);
    playUi.onPointer(w, pointer('down', p.x, p.y));
    expect(asked).toBe(1);
  });

  it('the pause target is at least 44 CSS px and inside the buffer', () => {
    const l = playUiLayout();
    const p = playUi.pausePoint();
    expect(l.pauseHit.w).toBeGreaterThanOrEqual(Math.floor(PAUSE_HIT_CSS * 0.62));
    expect(p.x).toBeLessThan(l.width);
    expect(p.y).toBeGreaterThan(0);
  });

  it('is never modal and runs at 1x until the real UI lands', () => {
    const w = createWorld();
    expect(playUi.modal(w)).toBe(false);
    expect(playUi.speed(w)).toBe(1);
  });

  it('draws the date and the stores, floored', () => {
    const w = createWorld();
    w.town.food = 12.9;
    const texts: string[] = [];
    const sprites: string[] = [];
    const r = {
      width: 240,
      height: 400,
      offsetY: 0,
      shakeX: 3,
      shakeY: 0,
      sprite: (id: string) => void sprites.push(id),
      rect: () => {},
      text: (s: string) => void texts.push(s),
      circle: () => {},
    } as unknown as Renderer;
    playuiModule.layers?.[0]?.draw(w, r, 1);
    const t = w.town;
    expect(texts).toEqual([`Y1 spring  F12 W${t.wood} S${t.silver} P${t.folk} M${t.mood}`]);
    expect(sprites).toEqual(['icon_pause']);
    expect(r.shakeX).toBe(3);
  });
});
