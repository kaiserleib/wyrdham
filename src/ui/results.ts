import { HEIRLOOMS } from '../content/heirlooms';
import { JUDGEMENT_LINES, judgementId, variant } from '../content/lines';
import { SHIRES } from '../content/shires';
import type { ReignResult, Torc } from '../meta';
import type { EndCause, RealmId } from '../sim/types';
import { seedText } from '../wyrd';
import { wrapText } from './kit';

/** The value a counter shows `t` seconds into a `dur`-second count-up (ease-out). */
export function countUp(target: number, t: number, dur: number): number {
  if (t >= dur || dur <= 0) return target;
  if (t <= 0) return 0;
  const k = 1 - (1 - t / dur) ** 3;
  return Math.floor(target * k);
}

/** 12345 → "12,345". */
export function formatScore(n: number): string {
  const s = String(Math.max(0, Math.floor(n)));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return out;
}

// --- The king's judgement -------------------------------------------------------------------

/** What the judgement needs from the rules' `summary(w)`. */
export interface JudgedReign {
  shire: RealmId;
  /** Shown instead of the scripted shire's name (the Wyrdmark's generated name). */
  shireName?: string;
  cause: EndCause | null;
  renown: number;
  goals: readonly { text: string; met: boolean }[];
  /** Where the renown came from (`summary().parts`: the terms that are not zero). */
  parts?: readonly { label: string; amount: number }[];
  /** A Wyrdmark reign's six-digit seed and its depth. */
  seed?: number;
  depth?: number;
}

/** What it needs from `recordReign`'s result. */
export type JudgedResult = Pick<
  ReignResult,
  'torc' | 'prevTorc' | 'newBest' | 'bestRenown' | 'newHeirlooms' | 'unlockedShire'
> &
  Partial<Pick<ReignResult, 'unlockedDepth'>>;

export interface JudgementPart {
  label: string;
  /** "1,240", or "-45" for oaths broken. */
  amount: string;
  /** Renown lost, not earned. */
  bad: boolean;
}

export interface JudgementUnlock {
  /** Sprite id. */
  icon: string;
  /** e.g. "HEIRLOOM" or "NEW SHIRE". */
  label: string;
  name: string;
}

/** Everything the judgement screen writes, as plain strings. */
export interface Judgement {
  shire: string;
  headline: string;
  won: boolean;
  goals: readonly { text: string; met: boolean }[];
  /** The renown's terms, in the rules' order. */
  parts: JudgementPart[];
  /** "SEED 004217, WYRD 3" for a Wyrdmark reign, so a good land can be passed on; else ''. */
  seedLine: string;
  renown: number;
  bestRenown: number;
  torc: Torc;
  torcName: string;
  /** A better torc than this shire had, or more renown than it had. */
  newBest: boolean;
  /** The king's line, wrapped. */
  line: string[];
  unlocks: JudgementUnlock[];
}

export const HEADLINES: Readonly<Record<EndCause, string>> = {
  yule: 'THE HALL STANDS',
  hallBurned: 'THE HALL BURNED',
  abandoned: 'THE FOLK ARE GONE',
};

export const TORC_NAMES: readonly [string, string, string, string] = [
  'NO TORC',
  'BRONZE TORC',
  'SILVER TORC',
  'GOLD TORC',
];

/** Characters of the king's line per row of the judgement panel. */
export const KING_WRAP = 38;

/**
 * The judgement screen's content. `pick` chooses among the king's three lines for the
 * outcome (the scene passes the reign's renown, so a reign always hears the same one).
 */
export function judgement(reign: JudgedReign, result: JudgedResult, pick = 0): Judgement {
  const cause = reign.cause ?? 'yule';
  const torc = cause === 'yule' ? result.torc : 0;
  const unlocks: JudgementUnlock[] = result.newHeirlooms.map((id) => ({
    icon: `icon_heirloom_${id}`,
    label: 'HEIRLOOM',
    name: HEIRLOOMS[id].name,
  }));
  if (result.unlockedShire) {
    unlocks.push({
      icon: 'icon_tick',
      label: 'NEW SHIRE',
      name: SHIRES[result.unlockedShire].name,
    });
  }
  if (result.unlockedDepth) {
    unlocks.push({ icon: 'icon_tick', label: `WYRD ${result.unlockedDepth} OPENED`, name: '' });
  }
  return {
    shire: reign.shireName ?? (reign.shire === 'wyrdmark' ? 'Wyrdmark' : SHIRES[reign.shire].name),
    headline: HEADLINES[cause],
    won: cause === 'yule',
    goals: reign.goals,
    parts: (reign.parts ?? []).map((p) => ({
      label: p.label,
      amount: p.amount < 0 ? `-${formatScore(-p.amount)}` : formatScore(p.amount),
      bad: p.amount < 0,
    })),
    seedLine:
      reign.shire === 'wyrdmark' && reign.seed !== undefined
        ? `SEED ${seedText(reign.seed)}, WYRD ${Math.max(1, reign.depth ?? 1)}`
        : '',
    renown: reign.renown,
    bestRenown: result.bestRenown,
    torc,
    torcName: TORC_NAMES[torc],
    newBest: torc > result.prevTorc || result.newBest,
    line: wrapText(variant(JUDGEMENT_LINES[judgementId(cause, torc)], pick), KING_WRAP),
    unlocks,
  };
}
