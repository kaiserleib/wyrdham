import { describe, expect, it } from 'vitest';
import { CAL, REIGN_SECONDS, SEASON_SECONDS, YEAR_SECONDS } from '../../content/economy';
import { createWorld, type Calendar } from '../../sim/world';
import { createGame } from '../game';
import { calendarAt, calendarModule } from './index';

const DT = 1 / 60;
const cal = (t: number): Calendar => calendarAt(t, { year: 0, season: 0, day: 0, dayCount: 0 });

describe('calendarAt', () => {
  it('counts days, seasons and years from the clock', () => {
    expect(cal(0)).toEqual({ year: 1, season: 0, day: 0, dayCount: 0 });
    expect(cal(CAL.daySeconds * 3.5)).toMatchObject({ season: 0, day: 3, dayCount: 3 });
    expect(cal(SEASON_SECONDS)).toMatchObject({ year: 1, season: 1, day: 0 });
    expect(cal(SEASON_SECONDS * 3 + CAL.daySeconds)).toMatchObject({ year: 1, season: 3, day: 1 });
    expect(cal(YEAR_SECONDS)).toMatchObject({ year: 2, season: 0, day: 0 });
  });

  it('stays on the last day of the last winter at the end of the reign', () => {
    const end = cal(REIGN_SECONDS);
    expect(end).toMatchObject({ year: CAL.years, season: 3, day: CAL.daysPerSeason - 1 });
    expect(cal(REIGN_SECONDS + 50)).toEqual(end);
    expect(cal(-1)).toMatchObject({ year: 1, season: 0, day: 0 });
  });
});

describe('calendar system', () => {
  function play(seconds: number, startT = 0) {
    const game = createGame({ seed: 'cal', modules: [calendarModule] });
    const w = game.world;
    const log: string[] = [];
    w.events.on('seasonChanged', (e) => log.push(`season ${e.year}.${e.season}`));
    w.events.on('dayPassed', (e) => log.push(`day ${e.year}.${e.season}.${e.day}`));
    w.run.time = startT;
    for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
    return { w, log };
  }

  it('announces spring of year 1 on the first tick, then each day', () => {
    const { w, log } = play(2.5);
    expect(log).toEqual(['season 1.0', 'day 1.0.1', 'day 1.0.2']);
    expect(w.cal).toMatchObject({ year: 1, season: 0, day: 2 });
    expect(w.run.time).toBeCloseTo(2.5, 1);
  });

  it('announces a new season once, before its first day', () => {
    const { log } = play(1.5, SEASON_SECONDS - 1);
    expect(log.filter((l) => l.startsWith('season'))).toEqual(['season 1.0', 'season 1.1']);
    expect(log.indexOf('season 1.1')).toBe(log.indexOf('day 1.1.0') - 1);
  });

  it('stops at the end of the reign and while the reign is over', () => {
    const { w } = play(3, REIGN_SECONDS - 1);
    expect(w.run.time).toBe(REIGN_SECONDS);
    const over = createWorld();
    over.phase = 'over';
    calendarModule.systems?.[0]?.update(over, 1);
    expect(over.run.time).toBe(0);
  });
});
