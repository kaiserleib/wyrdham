import type { FavorTier } from '../engine/events';
import type { BuildingKind, FactionId } from '../sim/types';
import { FAVOR } from './economy';

// What each faction wants each season, and what it says when its favor crosses a tier
// (design.md → "Factions that matter"). The favor module judges the wants.

export type WantId =
  'bread' | 'ale' | 'cheer' | 'hero' | 'arms' | 'pride' | 'minster' | 'alms' | 'peace';

export interface WantDef {
  id: WantId;
  /** Short label for the Charter sheet, ≤ 8 characters. */
  label: string;
  gain: number;
  /** Shown greyed (and unmet) while none of these is on offer. */
  needsAny?: readonly BuildingKind[];
}

export const WANTS: Readonly<Record<FactionId, readonly WantDef[]>> = {
  ceorls: [
    { id: 'bread', label: 'Bread', gain: 2 },
    { id: 'ale', label: 'Ale', gain: 2, needsAny: ['alehouse'] },
    { id: 'cheer', label: 'Cheer', gain: 2 },
  ],
  thegns: [
    { id: 'hero', label: 'A hero', gain: 2 },
    { id: 'arms', label: 'Arms', gain: 2, needsAny: ['tower', 'smithy'] },
    { id: 'pride', label: 'Pride', gain: 2 },
  ],
  monks: [
    { id: 'minster', label: 'Minster', gain: 2, needsAny: ['minster'] },
    { id: 'alms', label: 'Alms', gain: 2 },
    { id: 'peace', label: 'Peace', gain: 2 },
  ],
};

export const FAVOR_RULES = {
  /** Every faction loses this much at each season turn, after its wants are paid. */
  drift: 3,
  /**
   * A want whose building this shire never offers (Meadowham has no minster, tower or
   * smithy) pays this much unasked, so a well-kept faction still climbs there.
   */
  waivedGain: 1,
  devoted: 90,
  /** Cheer: the mood the ceorls want at the season's end. */
  cheerMood: 60,
  /** Peace: season turns the monks hold a Double Tithe against the reeve. */
  peaceSeasons: 4,
} as const;

/** The tier a favor of `v` stands in. */
export function tierOf(v: number): FavorTier {
  if (v >= FAVOR_RULES.devoted) return 'devoted';
  if (v >= FAVOR.boon) return 'boon';
  if (v <= FAVOR.bane) return 'bane';
  return 'none';
}

/** Lowest first, so two tiers compare by index. */
export const TIER_ORDER: readonly FavorTier[] = ['bane', 'none', 'boon', 'devoted'];

/**
 * The chronicle line when a faction crosses into a tier: `up[tier]` rising into it (gold),
 * `down[tier]` falling into it (madder). Nothing rises into bane or falls into devoted.
 */
export const TIER_LINES: Readonly<
  Record<
    FactionId,
    {
      up: Readonly<Record<Exclude<FavorTier, 'bane'>, string>>;
      down: Readonly<Record<Exclude<FavorTier, 'devoted'>, string>>;
    }
  >
> = {
  ceorls: {
    up: {
      none: 'The ceorls take up their work.',
      boon: 'The ceorls bless your name.',
      devoted: 'The ceorls would die for you.',
    },
    down: {
      boon: 'The ceorls cheer a little less.',
      none: 'The ceorls have gone quiet.',
      bane: 'The ceorls are muttering.',
    },
  },
  thegns: {
    up: {
      none: 'The thegns come back to hall.',
      boon: 'The thegns drink your health.',
      devoted: 'The thegns swear by your name.',
    },
    down: {
      boon: 'The thegns boast of you less.',
      none: 'The thegns keep their counsel.',
      bane: 'The thegns turn their backs.',
    },
  },
  monks: {
    up: {
      none: 'The monks pray for you again.',
      boon: 'The monks sing your name.',
      devoted: 'The monks call you blessed.',
    },
    down: {
      boon: 'The monks sing more softly.',
      none: 'The monks say little of you.',
      bane: 'The monks bar the minster door.',
    },
  },
};
