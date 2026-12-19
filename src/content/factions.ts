import type { BuildingKind, FactionId } from '../sim/types';

// What each faction wants each season (design.md → "Factions that matter"). The favor
// ticket (T23) fills the table and the module that judges it.

export interface WantDef {
  id: string;
  /** Short label for the Charter sheet, ≤ 8 characters. */
  label: string;
  gain: number;
  /** Shown greyed (and unmet) while none of these is on offer. */
  needsAny?: readonly BuildingKind[];
}

export const WANTS: Readonly<Record<FactionId, readonly WantDef[]>> = {
  ceorls: [],
  thegns: [],
  monks: [],
};

export const FAVOR_RULES = {
  /** Every faction loses this much at each season turn, after its wants are paid. */
  drift: 3,
  devoted: 90,
} as const;
