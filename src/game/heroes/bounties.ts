// Silver on a head. The hoard pays into a bounty when it is posted; from then on the
// silver is either paid to the hero who did the deed or handed back, never lost.
import { HERO_RULES } from '../../content/heroes';
import { fill, HERO_LINES, variant } from '../../content/lines';
import { findFoe, findHero, findLair } from '../../sim/combat';
import { tileCx } from '../../sim/grid';
import type { Bounty, Command, EntityId } from '../../sim/types';
import type { World } from '../../sim/world';
import { shortName } from './state';

function indexOfBounty(w: World, target: 'lair' | 'foe', id: EntityId): number {
  for (let i = 0; i < w.bounties.length; i++) {
    const b = w.bounties[i] as Bounty;
    if (b.target === target && b.targetId === id) return i;
  }
  return -1;
}

/** Silver posted on a foe or a lair right now (0 = none). */
export function bountyOn(w: World, target: 'lair' | 'foe', id: EntityId): number {
  const i = indexOfBounty(w, target, id);
  return i < 0 ? 0 : (w.bounties[i] as Bounty).silver;
}

function reject(w: World, reason: 'noTarget' | 'cost'): void {
  w.events.emit('commandRejected', { reason, tx: -1, ty: -1 });
  w.events.emit('sfx', { id: 'reject' });
}

export function postBounty(w: World, cmd: Extract<Command, { type: 'bounty' }>): void {
  let x: number;
  if (cmd.target === 'foe') {
    const f = findFoe(w, cmd.targetId);
    if (!f) return reject(w, 'noTarget');
    x = f.x;
  } else {
    const lair = findLair(w, cmd.targetId);
    if (!lair || lair.cleared) return reject(w, 'noTarget');
    x = tileCx(lair.tx);
  }
  const at = indexOfBounty(w, cmd.target, cmd.targetId);
  // A fifth head has nowhere on the board: the same answer as a head that isn't there.
  if (at < 0 && w.bounties.length >= HERO_RULES.maxBounties) return reject(w, 'noTarget');
  const step = HERO_RULES.bountyStep;
  if (w.town.silver < step) return reject(w, 'cost');
  w.town.silver -= step;
  let total: number = step;
  if (at < 0) w.bounties.push({ target: cmd.target, targetId: cmd.targetId, silver: step });
  else total = (w.bounties[at] as Bounty).silver += step;
  w.run.stats.bounties++;
  w.events.emit('bountyPosted', { target: cmd.target, targetId: cmd.targetId, silver: total });
  w.events.emit('sfx', { id: 'coins', x });
}

/**
 * The target of a bounty is dead or cleared. A hero's deed is paid (the silver leaves
 * the game); anything else (`byHero` 0: a tower, a flight) gives the silver back.
 */
export function settleBounty(
  w: World,
  target: 'lair' | 'foe',
  id: EntityId,
  byHero: EntityId,
): void {
  const at = indexOfBounty(w, target, id);
  if (at < 0) return;
  const silver = (w.bounties[at] as Bounty).silver;
  w.bounties.splice(at, 1);
  const h = findHero(w, byHero);
  if (!h) {
    w.town.silver += silver;
    return;
  }
  w.events.emit('bountyPaid', { heroId: h.id, name: h.name, silver });
  w.events.emit('sfx', { id: 'coins', x: h.x });
  w.events.emit('chronicle', {
    text: fill(variant(HERO_LINES.paid, h.id + silver), { name: shortName(h), silver }),
    tone: 'plain',
  });
}

/** Hands back the silver on foes that are no longer on the map for any other reason. */
export function sweepBounties(w: World): void {
  for (let i = w.bounties.length - 1; i >= 0; i--) {
    const b = w.bounties[i] as Bounty;
    const gone =
      b.target === 'foe' ? !findFoe(w, b.targetId) : (findLair(w, b.targetId)?.cleared ?? true);
    if (gone) settleBounty(w, b.target, b.targetId, 0);
  }
}

/** The richest bounty a hero of this price would take, or null. Air targets are for bows only. */
export function bestBounty(w: World, price: number, bow: boolean): Bounty | null {
  let best: Bounty | null = null;
  for (let i = 0; i < w.bounties.length; i++) {
    const b = w.bounties[i] as Bounty;
    if (b.silver < price || (best && b.silver <= best.silver)) continue;
    if (b.target === 'foe') {
      const f = findFoe(w, b.targetId);
      if (!f || (f.state === 'air' && !bow)) continue;
    } else {
      const lair = findLair(w, b.targetId);
      if (!lair || lair.cleared) continue;
    }
    best = b;
  }
  return best;
}
