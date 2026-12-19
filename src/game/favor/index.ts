// Favor: what each faction wants each season, the drift, the tiers and what they do.
// Rules: design.md → "Factions that matter". Numbers: content/factions.ts and FAVOR.
import { FAVOR, FOLK } from '../../content/economy';
import {
  FAVOR_RULES,
  TIER_LINES,
  TIER_ORDER,
  tierOf,
  WANTS,
  type WantDef,
} from '../../content/factions';
import type { FavorTier } from '../../engine/events';
import { isWorking } from '../../sim/queries';
import {
  FACTIONS,
  type Building,
  type BuildingKind,
  type FactionId,
  type Hero,
} from '../../sim/types';
import type { System, World } from '../../sim/world';
import type { GameModule } from '../module';

interface FavorState {
  /** Season turns and days announced by the calendar and not yet acted on. */
  turns: number;
  dayDue: boolean;
  /** The first `seasonChanged` only opens the reign: no season has ended yet. */
  begun: boolean;
  /** This season so far: the folk went hungry on some day; a building was destroyed. */
  hungry: boolean;
  razed: boolean;
  /** Season turns the monks still hold the last Double Tithe against the reeve. */
  titheLeft: number;
  /** The tier each faction was last seen in. */
  seen: Record<FactionId, FavorTier>;
}

const states = new WeakMap<World, FavorState>();

function stateOf(w: World): FavorState {
  let st = states.get(w);
  if (!st) {
    const f = w.town.favor;
    st = {
      turns: 0,
      dayDue: false,
      begun: false,
      hungry: false,
      razed: false,
      titheLeft: 0,
      seen: { ceorls: tierOf(f.ceorls), thegns: tierOf(f.thegns), monks: tierOf(f.monks) },
    };
    states.set(w, st);
  }
  return st;
}

// --- Tiers ------------------------------------------------------------------------------

/** The tier a faction's favor stands in right now. */
export function favorTier(w: World, f: FactionId): FavorTier {
  return tierOf(w.town.favor[f]);
}

function pick(tier: FavorTier, bane: number, boon: number, devoted: number): number {
  return tier === 'devoted' ? devoted : tier === 'boon' ? boon : tier === 'bane' ? bane : 1;
}

/** Farm and fisher output, by the ceorls' tier. */
export function ceorlsYield(w: World): number {
  return pick(favorTier(w, 'ceorls'), FAVOR.ceorlsBane, FAVOR.ceorlsBoon, FAVOR.ceorlsDevoted);
}

/** Hero, fyrd and tower damage, by the thegns' tier. */
export function thegnsDamage(w: World): number {
  return pick(favorTier(w, 'thegns'), 1, FAVOR.thegnsBoon, FAVOR.thegnsDevoted);
}

/** How fast heroes heal, by the thegns' tier. */
export function thegnsHeal(w: World): number {
  return favorTier(w, 'thegns') === 'devoted' ? FAVOR.thegnsDevotedHeal : 1;
}

/** The tithe, by the monks' tier. */
export function monksTithe(w: World): number {
  return pick(favorTier(w, 'monks'), FAVOR.monksBane, FAVOR.monksBoon, FAVOR.monksDevoted);
}

// --- Wants ------------------------------------------------------------------------------

function working(w: World, kind: BuildingKind): boolean {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === kind && isWorking(b)) return true;
  }
  return false;
}

function heroLives(w: World): boolean {
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.kind !== 'fyrd') return true;
  }
  return false;
}

function onOffer(w: World, def: WantDef): boolean {
  const kinds = def.needsAny;
  if (!kinds) return true;
  for (let i = 0; i < kinds.length; i++) {
    if (w.offered.includes(kinds[i] as BuildingKind)) return true;
  }
  return false;
}

/** A want this shire can never meet: none of its buildings is in the shire's list at all. */
function waived(w: World, def: WantDef): boolean {
  const kinds = def.needsAny;
  if (!kinds) return false;
  for (let i = 0; i < kinds.length; i++) {
    if (w.shire.buildings.includes(kinds[i] as BuildingKind)) return false;
  }
  return true;
}

