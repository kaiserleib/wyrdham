import { describe, expect, it } from 'vitest';
import '../src/art';
import { isSnesColor, SNOW } from '../src/gfx/palette';
import { getSpriteEntry, type GridSpriteEntry } from '../src/gfx/sprite';

// [id, width, height, frames, has a snow twin]
const BUILDINGS: readonly (readonly [string, number, number, number, boolean])[] = [
  ['bld_hall', 48, 54, 2, true],
  ['bld_cot', 24, 24, 1, true],
  ['bld_cot_2', 24, 28, 1, true],
  ['bld_cot_3', 24, 32, 1, true],
  ['bld_farm', 24, 24, 4, false],
  ['bld_fisher', 24, 26, 1, true],
  ['bld_woodcutter', 24, 26, 1, true],
  ['bld_well', 24, 24, 1, true],
  ['bld_alehouse', 24, 30, 1, true],
  ['bld_market', 24, 26, 1, true],
  ['bld_minster', 24, 34, 1, true],
  ['bld_smithy', 24, 28, 2, true],
  ['bld_tower', 24, 40, 1, true],
  ['bld_lodge', 24, 30, 1, true],
  ['bld_hide', 24, 26, 1, true],
  ['bld_runestone', 24, 30, 1, true],
  ['bld_site', 24, 24, 2, false],
  ['bld_rubble', 24, 24, 1, false],
  ['fx_fire', 12, 14, 3, false],
  ['fx_smoke', 6, 6, 3, false],
  ['fx_haunt', 16, 16, 2, false],
  ['fx_zzz', 9, 7, 2, false],
];

const ALL = BUILDINGS.flatMap(([id, w, h, frames, snow]) =>
  snow
    ? [[id, w, h, frames] as const, [`${id}_snow`, w, h, frames] as const]
    : [[id, w, h, frames] as const],
);

function grid(id: string): GridSpriteEntry {
  const e = getSpriteEntry(id);
  if (!e || e.kind !== 'grid') throw new Error(`${id} is not a grid sprite`);
  return e;
}

function hexAt(data: Uint8ClampedArray, i: number): string {
  const h = (v: number | undefined): string => (v ?? 0).toString(16).padStart(2, '0');
  return `#${h(data[i])}${h(data[i + 1])}${h(data[i + 2])}`;
}

const SNOW_COLORS = new Set<string>(Object.values(SNOW));

describe('building sprites', () => {
  it.each(ALL)('%s is %i×%i with %i frame(s), in quantized colours', (id, w, h, frames) => {
    const e = grid(id);
    expect([e.w, e.h, e.frameCount]).toEqual([w, h, frames]);
    const bad = new Set<string>();
    let opaque = 0;
    for (const f of e.pixels) {
      for (let i = 0; i < f.data.length; i += 4) {
        if (f.data[i + 3] === 0) continue;
        opaque++;
        const c = hexAt(f.data, i);
        if (!isSnesColor(c)) bad.add(c);
      }
    }
    expect([...bad]).toEqual([]);
    expect(opaque).toBeGreaterThan(0);
  });

  it.each(BUILDINGS.filter((b) => b[0].startsWith('bld_')))('%s stands on its feet', (id) => {
    expect(grid(id).anchor).toBe('bottom');
  });

  it('only the three season-less sprites lack a snow twin', () => {
    for (const id of ['bld_farm', 'bld_site', 'bld_rubble']) {
      expect(getSpriteEntry(`${id}_snow`)).toBeUndefined();
    }
  });

  it.each(BUILDINGS.filter((b) => b[4]))('%s_snow differs only by snow on the roof', (id) => {
    const a = grid(id);
    const b = grid(`${id}_snow`);
    let changed = 0;
    a.pixels.forEach((fa, fi) => {
      const fb = b.pixels[fi]!;
      for (let i = 0; i < fa.data.length; i += 4) {
        // Same silhouette.
        expect(fb.data[i + 3]).toBe(fa.data[i + 3]);
        if (fa.data[i + 3] === 0) continue;
        const ca = hexAt(fa.data, i);
        const cb = hexAt(fb.data, i);
        if (ca === cb) continue;
        changed++;
        // Whatever changed turned to snow, and nothing at the building's feet did.
        expect(SNOW_COLORS.has(cb)).toBe(true);
        expect(Math.floor(i / 4 / fa.w)).toBeLessThan(fa.h - 2);
      }
    });
    expect(changed).toBeGreaterThan(8);
  });
});
