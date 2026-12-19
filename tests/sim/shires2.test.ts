import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS } from '../../src/content/economy';
import { SHIRES } from '../../src/content/shires';
import { reignYears } from '../../src/sim/world';
import { reeveBot, SKILLS } from './bots';
import { runSim } from './harness';

// Shires 6 to 10 played to their end by the typical reeve. Balance is not asserted here
// (the balance ticket's table does that): only that each long reign runs clean to an end.
const NEW = ['fenwick', 'holloway', 'twyford', 'grimsdyke', 'kingsburh'] as const;

describe('the five new shires, a whole reign each', () => {
  it.each(NEW)(
    '%s: the typical reeve reaches an end with nothing broken',
    (shire) => {
      const end = reignYears(SHIRES[shire]) * YEAR_SECONDS;
      const run = runSim('s1', reeveBot(SKILLS.typical), end + 240, { shire });
      expect(run.result.outcome).not.toBe('timeout');
      if (run.result.outcome === 'victory') expect(run.result.endT).toBe(end);
      else expect(run.result.endT).toBeLessThan(end);
      expect(run.stats.droppedSpawns).toBe(0);
      expect(run.stats.badStores).toBe(false);
      expect(run.stats.goals).toBe(3);
      // The terror came, in the last autumn.
      expect(run.stats.terrorAt).toBeGreaterThan(end - YEAR_SECONDS);
      expect(run.events.filter((e) => e.type === 'reignEnded')).toHaveLength(1);
      expect(run.events.filter((e) => e.type === 'buildingFinished').length).toBeGreaterThan(10);
    },
    60000,
  );
});
