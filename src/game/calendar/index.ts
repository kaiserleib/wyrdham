import { CAL } from '../../content/economy';
import type { Season } from '../../sim/types';
import { reignSeconds, reignYears, type Calendar, type System, type World } from '../../sim/world';
import type { GameModule } from '../module';

const DAYS_PER_YEAR = CAL.daysPerSeason * 4;

/** The date `time` seconds into a reign of `years`, written into `out`. The last Yule is the final day. */
export function calendarAt(time: number, out: Calendar, years: number = CAL.years): Calendar {
  const t = time < 0 ? 0 : time;
  const dayCount = Math.min(DAYS_PER_YEAR * years - 1, Math.floor(t / CAL.daySeconds));
  out.dayCount = dayCount;
  out.year = Math.floor(dayCount / DAYS_PER_YEAR) + 1;
  out.season = (Math.floor(dayCount / CAL.daysPerSeason) % 4) as Season;
  out.day = dayCount % CAL.daysPerSeason;
  return out;
}

// Worlds whose first season has been announced.
const begun = new WeakSet<World>();

const calendarSystem: System = {
  name: 'calendar',
  update(w, dt) {
    if (w.phase !== 'play') return;
    const cal = w.cal;
    const first = !begun.has(w);
    if (first) begun.add(w);
    else if (!w.clockHeld) w.run.time = Math.min(reignSeconds(w), w.run.time + dt);
    const dayWas = cal.dayCount;
    const seasonWas = cal.season;
    const yearWas = cal.year;
    calendarAt(w.run.time, cal, reignYears(w.shire));
    // The season is announced before its first day, so daily rules already know it turned.
    if (first || cal.season !== seasonWas || cal.year !== yearWas) {
      w.events.emit('seasonChanged', { year: cal.year, season: cal.season });
    }
    if (!first && cal.dayCount !== dayWas) {
      w.events.emit('dayPassed', { year: cal.year, season: cal.season, day: cal.day });
    }
  },
};

export const calendarModule: GameModule = {
  name: 'calendar',
  systems: [calendarSystem],
};
