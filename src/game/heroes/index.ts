import { onCommand } from '../../sim/commands';
import type { Hero } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';
import { updateHero } from './behaviour';
import { postBounty, settleBounty, sweepBounties } from './bounties';
import { callFyrd, onHeroDied, onKill, updateArrivals } from './roster';
import { stateOf, type ReignRecord } from './state';

export { bountyOn } from './bounties';
export { heroDamage, shortName, type ReignRecord } from './state';

/** Longest line `heroStatus` returns. */
export const HERO_STATUS_MAX = 34;

/** One line for the hero card: what it is doing. */
export function heroStatus(h: Hero): string {
  switch (h.state) {
    case 'rest':
      return 'Hurt. Resting at home.';
    case 'defend':
      return 'Defending the burh.';
    case 'bounty':
      return h.targetLair !== 0 ? 'Out to clear a lair, for silver.' : 'Out after a bounty.';
    default:
      return h.kind === 'fyrd' ? 'Standing ready at the hall.' : 'Loafing between home and hall.';
  }
}

/** Heroes that reached level 3 this reign, living or dead, in the order they did. */
export function reignRecords(w: World): readonly ReignRecord[] {
  return stateOf(w).records;
}

const heroesSystem: System = {
  name: 'heroes',
  update(w, dt) {
    if (w.phase !== 'play') return;
    sweepBounties(w);
    updateArrivals(w, dt);
    const heroes = w.heroes;
    const n = heroes.count;
    for (let i = 0; i < n; i++) {
      const h = heroes.items[i] as Hero;
      if (h.active) updateHero(w, h, dt);
    }
  },
};

export const heroesModule: GameModule = {
  name: 'heroes',
  init(w) {
    stateOf(w);
    onCommand(w, 'bounty', postBounty);
    w.events.on('foeDied', (e) => {
      if (e.byHero !== 0) onKill(w, e.byHero, e.xp);
      settleBounty(w, 'foe', e.id, e.byHero);
    });
    w.events.on('foeFled', (e) => settleBounty(w, 'foe', e.id, 0));
    w.events.on('lairCleared', (e) => settleBounty(w, 'lair', e.id, e.byHero));
    w.events.on('heroDied', (e) => onHeroDied(w, e.id));
    w.events.on('doomProclaimed', (e) => {
      if (e.id === 'fyrd') callFyrd(w);
    });
  },
  systems: [heroesSystem],
};
