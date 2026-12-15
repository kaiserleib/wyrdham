import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  clampPitch,
  PITCH_MAX,
  PITCH_MIN,
  presetDuration,
  SFX,
  SFX_IDS,
  SFX_LIMITS,
  voiceLength,
  voicePitch,
  type SfxPreset,
  type SfxVoice,
} from './presets';

const presets = SFX as Record<string, SfxPreset>;

describe('sfx presets', () => {
  it('include the menu sounds src/ui plays', () => {
    for (const id of ['ui_move', 'ui_confirm', 'ui_back']) expect(SFX_IDS).toContain(id);
  });

  it('have finite, bounded durations', () => {
    for (const id of SFX_IDS) {
      const d = presetDuration(presets[id]!);
      expect(d, id).toBeGreaterThan(0);
      expect(d, id).toBeLessThan(2.5);
    }
  });

  it('stay under the volume ceiling', () => {
    for (const id of SFX_IDS)
      for (const v of presets[id]!) expect(v.vol, id).toBeLessThanOrEqual(0.4);
  });

  it('never slide to a zero pitch or cutoff (exponential ramps need > 0)', () => {
    for (const id of SFX_IDS) {
      for (const v of presets[id]!) {
        expect(v.freq).toBeGreaterThan(0);
        if (v.freqEnd !== undefined) expect(v.freqEnd).toBeGreaterThan(0);
        if (v.lowpassEnd !== undefined) expect(v.lowpassEnd).toBeGreaterThan(0);
      }
    }
  });
});

/** Ids in the first column of the design's sfx table. */
function designIds(): string[] {
  const doc = readFileSync('docs/design.md', 'utf8');
  const table = doc.slice(doc.indexOf('| Sfx id | When |'));
  const rows = table.slice(0, table.indexOf('\n\n')).split('\n').slice(2);
  return rows.flatMap((row) => [...row.split('|')[1]!.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]!));
}

/** Envelope level of one voice instance, `t` seconds after it starts (mirrors sfx.ts). */
function envelope(v: SfxVoice, t: number): number {
  const attack = Math.max(v.attack ?? 0, 0.001);
  const sus = Math.max(v.vol * (v.sustain ?? 0), 0.0001);
  const len = voiceLength(v);
  if (t < 0 || t >= len) return 0;
  if (t < attack) return (v.vol * t) / attack;
  if (t < attack + v.decay) return v.vol * Math.pow(sus / v.vol, (t - attack) / v.decay);
  const relStart = attack + v.decay + (v.hold ?? 0);
  if (t < relStart) return sus;
  return sus * (1 - (t - relStart) / (len - relStart));
}

/**
 * There is no offline render (sfx.ts only speaks Web Audio), so this stands in for
 * listening: the sum of every layer's envelope, sampled each millisecond. A waveform
 * never exceeds its envelope, so the highest sum bounds the real peak from above.
 */
function profile(p: SfxPreset): { peak: number; audible: number } {
  const dur = presetDuration(p);
  let peak = 0;
  let audible = 0;
  for (let t = 0; t <= dur; t += 0.001) {
    let sum = 0;
    for (const v of p) {
      for (let r = 0; r < (v.repeat ?? 1); r++) {
        sum += envelope(v, t - (v.delay ?? 0) - r * (v.repeatRate ?? 0));
      }
    }
    if (sum > peak) peak = sum;
    if (sum > 0.01) audible += 0.001;
  }
  return { peak, audible };
}

const LONG = ['horn', 'bell', 'winter', 'victory', 'defeat'];
const FREQUENT = ['hit', 'arrow', 'coins', 'tap_plot'];

describe('the design sfx table', () => {
  it('has a preset for every id, and no preset the design does not name', () => {
    const ids = designIds();
    expect(ids.length).toBeGreaterThanOrEqual(30);
    expect([...SFX_IDS].sort()).toEqual([...ids].sort());
  });

  it('keeps everything under 1.2 s except the five long ones (≤ 2.5 s)', () => {
    for (const id of SFX_IDS) {
      const d = presetDuration(presets[id]!);
      expect(d, id).toBeLessThanOrEqual(LONG.includes(id) ? 2.5 : 1.2);
    }
    // The long ones use the room they are given.
    for (const id of LONG) expect(presetDuration(presets[id]!), id).toBeGreaterThan(1.5);
  });

  it('every preset is audible and its summed envelope stays below clipping', () => {
    for (const id of SFX_IDS) {
      const { peak, audible } = profile(presets[id]!);
      expect(peak, id).toBeGreaterThan(0.05);
      expect(peak, id).toBeLessThan(0.8);
      expect(audible, id).toBeGreaterThan(0.01);
    }
  });

  it('frequent sounds are short, quiet and tightly limited', () => {
    for (const id of FREQUENT) {
      const p = presets[id]!;
      expect(presetDuration(p), id).toBeLessThanOrEqual(0.15);
      expect(profile(p).peak, id).toBeLessThanOrEqual(0.26);
      const limit = (SFX_LIMITS as Record<string, { perId: number } | undefined>)[id];
      expect(limit?.perId, id).toBeLessThanOrEqual(2);
    }
  });

  it('only limits ids that exist', () => {
    for (const id of Object.keys(SFX_LIMITS)) expect(SFX_IDS).toContain(id);
  });

  it('keeps harsh waves behind a low-pass', () => {
    for (const id of SFX_IDS) {
      for (const v of presets[id]!) {
        if (v.wave === 'saw' || v.wave === 'square') expect(v.lowpass, id).toBeGreaterThan(0);
      }
    }
  });

  it('every arp and repeat fits inside its envelope', () => {
    for (const id of SFX_IDS) {
      for (const v of presets[id]!) {
        if (v.arp)
          expect((v.arp.length - 1) * (v.arpRate ?? 0.05), id).toBeLessThan(voiceLength(v));
        if (v.slide !== undefined) expect(v.slide, id).toBeLessThanOrEqual(voiceLength(v));
      }
    }
  });
});

describe('presetDuration', () => {
  it('accounts for delay and repeats', () => {
    expect(
      presetDuration([{ wave: 'square', freq: 100, decay: 0.1, release: 0, delay: 0.2, vol: 1 }]),
    ).toBeCloseTo(0.3);
    expect(
      presetDuration([
        { wave: 'noise', freq: 1, decay: 0.1, release: 0, repeat: 3, repeatRate: 0.05, vol: 1 },
      ]),
    ).toBeCloseTo(0.2);
  });
});

describe('pitch', () => {
  const tone: SfxVoice = { wave: 'triangle', freq: 440, decay: 0.1, vol: 0.2, repeatPitch: 2 };
  const noise: SfxVoice = { wave: 'noise', freq: 1, decay: 0.1, vol: 0.2 };

  it('scales tonal voices and leaves noise alone', () => {
    expect(voicePitch(tone, 1.5)).toBe(1.5);
    expect(voicePitch(tone, 1.5, 2)).toBe(6);
    expect(voicePitch(noise, 1.5)).toBe(1);
  });

  it('clamps nonsense to something playable', () => {
    expect(clampPitch(undefined)).toBe(1);
    expect(clampPitch(NaN)).toBe(1);
    expect(clampPitch(-2)).toBe(1);
    expect(clampPitch(0.001)).toBe(PITCH_MIN);
    expect(clampPitch(1000)).toBe(PITCH_MAX);
  });
});
