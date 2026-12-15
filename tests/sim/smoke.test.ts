import { describe, expect, it } from 'vitest';
import { REIGN_SECONDS } from '../../src/content/economy';
import { SHIRES } from '../../src/content/shires';
import { godBot, idleBot, reeveBot, SKILLS } from './bots';
import { createSimWorld, EVENT_TYPES, runSim } from './harness';

// Short runs that stay in the default suite. The town is still empty (the feature
// modules are stubs): the integration ticket rewrites these for the real game and
// adds the long ones.
describe('headless runs', () => {
  it('starts a world the way GameScene does', () => {
    const w = createSimWorld('smoke', { startT: 30 });
    expect(w.run.time).toBe(30);
    expect(w.run.shire).toBe('meadowham');
    expect(w.town.folk).toBe(SHIRES.meadowham.start.folk);
    expect(w.buildings.map((b) => b.kind)).toEqual(['hall']);
    expect(w.phase).toBe('play');
    expect(createSimWorld('smoke', { shire: 'saltmere' }).run.shire).toBe('saltmere');
  });

  it('an idle reeve sees the opening days and nothing overflows', () => {
    const run = runSim('smoke', idleBot(), 5);
    expect(run.result.outcome).toBe('timeout');
    expect(run.result.ticks).toBe(300);
    expect(run.stats.droppedSpawns).toBe(0);
    expect(run.events.map((e) => e.type).slice(0, 3)).toEqual([
      'runStarted',
      'songRequested',
      'seasonChanged',
    ]);
  });

  it('an idle reign runs its 300 seconds and ends in victory at Yule', () => {
    // Four unanswered petitions each hold the clock for 20 s before the moot answers itself.
    const run = runSim('smoke', idleBot(), REIGN_SECONDS + 90);
    expect(run.result.outcome).toBe('victory');
    expect(run.result.endT).toBe(REIGN_SECONDS);
    expect(run.events.filter((e) => e.type === 'seasonChanged')).toHaveLength(20);
    expect(run.events.at(-2)).toMatchObject({ type: 'reignEnded' });
    expect(run.events.at(-1)).toMatchObject({ type: 'runOver' });
    expect(run.stats.buildings).toBe(1);
  });

  it('the reeve and god bots give orders without breaking anything', () => {
    for (const bot of [reeveBot(SKILLS.novice), godBot()]) {
      const run = runSim('smoke', bot, 30);
      expect(run.result.outcome).toBe('timeout');
      expect(run.stats.bot).toBe(bot.name);
      expect(run.stats.droppedSpawns).toBe(0);
    }
  });

  it('is deterministic: the same seed and bot give the same run', () => {
    const a = runSim('same', reeveBot(), 60);
    const b = runSim('same', reeveBot(), 60);
    expect(a.hash).toBe(b.hash);
    expect(a.events.length).toBe(b.events.length);
    expect(runSim('same', reeveBot(), 61).hash).not.toBe(a.hash);
  });

  it('the harness listens to every event once', () => {
    expect(new Set(EVENT_TYPES).size).toBe(EVENT_TYPES.length);
  });
});
