import { REIGN_SECONDS } from '../../content/economy';
import type { EndCause } from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';

// Stub. T?? fills this folder: charter goals, renown, how a reign ends. Only the two
// endings are here, so the empty town can be played from first spring to last Yule.

/**
 * Starts the reign, optionally `startT` seconds in. This is the "jump to moment" hook
 * (`?t=`): store screenshots and ad capture skip straight to a photogenic point.
 */
export function startRun(w: World, startT = 0): void {
  // TODO(integration ticket): a skip should also leave the town a reign that far along would have.
  if (startT > 0) w.run.time = Math.min(startT, REIGN_SECONDS);
  w.events.emit('runStarted', { time: w.run.time });
  w.events.emit('songRequested', { id: 'theme' });
}

function endReign(w: World, victory: boolean, cause: EndCause): void {
  if (w.phase !== 'play') return;
  w.phase = 'over';
  w.run.victory = victory;
  w.run.cause = cause;
  w.events.emit('reignEnded', { cause, victory, renown: w.run.score });
  w.events.emit('runOver', { victory });
}

const rulesSystem: System = {
  name: 'rules',
  update(w) {
    if (w.phase === 'play' && w.run.time >= REIGN_SECONDS) endReign(w, true, 'yule');
  },
};

export const rulesModule: GameModule = {
  name: 'rules',
  init(w) {
    w.events.on('buildingDestroyed', (e) => {
      if (e.kind === 'hall') endReign(w, false, 'hallBurned');
    });
  },
  systems: [rulesSystem],
};
