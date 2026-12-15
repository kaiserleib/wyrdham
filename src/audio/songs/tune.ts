// The one tune every Wyrdham song is built on, so the four songs sound like one
// world. Eight bars in D Dorian (the B natural in bars 2, 3 and 7 is the mode's
// colour). Songs take the pitches from here and bring their own metre.

/** Pitches of each bar, written in the octave the lyre plays them. */
export const TUNE: readonly (readonly string[])[] = [
  ['D4', 'F4', 'A4', 'G4'],
  ['A4', 'B4', 'A4'],
  ['C5', 'B4', 'A4', 'F4'],
  ['G4', 'E4'],
  ['D4', 'F4', 'A4', 'G4'],
  ['A4', 'C5', 'D5'],
  ['B4', 'A4', 'G4', 'E4'],
  ['D4'],
];

/** Note lengths in eighths for a 6/8 bar: the long-short lilt. */
export const TUNE_LILT: readonly (readonly number[])[] = [
  [2, 1, 2, 1],
  [3, 2, 1],
  [2, 1, 2, 1],
  [3, 3],
  [2, 1, 2, 1],
  [3, 2, 1],
  [2, 1, 2, 1],
  [6],
];

/** Note lengths in eighths for a 4/4 bar: the same lilt squared off into dotted pairs. */
export const TUNE_PLAIN: readonly (readonly number[])[] = [
  [3, 1, 3, 1],
  [4, 3, 1],
  [3, 1, 3, 1],
  [4, 4],
  [3, 1, 3, 1],
  [4, 3, 1],
  [3, 1, 3, 1],
  [8],
];

/** Root of the harmony under each bar of the tune. */
export const TUNE_ROOTS = ['D', 'G', 'F', 'C', 'D', 'A', 'G', 'D'] as const;
export type Root = 'D' | 'G' | 'F' | 'C' | 'A';

/** `'A4'` shifted by whole octaves; rests pass through. */
export function shift(note: string, octaves: number): string {
  if (note === '.' || octaves === 0) return note;
  return note.slice(0, -1) + String(Number(note.slice(-1)) + octaves);
}

/** One note held for `steps` steps, as a step string. */
export function hold(note: string, steps: number): string {
  return steps <= 1 ? note : `${note}${(note === '.' ? ' .' : ' -').repeat(steps - 1)}`;
}

/**
 * Compact melody notation: `'D4:2 F4 .:3'` is D4 for two units, F4 for one, three
 * units of rest. `unit` is steps per unit. Bar lines pass through.
 */
export function line(src: string, unit = 1): string {
  return src
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .map((t) => {
      if (t === '|') return t;
      const [note, len] = t.split(':');
      return hold(note!, (len ? Number(len) : 1) * unit);
    })
    .join(' ');
}

/** One bar of the tune as a step string: `unit` steps per eighth, moved by `octaves`. */
export function tuneBar(
  bar: number,
  rhythm: readonly (readonly number[])[],
  unit: number,
  octaves = 0,
): string {
  const lens = rhythm[bar]!;
  return TUNE[bar]!.map((n, i) => hold(shift(n, octaves), lens[i]! * unit)).join(' ');
}

/** The whole tune as a step string. */
export function tune(rhythm: readonly (readonly number[])[], unit: number, octaves = 0): string {
  return TUNE.map((_, bar) => tuneBar(bar, rhythm, unit, octaves)).join(' | ');
}

/** Builds eight bars from a per-bar generator and joins them. */
export function bars(roots: readonly Root[], make: (root: Root, bar: number) => string): string {
  return roots.map(make).join(' | ');
}
