import { describe, expect, it } from 'vitest';
import { PLAYFIELD_H } from '../../engine/display';
import { BAND_MIN, computeHudLayout, defaultViewport, inRect, PAUSE_HIT_CSS } from './layout';

describe('HUD layout', () => {
  it('overlays the playfield when there is no room for bands', () => {
    const l = computeHudLayout(defaultViewport(240, PLAYFIELD_H, 0));
    expect(l.topBand).toBe(false);
    expect(l.bottomBand).toBe(false);
    expect(l.topRowY).toBeGreaterThanOrEqual(0);
    expect(l.bottomRowY).toBeLessThan(PLAYFIELD_H);
  });

  it('uses bands once they are tall enough', () => {
    const l = computeHudLayout(defaultViewport(240, PLAYFIELD_H + BAND_MIN * 2, BAND_MIN));
    expect(l.topBand).toBe(true);
    expect(l.bottomBand).toBe(true);
    expect(l.topRowY).toBeLessThan(l.pfTop);
    expect(l.bottomRowY).toBeGreaterThanOrEqual(l.pfBottom);
  });

  it('keeps the pause target at 44 CSS px and inside the buffer', () => {
    const v = defaultViewport(240, 480, 40);
    const l = computeHudLayout(v);
    expect(l.pauseHit.w).toBeGreaterThanOrEqual(Math.floor(PAUSE_HIT_CSS * v.logicalPerCss));
    expect(l.pauseHit.x + l.pauseHit.w).toBeLessThanOrEqual(240);
    expect(l.pauseHit.y).toBeGreaterThanOrEqual(0);
    expect(inRect(l.pauseHit, l.pauseIcon.x + 2, l.pauseIcon.y + 2)).toBe(true);
  });

  it('moves the rows inside the safe area', () => {
    const v = defaultViewport(240, 400, 0);
    v.safe.top = 12;
    v.safe.right = 10;
    const l = computeHudLayout(v);
    expect(l.topRowY).toBeGreaterThanOrEqual(12);
    expect(l.right).toBeLessThanOrEqual(230);
  });
});
