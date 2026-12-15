import type { SongDef } from '../song';
import { bars, line, tune, TUNE_LILT, TUNE_ROOTS, type Root } from './tune';

// Spring to autumn: the tune in a lilting 6/8 (two dotted-quarter beats a bar, six
// steps a beat), answered by a second strain that starts high and comes home.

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

const lilt = (r: Root): string => {
  const [lo, mid, hi] = CHORD[r];
  return `${lo} . . . ${hi} . ${mid} . . . ${hi} .`;
};
const running = (r: Root): string => {
  const [lo, mid, hi] = CHORD[r];
  return `${lo} . ${mid} . ${hi} . ${mid} . ${hi} . ${mid} .`;
};
const bass = (r: Root): string => `${BASS[r][0]} - - - - . ${BASS[r][1]} - - - - .`;

// Frame drum: `t` is the open stroke, `h` the finger tap.
const SOFT = 't . . . . . h . . . . .';
const FULL = 't . . . h . t . . . h h';
const TURN = 't . h . h . t . t . t .';
const drum = (plain: string) =>
  bars(TUNE_ROOTS, (_, i) => (i === 7 ? TURN : i === 3 ? FULL : plain));

// The answering strain, over its own harmony.
const STRAIN_ROOTS: readonly Root[] = ['D', 'G', 'F', 'C', 'D', 'G', 'A', 'D'];
const STRAIN = line(
  `A4:2 D5 D5:2 C5 | B4:2 G4 B4:3 | C5:2 A4 F4:2 A4 | G4:3 E4:2 G4 |
   A4:2 D5 D5:2 E5 | F5:2 E5 D5:2 B4 | C5:2 A4 G4:2 E4 | D4:6`,
  2,
);

export const hearth: SongDef = {
  id: 'hearth',
  bpm: 96,
  stepsPerBeat: 6,
  p1: { vol: 0.15, duty: 0.25, attack: 0.002, decay: 0.24, sustain: 0.12, release: 0.05 },
  p2: { vol: 0.08, duty: 0.5, attack: 0.002, decay: 0.16, sustain: 0.1, release: 0.03 },
  tri: { vol: 0.32, attack: 0.004, decay: 0.3, sustain: 0.6, release: 0.05 },
  drums: 0.28,
  patterns: {
    A: {
      p1: tune(TUNE_LILT, 2),
      p2: bars(TUNE_ROOTS, lilt),
      tri: bars(TUNE_ROOTS, bass),
      noise: drum(SOFT),
    },
    B: {
      p1: STRAIN,
      p2: bars(STRAIN_ROOTS, lilt),
      tri: bars(STRAIN_ROOTS, bass),
      noise: drum(SOFT),
    },
    A2: {
      p1: tune(TUNE_LILT, 2),
      p2: bars(TUNE_ROOTS, running),
      tri: bars(TUNE_ROOTS, bass),
      noise: drum(FULL),
    },
    B2: {
      p1: STRAIN,
      p2: bars(STRAIN_ROOTS, running),
      tri: bars(STRAIN_ROOTS, bass),
      noise: drum(FULL),
    },
  },
  order: ['A', 'B', 'A2', 'B2'],
  loop: 0,
};
