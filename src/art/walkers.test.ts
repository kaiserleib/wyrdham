import { describe, expect, it } from 'vitest';
import './index';
import { getSpriteEntry } from '../gfx/sprite';
import { inked } from './walkers.sprites';

// [id, width, height, frames]: docs/art-direction.md → "Lairs" and "Folk, heroes, foes".
const SPEC: [string, number, number, number][] = [
  ...['man_a', 'man_b', 'man_c', 'woman_a', 'woman_b', 'woman_c', 'monk'].map(
    (k): [string, number, number, number] => [`folk_${k}`, 6, 8, 2],
  ),
  ...['hero_huscarl', 'hero_hunter'].flatMap((k) =>
    ['', '_2', '_3'].flatMap((lv): [string, number, number, number][] => [
      [`${k}${lv}`, 10, 12, 2],
      [`${k}${lv}_hit`, 10, 12, 2],
    ]),
  ),
  ['hero_fyrd', 8, 10, 2],
  ['hero_fyrd_hit', 8, 10, 2],
  ['foe_wolf', 12, 8, 2],
  ['foe_wight', 10, 12, 2],
  ['foe_raider', 10, 12, 2],
  ['foe_raider_hit', 10, 12, 2],
  ['foe_ettin', 16, 20, 2],
  ['foe_ettin_hit', 16, 20, 2],
  ['foe_boat', 24, 16, 2],
  ['foe_greyback', 20, 14, 2],
  ['foe_barrowking', 14, 18, 2],
  ['foe_skarde', 14, 16, 2],
  ['foe_skarde_hit', 14, 16, 2],
  ['foe_grumgrim', 22, 26, 2],
  ['foe_grumgrim_hit', 22, 26, 2],
  ['foe_hrimfang', 40, 24, 2],
  ['foe_hrimfang_perch', 32, 24, 2],
  ['fx_shadow', 28, 8, 1],
  ['fx_arrow', 6, 2, 1],
  ['fx_frost', 8, 8, 3],
  ['fx_eyes', 5, 2, 2],
  ['lair_den', 24, 24, 1],
  ['lair_den_cleared', 24, 24, 1],
  ['lair_barrow', 24, 24, 1],
  ['lair_barrow_cleared', 24, 24, 1],
  ['lair_cave', 24, 26, 1],
  ['lair_cave_cleared', 24, 26, 1],
];

describe('walker and lair sprites', () => {
  it.each(SPEC)('%s is %i×%i with %i frame(s)', (id, w, h, frames) => {
    const e = getSpriteEntry(id);
    expect(e, id).toBeDefined();
    expect([e!.w, e!.h, e!.frameCount]).toEqual([w, h, frames]);
  });

  it('walkers and lairs stand on their feet', () => {
    for (const [id] of SPEC) {
      if (id.startsWith('fx_')) continue;
      expect(getSpriteEntry(id)!.anchor, id).toBe('bottom');
    }
  });

  it('every frame of an animation differs from the one before', () => {
    for (const [id, , , frames] of SPEC) {
      const e = getSpriteEntry(id)!;
      if (e.kind !== 'grid') continue;
      for (let f = 1; f < frames; f++) {
        expect(e.pixels[f]!.data, `${id} frame ${f}`).not.toEqual(e.pixels[f - 1]!.data);
      }
    }
  });

  it('a lair is not its cleared form', () => {
    for (const k of ['den', 'barrow', 'cave']) {
      const a = getSpriteEntry(`lair_${k}`)!;
      const b = getSpriteEntry(`lair_${k}_cleared`)!;
      if (a.kind !== 'grid' || b.kind !== 'grid') throw new Error('grid sprites expected');
      let diff = 0;
      for (let i = 0; i < a.pixels[0]!.data.length; i += 4) {
        if (a.pixels[0]!.data[i] !== b.pixels[0]!.data[i]) diff++;
      }
      expect(diff, k).toBeGreaterThan(30);
    }
  });

  it('inked outlines coloured pixels and leaves existing ink alone', () => {
    expect(inked('...\n.a.\n...')).toBe('.o.\noao\n.o.');
    expect(inked('o..\n...')).toBe('o..\n...');
  });
});
