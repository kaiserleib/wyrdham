/**
 * sfxr-style voice parameters. A preset layers one or more voices; punchy
 * hits pair a pitched transient with a noise body.
 */
export interface SfxVoice {
  wave: 'square' | 'saw' | 'triangle' | 'sine' | 'noise';
  /** Start pitch in Hz. For noise: playback rate, 1 = full-band white noise. */
  freq: number;
  /** Pitch at the end of `slide` seconds (exponential). */
  freqEnd?: number;
  /** Defaults to the whole envelope. */
  slide?: number;
  /** Square only. */
  duty?: 0.125 | 0.25 | 0.5;
  attack?: number;
  decay: number;
  /** Fraction of `vol` held for `hold` seconds after the decay. */
  sustain?: number;
  hold?: number;
  release?: number;
  vol: number;
  /** Vibrato as a fraction of the pitch, e.g. 0.05. */
  vibrato?: number;
  vibratoRate?: number;
  /** Low-pass cutoff, optionally swept to `lowpassEnd` over the envelope. */
  lowpass?: number;
  lowpassEnd?: number;
  highpass?: number;
  /** Semitone offsets applied every `arpRate` seconds, like sfxr's "change". */
  arp?: number[];
  arpRate?: number;
  /** Re-triggers the whole voice this many times in total. */
  repeat?: number;
  repeatRate?: number;
  /** Per-repeat pitch multiplier, for rising or falling repeats. */
  repeatPitch?: number;
  /** Seconds after the preset starts. */
  delay?: number;
}

export type SfxPreset = readonly SfxVoice[];

export function voiceLength(v: SfxVoice): number {
  return (v.attack ?? 0) + v.decay + (v.hold ?? 0) + (v.release ?? 0.01);
}

/** Seconds from start until the last layer and repeat has finished. */
export function presetDuration(p: SfxPreset): number {
  let end = 0;
  for (const v of p) {
    const reps = v.repeat ?? 1;
    const t = (v.delay ?? 0) + (reps - 1) * (v.repeatRate ?? 0) + voiceLength(v);
    if (t > end) end = t;
  }
  return end;
}

export const PITCH_MIN = 0.25;
export const PITCH_MAX = 8;

/** Sanitises an `sfx` event's pitch: missing or nonsense plays as written. */
export function clampPitch(pitch: number | undefined): number {
  if (pitch === undefined || !(pitch > 0) || !Number.isFinite(pitch)) return 1;
  return pitch < PITCH_MIN ? PITCH_MIN : pitch > PITCH_MAX ? PITCH_MAX : pitch;
}

/**
 * Frequency multiplier for one voice on its `rep`-th repeat. Noise layers
 * ignore the event pitch so a pitched-up pluck keeps the same click.
 */
export function voicePitch(v: SfxVoice, pitch: number, rep = 0): number {
  const base = v.repeatPitch === undefined || rep === 0 ? 1 : Math.pow(v.repeatPitch, rep);
  return v.wave === 'noise' ? base : base * pitch;
}

