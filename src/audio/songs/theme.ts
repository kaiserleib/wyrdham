import type { SongDef } from '../song';
import { bars, tune, TUNE_PLAIN, TUNE_ROOTS, type Root } from './tune';

// Title, shire map, judgement: the tune stated slowly on the lyre over a drone,
// then again an octave up with the second lyre running and the frame drum in.

// Lyre chord shapes under the tune, and the drone's root and fifth.
const CHORD: Record<Root, readonly [string, string, string]> = {
  D: ['A3', 'D4', 'F4'],
  G: ['B3', 'D4', 'G4'],
  F: ['A3', 'C4', 'F4'],
  C: ['G3', 'C4', 'E4'],
  A: ['A3', 'C4', 'E4'],
};
const BASS: Record<Root, readonly [string, string]> = {
  D: ['D3', 'A2'],
  G: ['G2', 'D3'],
  F: ['F2', 'C3'],
  C: ['C3', 'G2'],
  A: ['A2', 'E3'],
};

const answer = (r: Root): string => {
  const [lo, mid, hi] = CHORD[r];
  return `. . . . ${lo} . ${mid} . ${hi} . . . . . . .`;
};
const running = (r: Root): string => {
  const [lo, mid, hi] = CHORD[r];
  return `${lo} . ${mid} . ${hi} . ${mid} . ${lo} . ${mid} . ${hi} . ${mid} .`;
};
const drone = (r: Root): string => `${BASS[r][0]} - - - - - - - - - - - - - . .`;
const walk = (r: Root): string => `${BASS[r][0]} - - - - - - . ${BASS[r][1]} - - - - - - .`;
const DRUM = 't . . . . . . . h . . . t . . .';
const DRUM_END = 't . . . . . . . h . . . t . t .';

export const theme: SongDef = {
  id: 'theme',
  bpm: 80,
  stepsPerBeat: 4,
  p1: { vol: 0.15, duty: 0.25, attack: 0.003, decay: 0.5, sustain: 0.15, release: 0.06 },
  p2: { vol: 0.08, duty: 0.5, attack: 0.003, decay: 0.3, sustain: 0.1, release: 0.04 },
  tri: { vol: 0.3, attack: 0.02, decay: 0.4, sustain: 0.7, release: 0.1 },
  drums: 0.22,
  patterns: {
    A: {
      p1: tune(TUNE_PLAIN, 2),
      p2: bars(TUNE_ROOTS, answer),
      tri: bars(TUNE_ROOTS, drone),
    },
    B: {
      p1: tune(TUNE_PLAIN, 2, 1),
      p2: bars(TUNE_ROOTS, running),
      tri: bars(TUNE_ROOTS, walk),
      noise: bars(TUNE_ROOTS, (_, i) => (i % 4 === 3 ? DRUM_END : DRUM)),
    },
  },
  order: ['A', 'B'],
  loop: 0,
};
