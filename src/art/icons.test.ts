import { describe, expect, it } from 'vitest';
import { BUILDABLE } from '../content/buildings';
import { isSnesColor } from '../gfx/palette';
import { getSpriteEntry } from '../gfx/sprite';
import { HEIRLOOM_IDS } from '../sim/types';
import './index';
import { ICON_PAL } from './icons.sprites';

/** Every id in docs/art-direction.md → "Icons and UI (T04)", with its size. */
/** Heirlooms whose icons have not landed yet (the meta ticket, T28, draws them and empties this). */
const UNDRAWN_HEIRLOOMS: readonly string[] = ['ledger', 'moothorn', 'linden', 'harp', 'crown'];

const WANT: [string, number, number][] = [
  ...['food', 'wood', 'silver', 'folk'].map((n): [string, number, number] => [`icon_${n}`, 9, 9]),
  ...['good', 'ok', 'bad'].map((n): [string, number, number] => [`icon_mood_${n}`, 9, 9]),
  ...['spring', 'summer', 'autumn', 'winter'].map((n): [string, number, number] => [
    `icon_season_${n}`,
    9,
    9,
  ]),
  ...['ceorls', 'thegns', 'monks'].map((n): [string, number, number] => [`icon_${n}`, 11, 11]),
  ...[0, 1, 2, 3].map((n): [string, number, number] => [`icon_torc_${n}`, 15, 11]),
  ...['feast', 'fyrd', 'geld', 'tithe'].map((n): [string, number, number] => [
    `icon_doom_${n}`,
    13,
    13,
  ]),
  ...HEIRLOOM_IDS.filter((n) => !UNDRAWN_HEIRLOOMS.includes(n)).map(
    (n): [string, number, number] => [`icon_heirloom_${n}`, 15, 15],
  ),
  ...BUILDABLE.map((n): [string, number, number] => [`icon_bld_${n}`, 13, 13]),
  ...['pause', 'speed_1', 'speed_2', 'close', 'lock', 'tick', 'cross'].map(
    (n): [string, number, number] => [`icon_${n}`, 9, 9],
  ),
  ['ui_knot', 9, 9],
  ['ui_shield', 52, 52],
  ['ui_cursor', 7, 7],
  ['ui_logo_helm', 48, 44],
];

describe('icons and UI sprites', () => {
  it('there are 13 buildable kinds and 10 heirlooms to draw', () => {
    expect(BUILDABLE.length).toBe(13);
    expect(HEIRLOOM_IDS.length).toBe(10);
  });

  it.each(WANT)('%s is defined at %i×%i', (id, w, h) => {
    const e = getSpriteEntry(id);
    expect(e, id).toBeDefined();
    expect([e?.w, e?.h]).toEqual([w, h]);
  });

  it('the knot has a frame for the bottom corners, the shield three colours', () => {
    expect(getSpriteEntry('ui_knot')?.frameCount).toBe(2);
    expect(getSpriteEntry('ui_shield')?.frameCount).toBe(3);
  });

  it('icons are centre-anchored, the knot by its corner', () => {
    expect(getSpriteEntry('icon_food')?.anchor).toBe('center');
    expect(getSpriteEntry('ui_knot')?.anchor).toEqual({ x: 0, y: 0 });
  });

  it('the icon palette is 15-bit', () => {
    for (const [ch, color] of Object.entries(ICON_PAL)) expect(isSnesColor(color), ch).toBe(true);
  });

  it('the shield and the helmet are symmetrical in outline', () => {
    for (const id of ['ui_shield', 'ui_logo_helm']) {
      const e = getSpriteEntry(id);
      if (!e || e.kind !== 'grid') throw new Error(id);
      const p = e.pixels[0]!;
      for (let y = 0; y < p.h; y++) {
        for (let x = 0; x < p.w / 2; x++) {
          const a = p.data[(y * p.w + x) * 4 + 3];
          const b = p.data[(y * p.w + (p.w - 1 - x)) * 4 + 3];
          expect(a, `${id} ${x},${y}`).toBe(b);
        }
      }
    }
  });
});
