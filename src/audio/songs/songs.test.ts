import { describe, expect, it } from 'vitest';
import { DRUMS, noteToMidi } from '../notes';
import { CHANNELS, compileSong, type CompiledTrack } from '../song';
import { SONG_IDS, SONGS } from './index';
import { hold, line, shift, TUNE, TUNE_LILT, TUNE_PLAIN, TUNE_ROOTS } from './tune';

// Design → Audio: id, tempo, and steps in one bar of the song's metre.
const DESIGN: Record<string, { bpm: number; bar: number }> = {
  theme: { bpm: 80, bar: 16 },
  hearth: { bpm: 96, bar: 12 },
  frost: { bpm: 72, bar: 16 },
  fray: { bpm: 132, bar: 16 },
};

const TUNE_MIDI = TUNE.flat().map(noteToMidi);
/** Pitches of the notes a track starts, in order. */
function onsets(track: CompiledTrack | null): number[] {
  if (!track) return [];
  return Array.from(track.notes).filter((_, i) => track.lengths[i]! > 0);
}
const moved = (by: number): number[] => TUNE_MIDI.map((n) => n + by);
const pattern = (id: string, name: string) => {
  const s = compileSong(SONGS[id]!);
  const i = s.def.order.indexOf(name);
  return s.entries[i]!.pattern;
};

describe('tune helpers', () => {
  it('shift, hold and line write step strings', () => {
    expect(shift('A4', -1)).toBe('A3');
    expect(shift('.', 2)).toBe('.');
    expect(hold('D4', 3)).toBe('D4 - -');
    expect(hold('.', 2)).toBe('. .');
    expect(line('D4:2 F4 .:2 | G4', 2)).toBe('D4 - - - F4 - . . . . | G4 -');
  });

  it('both rhythms fill every bar and fit the pitches', () => {
    expect(TUNE.length).toBe(8);
    expect(TUNE_ROOTS.length).toBe(8);
    TUNE.forEach((bar, i) => {
      expect(TUNE_LILT[i]!.length).toBe(bar.length);
      expect(TUNE_PLAIN[i]!.length).toBe(bar.length);
      expect(TUNE_LILT[i]!.reduce((a, b) => a + b, 0)).toBe(6);
      expect(TUNE_PLAIN[i]!.reduce((a, b) => a + b, 0)).toBe(8);
    });
  });

  it('stays in D Dorian (white notes), starting and ending on D', () => {
    for (const n of TUNE.flat()) expect(n).toMatch(/^[A-G]\d$/);
    expect(TUNE[0]![0]).toBe('D4');
    expect(TUNE[7]![0]).toBe('D4');
  });
});

describe('the four songs', () => {
  it('are exactly the design ids, at the design tempos', () => {
    expect([...SONG_IDS].sort()).toEqual(Object.keys(DESIGN).sort());
    for (const id of SONG_IDS) {
      expect(SONGS[id]!.id).toBe(id);
      expect(SONGS[id]!.bpm).toBe(DESIGN[id]!.bpm);
    }
  });

  it.each(SONG_IDS)('%s loops from the top on a bar line, at least 16 bars long', (id) => {
    const s = compileSong(SONGS[id]!);
    const bar = DESIGN[id]!.bar;
    expect(s.loop).toBe(0);
    expect(s.loopSeconds).toBeGreaterThan(0);
    expect(s.totalSteps % bar).toBe(0);
    expect(s.totalSteps / bar).toBeGreaterThanOrEqual(16);
    for (const e of s.entries) expect(e.pattern.steps % bar).toBe(0);
  });

  it.each(SONG_IDS)('%s uses only the four channels and known drums', (id) => {
    const def = SONGS[id]!;
    for (const p of Object.values(def.patterns)) {
      for (const key of Object.keys(p)) expect(['p1', 'p2', 'tri', 'noise']).toContain(key);
    }
    // Every pattern is in the order, so nothing written goes unheard.
    expect(new Set(def.order.map((e) => e.replace(/[+-]\d+$/, '')))).toEqual(
      new Set(Object.keys(def.patterns)),
    );
    const s = compileSong(def);
    const drums = new Set<number>(Object.values(DRUMS));
    for (const e of s.entries) {
      for (const hit of e.pattern.noise ?? []) if (hit >= 0) expect(drums.has(hit)).toBe(true);
    }
  });

  it.each(SONG_IDS)('%s has plucked pulses and peaks no hotter than the scaffold song', (id) => {
    const def = SONGS[id]!;
    // Lyre: the pulses fall away after the pluck instead of sustaining.
    expect(def.p1.sustain).toBeLessThanOrEqual(0.3);
    expect(def.p2.sustain).toBeLessThanOrEqual(0.3);
    for (const ch of CHANNELS) {
      expect(def[ch].vol).toBeGreaterThan(0);
      expect(def[ch].sustain).toBeLessThanOrEqual(1);
    }
    // Worst case: all three channels at full level on a kick (music.ts: 1 + 0.25).
    // The scaffold's placeholder song came to 1.325 before the music bus's gain.
    const peak = def.p1.vol + def.p2.vol + def.tri.vol + 1.25 * def.drums;
    expect(peak).toBeLessThanOrEqual(1.3);
  });

  it.each(SONG_IDS)('%s sounds on every channel', (id) => {
    const s = compileSong(SONGS[id]!);
    for (const ch of CHANNELS) {
      expect(s.entries.some((e) => onsets(e.pattern[ch]).length > 0)).toBe(true);
    }
    expect(s.entries.some((e) => e.pattern.noise?.some((h) => h >= 0))).toBe(true);
  });
});

describe('the shared tune', () => {
  it('theme states it on the first lyre, then an octave up', () => {
    expect(onsets(pattern('theme', 'A').p1)).toEqual(TUNE_MIDI);
    expect(onsets(pattern('theme', 'B').p1)).toEqual(moved(12));
  });

  it('hearth plays it in 6/8', () => {
    const a = pattern('hearth', 'A');
    expect(a.steps).toBe(8 * 12);
    expect(onsets(a.p1)).toEqual(TUNE_MIDI);
    expect(onsets(pattern('hearth', 'A2').p1)).toEqual(TUNE_MIDI);
    // Long-short: the first note of the tune lasts twice the second.
    expect(a.p1!.lengths[0]).toBe(4);
    expect(a.p1!.lengths[4]).toBe(2);
  });

  it('frost gives it to the triangle with a bar of rest after every bar', () => {
    const s = pattern('frost', 'S');
    expect(onsets(s.tri)).toEqual(TUNE_MIDI);
    for (let bar = 1; bar < 16; bar += 2) {
      for (let i = 0; i < 16; i++) expect(s.tri!.lengths[bar * 16 + i]).toBe(0);
    }
    // The last note has ended before the rest bar starts.
    expect(s.tri!.lengths[14 * 16]).toBe(16);
  });

  it('fray runs it at double speed under every pattern as an ostinato', () => {
    const s = compileSong(SONGS.fray!);
    for (const e of s.entries) {
      expect(e.pattern.steps).toBe(4 * 16);
      expect(onsets(e.pattern.p2)).toEqual(moved(-12));
      // Driving drum: a kick on every bar's downbeat.
      for (let bar = 0; bar < 4; bar++) expect(e.pattern.noise![bar * 16]).toBe(DRUMS.k);
    }
  });
});
