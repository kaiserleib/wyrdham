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

// Soft edges: triangles and sines, pulses behind a low-pass, a few ms of attack.
// Chatty sounds stay quiet; only rare, important ones get real weight.
export const SFX = {
  // The audio ticket adds the game's sounds here.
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
} satisfies Record<string, SfxPreset>;

export type SfxId = keyof typeof SFX;

/** Per-id voice limits tighter than the limiter's defaults (3 voices, 30 ms apart). */
export const SFX_LIMITS: Partial<Record<SfxId, { perId: number; minGap: number }>> = {};
export const SFX_IDS = Object.keys(SFX) as SfxId[];