// Wooden and warm, not arcade: triangles and sines, pulses and saws only behind a
// low-pass, a few ms of attack. Chatty sounds (taps, blows, arrows, coins) are short
// and quiet; only rare, important ones get weight or a tail. Pitches sit in D Dorian
// with the songs.
export const SFX = {
  // --- Menus (used by src/ui). ---
  ui_move: [{ wave: 'triangle', freq: 880, attack: 0.002, decay: 0.04, vol: 0.2 }],
  ui_confirm: [
    {
      wave: 'triangle',
      freq: 659,
      attack: 0.002,
      decay: 0.05,
      sustain: 0.6,
      hold: 0.06,
      release: 0.07,
      vol: 0.24,
      arp: [0, 5],
      arpRate: 0.05,
    },
    {
      wave: 'square',
      duty: 0.25,
      freq: 1319,
      decay: 0.09,
      vol: 0.05,
      lowpass: 3000,
      delay: 0.05,
    },
  ],
  ui_back: [
    {
      wave: 'triangle',
      freq: 880,
      attack: 0.002,
      decay: 0.05,
      sustain: 0.5,
      hold: 0.04,
      release: 0.06,
      vol: 0.2,
      arp: [0, -5],
      arpRate: 0.05,
    },
  ],

  // --- Touch. ---
  // A fingertip on a wooden board.
  tap_plot: [
    { wave: 'triangle', freq: 520, freqEnd: 390, attack: 0.002, decay: 0.05, vol: 0.14 },
    { wave: 'noise', freq: 0.7, lowpass: 1800, decay: 0.015, vol: 0.06 },
  ],
  // Vellum sliding: a breath of noise opening up, and closing down again.
  sheet_open: [
    {
      wave: 'noise',
      freq: 0.5,
      lowpass: 600,
      lowpassEnd: 2400,
      attack: 0.03,
      decay: 0.14,
      vol: 0.1,
    },
    { wave: 'triangle', freq: 330, freqEnd: 495, attack: 0.01, decay: 0.12, vol: 0.08 },
  ],
  sheet_close: [
    {
      wave: 'noise',
      freq: 0.5,
      lowpass: 2400,
      lowpassEnd: 600,
      attack: 0.02,
      decay: 0.14,
      vol: 0.1,
    },
    { wave: 'triangle', freq: 495, freqEnd: 330, attack: 0.01, decay: 0.12, vol: 0.08 },
  ],
  // A dull double thud: the mallet on a post that won't go in.
  reject: [
    {
      wave: 'triangle',
      freq: 147,
      freqEnd: 104,
      attack: 0.002,
      decay: 0.09,
      vol: 0.28,
      repeat: 2,
      repeatRate: 0.11,
    },
    {
      wave: 'square',
      duty: 0.5,
      freq: 294,
      lowpass: 700,
      decay: 0.06,
      vol: 0.07,
      repeat: 2,
      repeatRate: 0.11,
    },
  ],

  // --- Building. ---
  // Two wooden knocks, the second lower: a pitched body, a block click, a puff of grain.
  build_place: [
    {
      wave: 'triangle',
      freq: 230,
      freqEnd: 150,
      slide: 0.04,
      attack: 0.001,
      decay: 0.13,
      vol: 0.3,
      repeat: 2,
      repeatRate: 0.14,
      repeatPitch: 0.84,
    },
    {
      wave: 'square',
      duty: 0.25,
      freq: 460,
      freqEnd: 300,
      lowpass: 1000,
      decay: 0.04,
      vol: 0.08,
      repeat: 2,
      repeatRate: 0.14,
      repeatPitch: 0.84,
    },
    {
      wave: 'noise',
      freq: 0.6,
      lowpass: 1400,
      decay: 0.03,
      vol: 0.14,
      repeat: 2,
      repeatRate: 0.14,
    },
  ],
  // Three quick rising knocks, then one lyre note: the last peg, and it stands.
  build_done: [
    {
      wave: 'triangle',
      freq: 200,
      freqEnd: 140,
      slide: 0.03,
      attack: 0.001,
      decay: 0.06,
      vol: 0.26,
      repeat: 3,
      repeatRate: 0.09,
      repeatPitch: 1.12,
    },
    {
      wave: 'noise',
      freq: 0.6,
      lowpass: 1400,
      decay: 0.025,
      vol: 0.1,
      repeat: 3,
      repeatRate: 0.09,
    },
    {
      wave: 'triangle',
      freq: 587,
      attack: 0.003,
      decay: 0.12,
      sustain: 0.4,
      hold: 0.08,
      release: 0.25,
      vol: 0.22,
      arp: [0, 7],
      arpRate: 0.09,
      delay: 0.3,
    },
    { wave: 'square', duty: 0.25, freq: 1174, lowpass: 2600, decay: 0.2, vol: 0.04, delay: 0.39 },
  ],
  // Timber coming down: a sagging thud, a slide of rubble, a few cracks.
  raze: [
    { wave: 'triangle', freq: 160, freqEnd: 60, attack: 0.002, decay: 0.3, vol: 0.28 },
    {
      wave: 'noise',
      freq: 0.5,
      lowpass: 1600,
      lowpassEnd: 300,
      attack: 0.01,
      decay: 0.45,
      vol: 0.24,
    },
    {
      wave: 'noise',
      freq: 1,
      highpass: 1500,
      lowpass: 5000,
      decay: 0.03,
      vol: 0.09,
      repeat: 4,
      repeatRate: 0.07,
    },
  ],
  // A building takes a blow: one heavy crack of wood.
  smash: [
    { wave: 'triangle', freq: 130, freqEnd: 70, attack: 0.001, decay: 0.2, vol: 0.26 },
    { wave: 'square', duty: 0.25, freq: 300, freqEnd: 180, lowpass: 800, decay: 0.04, vol: 0.08 },
    { wave: 'noise', freq: 0.5, lowpass: 1100, decay: 0.18, vol: 0.22 },
  ],
  // A building lost: a low roar of fire with the thatch crackling over it.
  burn: [
    { wave: 'triangle', freq: 110, freqEnd: 45, attack: 0.005, decay: 0.5, vol: 0.24 },
    {
      wave: 'noise',
      freq: 0.4,
      lowpass: 500,
      lowpassEnd: 1800,
      attack: 0.05,
      decay: 0.5,
      sustain: 0.4,
      hold: 0.1,
      release: 0.4,
      vol: 0.24,
    },
    {
      wave: 'noise',
      freq: 1,
      highpass: 3000,
      decay: 0.02,
      vol: 0.08,
      repeat: 8,
      repeatRate: 0.11,
    },
  ],

  // --- Folk and houses. ---
  // A soft major triad, G–B–D–G, climbing like smoke from a better hearth.
  house_up: [
    {
      wave: 'triangle',
      freq: 392,
      attack: 0.005,
      decay: 0.2,
      sustain: 0.5,
      hold: 0.2,
      release: 0.3,
      vol: 0.22,
      arp: [0, 4, 7, 12],
      arpRate: 0.09,
    },
    {
      wave: 'sine',
      freq: 784,
      attack: 0.005,
      decay: 0.2,
      sustain: 0.4,
      hold: 0.2,
      release: 0.3,
      vol: 0.06,
      arp: [0, 4, 7, 12],
      arpRate: 0.09,
    },
  ],
  // A falling third, A down to F.
  house_down: [
    {
      wave: 'triangle',
      freq: 440,
      attack: 0.005,
      decay: 0.15,
      sustain: 0.5,
      hold: 0.15,
      release: 0.2,
      vol: 0.2,
      arp: [0, -4],
      arpRate: 0.16,
    },
  ],
  // Two small bright clinks. Tithe pays out often, so this one stays tiny.
  coins: [
    {
      wave: 'square',
      duty: 0.125,
      freq: 1760,
      lowpass: 5000,
      decay: 0.05,
      vol: 0.05,
      repeat: 2,
      repeatRate: 0.045,
      repeatPitch: 1.26,
    },
    { wave: 'triangle', freq: 2637, decay: 0.07, vol: 0.07, delay: 0.045 },
  ],
  // A up to D: someone at the gate. D down to A: someone gone down the road.
  folk_arrive: [
    {
      wave: 'triangle',
      freq: 440,
      attack: 0.003,
      decay: 0.12,
      sustain: 0.3,
      hold: 0.05,
      release: 0.08,
      vol: 0.18,
      arp: [0, 5],
      arpRate: 0.08,
    },
  ],
  folk_leave: [
    {
      wave: 'triangle',
      freq: 587,
      attack: 0.003,
      decay: 0.16,
      sustain: 0.3,
      hold: 0.08,
      release: 0.12,
      vol: 0.16,
      arp: [0, -5],
      arpRate: 0.12,
    },
  ],

  // --- The year. ---
  // A soft horn, A rising to D: the season turns.
  season: [
    {
      wave: 'saw',
      freq: 220,
      lowpass: 700,
      attack: 0.08,
      decay: 0.2,
      sustain: 0.75,
      hold: 0.45,
      release: 0.3,
      vol: 0.14,
      arp: [0, 5],
      arpRate: 0.38,
    },
    {
      wave: 'triangle',
      freq: 220,
      attack: 0.08,
      decay: 0.2,
      sustain: 0.75,
      hold: 0.45,
      release: 0.3,
      vol: 0.14,
      arp: [0, 5],
      arpRate: 0.38,
    },
  ],
  // Wind: two bands of filtered noise swelling past each other, and a thin whistle.
  winter: [
    {
      wave: 'noise',
      freq: 0.6,
      highpass: 200,
      lowpass: 400,
      lowpassEnd: 1300,
      attack: 0.7,
      decay: 0.5,
      sustain: 0.5,
      hold: 0.3,
      release: 0.9,
      vol: 0.22,
    },
    {
      wave: 'noise',
      freq: 0.35,
      lowpass: 1000,
      lowpassEnd: 300,
      attack: 1,
      decay: 0.4,
      sustain: 0.4,
      release: 0.9,
      vol: 0.14,
      delay: 0.1,
    },
    {
      wave: 'sine',
      freq: 700,
      freqEnd: 520,
      attack: 0.8,
      decay: 0.6,
      release: 0.8,
      vol: 0.03,
      vibrato: 0.03,
      vibratoRate: 3,
    },
  ],

  // --- Omens. ---
  // A struck bell on D: hum, strike note, the minor-third partial that makes it a
  // bell, and higher partials that die sooner. The hum carries the long tail.
  bell: [
    {
      wave: 'sine',
      freq: 293.7,
      attack: 0.004,
      decay: 0.7,
      sustain: 0.45,
      release: 1.6,
      vol: 0.09,
    },
    {
      wave: 'sine',
      freq: 587.3,
      attack: 0.002,
      decay: 0.5,
      sustain: 0.25,
      release: 1.7,
      vol: 0.2,
    },
    {
      wave: 'sine',
      freq: 698.5,
      attack: 0.002,
      decay: 0.5,
      sustain: 0.15,
      release: 0.8,
      vol: 0.09,
    },
    { wave: 'sine', freq: 880, attack: 0.002, decay: 0.9, vol: 0.06 },
    { wave: 'sine', freq: 1174.7, attack: 0.002, decay: 0.6, vol: 0.07 },
    { wave: 'sine', freq: 1608, attack: 0.001, decay: 0.3, vol: 0.03 },
    { wave: 'noise', freq: 1, highpass: 2000, decay: 0.02, vol: 0.05 },
  ],
  // A long, low war horn in two notes, A then the D above. Saw behind a low-pass
  // for the brass, a triangle under it for body.
  horn: [
    {
      wave: 'saw',
      freq: 110,
      lowpass: 500,
      lowpassEnd: 900,
      attack: 0.1,
      decay: 0.2,
      sustain: 0.8,
      hold: 0.5,
      release: 0.15,
      vol: 0.2,
    },
    {
      wave: 'triangle',
      freq: 110,
      attack: 0.1,
      decay: 0.2,
      sustain: 0.8,
      hold: 0.5,
      release: 0.15,
      vol: 0.14,
    },
    {
      wave: 'saw',
      freq: 146.8,
      lowpass: 600,
      lowpassEnd: 1000,
      attack: 0.08,
      decay: 0.3,
      sustain: 0.8,
      hold: 0.7,
      release: 0.45,
      vol: 0.22,
      vibrato: 0.008,
      vibratoRate: 5,
      delay: 0.9,
    },
    {
      wave: 'triangle',
      freq: 146.8,
      attack: 0.08,
      decay: 0.3,
      sustain: 0.8,
      hold: 0.7,
      release: 0.45,
      vol: 0.14,
      delay: 0.9,
    },
  ],
  // A howl: the pitch climbs, holds and trembles.
  wolf: [
    {
      wave: 'triangle',
      freq: 290,
      freqEnd: 560,
      slide: 0.45,
      attack: 0.12,
      decay: 0.3,
      sustain: 0.7,
      hold: 0.3,
      release: 0.4,
      vol: 0.2,
      vibrato: 0.015,
      vibratoRate: 5,
    },
    {
      wave: 'sine',
      freq: 580,
      freqEnd: 1120,
      slide: 0.45,
      attack: 0.12,
      decay: 0.3,
      sustain: 0.7,
      hold: 0.3,
      release: 0.4,
      vol: 0.05,
    },
  ],
  // A sigh that sinks: breath slowed to less than half speed, with a ghost of a voice in it.
  wight: [
    {
      wave: 'noise',
      freq: 0.9,
      freqEnd: 0.35,
      lowpass: 1200,
      lowpassEnd: 400,
      attack: 0.15,
      decay: 0.3,
      sustain: 0.5,
      hold: 0.2,
      release: 0.4,
      vol: 0.2,
    },
    {
      wave: 'sine',
      freq: 330,
      freqEnd: 150,
      slide: 0.9,
      attack: 0.2,
      decay: 0.3,
      sustain: 0.5,
      hold: 0.2,
      release: 0.3,
      vol: 0.1,
      vibrato: 0.02,
      vibratoRate: 4,
    },
  ],

  // --- Fighting. ---
  hit: [
    { wave: 'triangle', freq: 180, freqEnd: 90, attack: 0.001, decay: 0.05, vol: 0.16 },
    { wave: 'noise', freq: 0.7, lowpass: 1500, decay: 0.025, vol: 0.09 },
  ],
  arrow: [
    { wave: 'noise', freq: 1.2, highpass: 2500, attack: 0.005, decay: 0.06, vol: 0.07 },
    { wave: 'sine', freq: 1400, freqEnd: 700, attack: 0.003, decay: 0.06, vol: 0.04 },
  ],
  foe_die: [
    { wave: 'triangle', freq: 330, freqEnd: 110, attack: 0.002, decay: 0.16, vol: 0.2 },
    { wave: 'noise', freq: 0.6, lowpass: 1000, decay: 0.06, vol: 0.08 },
  ],
  // D down through A and F to the low D: a hero laid out.
  hero_die: [
    {
      wave: 'triangle',
      freq: 587,
      attack: 0.005,
      decay: 0.2,
      sustain: 0.6,
      hold: 0.4,
      release: 0.35,
      vol: 0.22,
      arp: [0, -5, -9, -12],
      arpRate: 0.14,
    },
    { wave: 'sine', freq: 147, attack: 0.02, decay: 0.5, vol: 0.12, delay: 0.42 },
  ],
  level_up: [
    {
      wave: 'triangle',
      freq: 587,
      attack: 0.003,
      decay: 0.15,
      sustain: 0.6,
      hold: 0.2,
      release: 0.2,
      vol: 0.22,
      arp: [0, 5, 7, 12],
      arpRate: 0.07,
    },
    { wave: 'square', duty: 0.25, freq: 1174, lowpass: 3500, decay: 0.25, vol: 0.05, delay: 0.21 },
  ],

  // --- The moot and the charter. ---
  // A, up to E, back to D: a question left open.
  petition: [
    {
      wave: 'triangle',
      freq: 440,
      attack: 0.003,
      decay: 0.12,
      sustain: 0.4,
      hold: 0.12,
      release: 0.15,
      vol: 0.2,
      arp: [0, 7, 5],
      arpRate: 0.09,
    },
  ],
  // A stave struck on the floor, and two stern notes, D falling to A.
  doom: [
    { wave: 'triangle', freq: 110, freqEnd: 55, attack: 0.002, decay: 0.35, vol: 0.32 },
    { wave: 'noise', freq: 0.5, lowpass: 700, decay: 0.15, vol: 0.16 },
    {
      wave: 'saw',
      freq: 146.8,
      lowpass: 800,
      attack: 0.02,
      decay: 0.2,
      sustain: 0.7,
      hold: 0.3,
      release: 0.3,
      vol: 0.14,
      arp: [0, -5],
      arpRate: 0.3,
      delay: 0.05,
    },
  ],
  goal: [
    {
      wave: 'triangle',
      freq: 587,
      attack: 0.003,
      decay: 0.15,
      sustain: 0.6,
      hold: 0.4,
      release: 0.3,
      vol: 0.22,
      arp: [0, -5, 0, 7],
      arpRate: 0.1,
    },
    { wave: 'sine', freq: 1760, attack: 0.002, decay: 0.5, vol: 0.05, delay: 0.3 },
  ],
  // The first bar of the songs' tune (D F A G) carried on up to the high D, over a
  // drum stroke, with the fifth joining at the top.
  victory: [
    {
      wave: 'triangle',
      freq: 293.7,
      attack: 0.005,
      decay: 0.2,
      sustain: 0.7,
      hold: 1.3,
      release: 0.7,
      vol: 0.24,
      arp: [0, 3, 7, 5, 7, 12],
      arpRate: 0.16,
    },
    {
      wave: 'square',
      duty: 0.25,
      freq: 587.3,
      lowpass: 2500,
      attack: 0.005,
      decay: 0.2,
      sustain: 0.6,
      hold: 1.3,
      release: 0.7,
      vol: 0.05,
      arp: [0, 3, 7, 5, 7, 12],
      arpRate: 0.16,
    },
    {
      wave: 'triangle',
      freq: 440,
      attack: 0.01,
      decay: 0.3,
      sustain: 0.6,
      hold: 0.5,
      release: 0.6,
      vol: 0.12,
      delay: 0.8,
    },
    { wave: 'triangle', freq: 150, freqEnd: 60, attack: 0.002, decay: 0.25, vol: 0.2 },
  ],
  // The scale walked down from D to the D below, slowly, over a low drone.
  defeat: [
    {
      wave: 'triangle',
      freq: 587.3,
      attack: 0.01,
      decay: 0.3,
      sustain: 0.6,
      hold: 1.3,
      release: 0.7,
      vol: 0.22,
      arp: [0, -2, -5, -7, -12],
      arpRate: 0.3,
    },
    {
      wave: 'saw',
      freq: 146.8,
      lowpass: 500,
      attack: 0.3,
      decay: 0.5,
      sustain: 0.5,
      hold: 0.8,
      release: 0.7,
      vol: 0.1,
    },
  ],
} satisfies Record<string, SfxPreset>;

export type SfxId = keyof typeof SFX;

/** Per-id voice limits tighter than the limiter's defaults (3 voices, 30 ms apart). */
export const SFX_LIMITS: Partial<Record<SfxId, { perId: number; minGap: number }>> = {
  // A melee or a volley fires these many times a second.
  hit: { perId: 2, minGap: 0.06 },
  arrow: { perId: 2, minGap: 0.06 },
  coins: { perId: 2, minGap: 0.08 },
  tap_plot: { perId: 2, minGap: 0.04 },
  smash: { perId: 2, minGap: 0.08 },
  // Long ones never stack: two horns at once are a mess, not a bigger horn.
  horn: { perId: 1, minGap: 1 },
  bell: { perId: 2, minGap: 0.3 },
  winter: { perId: 1, minGap: 1 },
  wolf: { perId: 1, minGap: 0.5 },
};
export const SFX_IDS = Object.keys(SFX) as SfxId[];
