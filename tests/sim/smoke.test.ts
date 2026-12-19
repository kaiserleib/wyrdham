import { describe, expect, it } from 'vitest';
import { CAL, REIGN_SECONDS, SEASON_SECONDS, YEAR_SECONDS } from '../../src/content/economy';
import { TERROR_RULES } from '../../src/content/foes';
import { SHIRES } from '../../src/content/shires';
import { godBot, idleBot, reeveBot, SKILLS } from './bots';
import { createSimWorld, EVENT_TYPES, runSim } from './harness';

// Short runs that stay in the default suite. The town is still empty (the feature
// modules are stubs): the integration ticket rewrites these for the real game and
// adds the long ones.
describe('headless runs', () => {
  it('starts a world the way GameScene does', () => {
    const fresh = createSimWorld('smoke');
    expect(fresh.run.time).toBe(0);
    expect(fresh.run.shire).toBe('meadowham');
    expect(fresh.town.folk).toBe(SHIRES.meadowham.start.folk);
    expect(fresh.buildings.map((b) => b.kind)).toEqual(['hall']);
    expect(fresh.phase).toBe('play');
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

  it('an idle reign lasts until its terror comes, and is lost to it before Yule', () => {
    // Four unanswered petitions and three spring moots each hold the clock for 20 s before the
    // moot answers itself, and the tutorial's two held errands for 30 s each.
    const run = runSim('smoke', idleBot(), REIGN_SECONDS + 240);
    // The terror comes in the last year; nobody fights it, so it takes the hall or the last of the folk.
    const lastYear = REIGN_SECONDS - YEAR_SECONDS;
    const arrival =
      lastYear + TERROR_RULES.season * SEASON_SECONDS + TERROR_RULES.day * CAL.daySeconds;
    expect(run.result.outcome).toBe('death');
    expect(['hallBurned', 'abandoned']).toContain(run.stats.cause);
    expect(run.result.endT).toBeGreaterThanOrEqual(arrival);
    expect(run.result.endT).toBeLessThan(REIGN_SECONDS);
    // Every season up to the terror's, and perhaps the winter after it.
    const seasons = run.events.filter((e) => e.type === 'seasonChanged').length;
    expect(seasons).toBeGreaterThanOrEqual((CAL.years - 1) * 4 + TERROR_RULES.season + 1);
    expect(seasons).toBeLessThanOrEqual(CAL.years * 4);
    const ended = run.events.findIndex((e) => e.type === 'reignEnded');
    expect(run.events.filter((e) => e.type === 'reignEnded')).toHaveLength(1);
    expect(run.events[ended + 1]).toMatchObject({ type: 'runOver' });
    // Nothing was ever built: the hall, if it still stands, is all there is.
    expect(run.stats.buildings).toBeLessThanOrEqual(1);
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
