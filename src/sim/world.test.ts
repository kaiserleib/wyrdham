import { describe, expect, it } from 'vitest';
import { createWorld, DEFAULT_SEED } from './world';

describe('createWorld', () => {
  it('builds an empty, seeded world', () => {
    const w = createWorld({ seed: 'abc' });
    expect(w.tick).toBe(0);
    expect(w.run.seed).toBe('abc');
    expect(w.phase).toBe('play');
    expect(w.god).toBe(false);
    expect(w.input).toEqual({ x: 0, y: 0, targetX: null, targetY: null, action: false });
    expect(createWorld().run.seed).toBe(DEFAULT_SEED);
  });

  it('the same seed gives the same random stream; ids count up', () => {
    const a = createWorld({ seed: 's' });
    const b = createWorld({ seed: 's' });
    expect([a.rng.next(), a.rng.next()]).toEqual([b.rng.next(), b.rng.next()]);
    expect(createWorld({ seed: 't' }).rng.next()).not.toBe(createWorld({ seed: 's' }).rng.next());
    // The hall and the lairs took the first ids.
    const next = a.nextId();
    expect(next).toBeGreaterThan(1);
    expect(a.nextId()).toBe(next + 1);
    expect(b.nextId()).toBe(next);
  });

  it('worlds do not share state', () => {
    const a = createWorld();
    const b = createWorld();
    a.run.score = 5;
    a.events.on('toast', () => {});
    expect(b.run.score).toBe(0);
    expect(a.events).not.toBe(b.events);
  });
});