/** Whether a want holds for the season so far (at a season turn: for the season just ended). */
function met(w: World, st: FavorState, def: WantDef): boolean {
  if (!onOffer(w, def)) return false;
  const t = w.town;
  switch (def.id) {
    case 'bread':
      return !st.hungry;
    case 'ale':
      return working(w, 'alehouse');
    case 'cheer':
      return t.mood >= FAVOR_RULES.cheerMood;
    case 'hero':
      return heroLives(w);
    case 'arms':
      return working(w, 'tower') || working(w, 'smithy');
    case 'pride':
      return !st.razed;
    case 'minster':
      return working(w, 'minster');
    case 'alms':
      return t.food >= t.folk;
    case 'peace':
      return st.titheLeft === 0;
  }
}

export interface WantNow {
  label: string;
  /** Holds for the season so far. Always false while not offered. */
  met: boolean;
  /** False while none of the want's buildings is in the drawer yet. */
  offered: boolean;
}

/**
 * A faction's three wants as the season stands, in table order: what the next season turn
 * would pay if it came now. Allocates: call it when a sheet opens or a bot thinks.
 */
export function wantsNow(w: World, f: FactionId): WantNow[] {
  const st = stateOf(w);
  return WANTS[f].map((def) => ({
    label: def.label,
    met: met(w, st, def),
    offered: onOffer(w, def),
  }));
}

// --- The season turn --------------------------------------------------------------------

function seasonTurn(w: World, st: FavorState): void {
  const favor = w.town.favor;
  for (let i = 0; i < FACTIONS.length; i++) {
    const f = FACTIONS[i] as FactionId;
    const wants = WANTS[f];
    let v = favor[f] - FAVOR_RULES.drift;
    for (let j = 0; j < wants.length; j++) {
      const def = wants[j] as WantDef;
      if (met(w, st, def)) v += def.gain;
      else if (waived(w, def)) v += FAVOR_RULES.waivedGain;
    }
    favor[f] = v < 0 ? 0 : v > 100 ? 100 : v;
  }
  st.hungry = false;
  st.razed = false;
  if (st.titheLeft > 0) st.titheLeft--;

  // The ceorls' bane: a household packs up at every turn it lasts.
  if (favorTier(w, 'ceorls') === 'bane' && !w.god && w.town.folk > FOLK.floor) {
    w.town.folk--;
    w.events.emit('folkLeft', { count: 1, cause: 'mood' });
    w.events.emit('sfx', { id: 'folk_leave' });
  }
}

function announce(w: World, st: FavorState): void {
  for (let i = 0; i < FACTIONS.length; i++) {
    const f = FACTIONS[i] as FactionId;
    const tier = favorTier(w, f);
    const was = st.seen[f];
    if (tier === was) continue;
    st.seen[f] = tier;
    w.events.emit('favorTier', { faction: f, tier, was });
  }
}

const favorSystem: System = {
  name: 'favor',
  update(w) {
    const st = stateOf(w);
    // Acted on here rather than in the listeners, so the folk system (earlier in the order)
    // has already eaten the day's meal. The meal at a season's turn is the old season's last.
    if (st.dayDue) {
      st.dayDue = false;
      if (w.town.hungry) st.hungry = true;
    }
    while (st.turns > 0) {
      st.turns--;
      seasonTurn(w, st);
    }
    // Every tick, so a petition, an oath or a doom that moved favor is announced too.
    announce(w, st);
  },
};

export const favorModule: GameModule = {
  name: 'favor',
  init(w) {
    const st = stateOf(w);
    w.events.on('seasonChanged', () => {
      if (st.begun) st.turns++;
      else st.begun = true;
    });
    w.events.on('dayPassed', () => {
      st.dayDue = true;
    });
    // The hall's fall ends the reign: there is no season turn left to judge it.
    w.events.on('buildingDestroyed', (e) => {
      if (e.kind !== 'hall') st.razed = true;
    });
    w.events.on('doomProclaimed', (e) => {
      if (e.id === 'tithe') st.titheLeft = FAVOR_RULES.peaceSeasons;
    });
    w.events.on('favorTier', (e) => {
      const up = TIER_ORDER.indexOf(e.tier) > TIER_ORDER.indexOf(e.was);
      const lines = TIER_LINES[e.faction];
      const text =
        up && e.tier !== 'bane'
          ? lines.up[e.tier]
          : !up && e.tier !== 'devoted'
            ? lines.down[e.tier]
            : '';
      if (text) w.events.emit('chronicle', { text, tone: up ? 'good' : 'bad' });
    });
  },
  systems: [favorSystem],
};
