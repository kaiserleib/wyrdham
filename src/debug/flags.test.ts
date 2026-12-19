import { describe, expect, it } from 'vitest';
import { parseFlags } from './flags';

describe('parseFlags', () => {
  it('reads every flag in a dev build', () => {
    const f = parseFlags(
      '?debug&god&sandbox&seed=abc&t=90&shire=saltmere&h=480&save=all&mute&wyrd=004217&depth=3',
      true,
    );
    expect(f).toEqual({
      debug: true,
      perf: true,
      god: true,
      sandbox: true,
      seed: 'abc',
      t: 90,
      shire: 'saltmere',
      h: 480,
      save: 'all',
      mute: true,
      wyrd: 4217,
      depth: 3,
    });
  });

  it('defaults to everything off', () => {
    const f = parseFlags('', true);
    expect(f.debug || f.perf || f.god || f.sandbox || f.mute).toBe(false);
    expect([f.seed, f.t, f.h, f.save]).toEqual([null, null, null, null]);
  });

  it('?perf measures without the overlay', () => {
    const f = parseFlags('?perf', true);
    expect(f.perf).toBe(true);
    expect(f.debug).toBe(false);
  });

  it('ignores cheats in production but keeps the seed', () => {
    const f = parseFlags(
      '?debug&god&sandbox&seed=abc&t=90&shire=saltmere&save=all&mute&perf&wyrd=4217&depth=2',
      false,
    );
    expect(f).toEqual({
      debug: false,
      perf: false,
      god: false,
      sandbox: false,
      seed: 'abc',
      t: null,
      shire: null,
      h: null,
      save: null,
      mute: false,
      wyrd: null,
      depth: null,
    });
  });

  it('rejects malformed numbers and unknown save presets', () => {
    const f = parseFlags('?t=soon&h=&save=everything&shire=mordor', true);
    expect([f.t, f.h, f.save, f.shire]).toEqual([null, null, null, null]);
  });

  it('?wyrd takes one to six digits and ?depth a whole number from 1', () => {
    expect(parseFlags('?wyrd=7', true).wyrd).toBe(7);
    expect(parseFlags('?wyrd=1234567', true).wyrd).toBeNull();
    expect(parseFlags('?wyrd=12a', true).wyrd).toBeNull();
    expect(parseFlags('?wyrd=5&depth=0', true).depth).toBeNull();
    expect(parseFlags('?wyrd=5&depth=2.7', true).depth).toBe(2);
    expect(parseFlags('?wyrd=5', true).depth).toBeNull();
  });

  it('is frozen', () => {
    expect(Object.isFrozen(parseFlags('', true))).toBe(true);
  });
});
