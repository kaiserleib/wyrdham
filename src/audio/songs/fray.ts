import type { SongDef } from '../song';
import { tune, TUNE_PLAIN, TUNE_ROOTS, type Root } from './tune';

// Raiders, ettins, terrors: the tune at double speed and an octave down becomes a
// four-bar ostinato on the second lyre that never stops, under a driving drum.
// The first lyre calls over it.

const OSTINATO = tune(TUNE_PLAIN, 1, -1);

const BASS: Record<Root, string> = { D: 'D3', G: 'G2', F: 'F2', C: 'C3', A: 'A2' };
// Each bar of the tune is now half a bar, so the bass changes twice a bar.
const PULSE = TUNE_ROOTS.map((r) => {
  const n = BASS[r];
  return `${n} . ${n} . ${n} . ${n} ${n}`;
}).join(' ');

const SPARSE = 'k . . . t . . . k . . . t . . .';
const DRIVE = 'k . h . t . h . k . k . t . h .';
const FILL = 'k . h . t . h . k . t . t t t .';
const DRIVING = `${DRIVE} ${DRIVE} ${DRIVE} ${FILL}`;

const CALL =
  'D5 - - - - - - - B4 - - - - - D5 - | C5 - - - - - A4 - G4 - - - - - - - | ' +
  'A4 - - - - - - - C5 - - - E5 - - - | D5 - - - B4 - - - A4 - - - - - - .';
const RISE =
  'F5 - - - E5 - D5 - D5 - - - B4 - D5 - | C5 - - - A4 - C5 - E5 - - - - - G5 - | ' +
  'F5 - - - - - D5 - E5 - - - C5 - A4 - | B4 - - - D5 - G5 - A5 - - - - - . .';
const STABS =
  'D5 . D5 . . . A4 . G4 . G4 . . . B4 . | A4 . A4 . . . C5 . C5 . C5 . . . E5 . | ' +
  'D5 . D5 . . . F5 . E5 . E5 . . . C5 . | D5 . B4 . G4 . B4 . D5 - - - - - . .';

export const fray: SongDef = {
  id: 'fray',
  bpm: 132,
  stepsPerBeat: 4,
  p1: { vol: 0.14, duty: 0.25, attack: 0.003, decay: 0.14, sustain: 0.3, release: 0.04 },
  p2: { vol: 0.1, duty: 0.125, attack: 0.002, decay: 0.08, sustain: 0.2, release: 0.02 },
  tri: { vol: 0.36, attack: 0.002, decay: 0.08, sustain: 0.6, release: 0.02 },
  drums: 0.45,
  patterns: {
    I: { p2: OSTINATO, tri: PULSE, noise: `${SPARSE} ${SPARSE} ${DRIVE} ${FILL}` },
    A: { p1: CALL, p2: OSTINATO, tri: PULSE, noise: DRIVING },
    B: { p1: RISE, p2: OSTINATO, tri: PULSE, noise: DRIVING },
    C: { p1: STABS, p2: OSTINATO, tri: PULSE, noise: DRIVING },
  },
  order: ['I', 'A', 'B', 'A', 'C', 'B'],
  loop: 0,
};
