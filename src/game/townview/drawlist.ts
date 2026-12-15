// The depth-sorted draw list: everything standing or walking on the map, back to front by
// the y of its feet. Fixed arrays, filled and sorted once a frame, never grown.

export const D_RUBBLE = 0;
export const D_BUILDING = 1;
export const D_LAIR = 2;
export const D_BOAT = 3;
export const D_FOLK = 4;
export const D_HERO = 5;
export const D_FOE = 6;

export const DRAW_CAP = 256;

export interface DrawList {
  n: number;
  /** What each entry is (`D_*`), and its index in whatever holds that kind of thing. */
  readonly type: Uint8Array;
  readonly ref: Int16Array;
  /** Feet y, playfield px. */
  readonly key: Float32Array;
  /** Entry indices, back to front. */
  readonly order: Int16Array;
}

export function createDrawList(cap = DRAW_CAP): DrawList {
  return {
    n: 0,
    type: new Uint8Array(cap),
    ref: new Int16Array(cap),
    key: new Float32Array(cap),
    order: new Int16Array(cap),
  };
}

export function clearList(l: DrawList): void {
  l.n = 0;
}

/**
 * Adds an entry in its sorted place (an insertion sort, one entry at a time). Equal feet
 * keep the order they were pushed in, so push what stands behind first: buildings, then
 * walkers. A full list drops the entry rather than grow.
 */
export function pushSorted(l: DrawList, type: number, ref: number, key: number): void {
  const i = l.n;
  if (i >= l.type.length) return;
  l.type[i] = type;
  l.ref[i] = ref;
  l.key[i] = key;
  const order = l.order;
  const keys = l.key;
  // Compare what the array holds: a float32 key against a float64 one would misorder ties.
  const k = keys[i] as number;
  let j = i;
  while (j > 0 && (keys[order[j - 1] as number] as number) > k) {
    order[j] = order[j - 1] as number;
    j--;
  }
  order[j] = i;
  l.n = i + 1;
}
