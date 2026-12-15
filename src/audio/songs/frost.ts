import { rep } from '../notes';
import type { SongDef } from '../song';
import { TUNE_PLAIN, TUNE_ROOTS, tuneBar, type Root } from './tune';

// Winter: the tune moves to the triangle, one bar at a time with a bar of near
// silence after each, where two high lyre notes and their echo hang in the cold.

const ROOT: Record<Root, string> = { D: 'D3', G: 'G3', F: 'F3', C: 'C3', A: 'A3' };
const HIGH: Record<Root, readonly [string, string]> = {
  D: ['D5', 'A5'],
  G: ['D5', 'B5'],
  F: ['C5', 'A5'],
  C: ['E5', 'G5'],
  A: ['E5', 'A5'],
};

const SILENT = rep('.', 16);
const FAR_DRUM = '. . . . . . . . . . . . . . t .';

const tri: string[] = [];
const p1: string[] = [];
const p2: string[] = [];
const noise: string[] = [];
TUNE_ROOTS.forEach((r, bar) => {
  const [a, b] = HIGH[r];
  tri.push(tuneBar(bar, TUNE_PLAIN, 2), SILENT);
  p1.push(SILENT, `. . . . ${a} . . . . . ${b} . . . . .`);
  // One low pluck under the tune, then the echo three steps behind the first lyre.
  p2.push(`${ROOT[r]} . . . . . . . . . . . . . . .`, `. . . . . . . ${a} . . . . . ${b} . .`);
  noise.push(SILENT, bar % 2 === 1 ? FAR_DRUM : SILENT);
});

export const frost: SongDef = {
  id: 'frost',
  bpm: 72,
  stepsPerBeat: 4,
  p1: { vol: 0.09, duty: 0.125, attack: 0.002, decay: 0.3, sustain: 0.05, release: 0.03 },
  p2: { vol: 0.05, duty: 0.125, attack: 0.002, decay: 0.3, sustain: 0.05, release: 0.03 },
  tri: { vol: 0.32, attack: 0.03, decay: 0.4, sustain: 0.75, release: 0.12 },
  drums: 0.15,
  patterns: {
    S: { p1: p1.join(' | '), p2: p2.join(' | '), tri: tri.join(' | '), noise: noise.join(' | ') },
  },
  order: ['S'],
  loop: 0,
};
