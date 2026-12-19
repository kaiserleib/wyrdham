// What the menu screens show, worked out from a save as plain data. No drawing, no audio,
// so these run in headless tests; the scenes only lay the results out.
import { HEIRLOOMS } from '../content/heirlooms';
import { SHIRES } from '../content/shires';
import { terrorTitle } from '../content/shires2';
import { WYRD } from '../content/wyrd';
import {
  heirloomSlots,
  heirloomsOwned,
  heirloomsTaken,
  shireUnlocked,
  torcPoints,
  wyrdBest,
  wyrdDepth,
  wyrdRecent,
  wyrdUnlocked,
  type HeroRecord,
  type SaveData,
  type Torc,
} from '../meta';
import { HEIRLOOM_IDS, SHIRE_IDS, type HeirloomId, type ShireId } from '../sim/types';
import { generateWyrdmark, randomSeed, seedText } from '../wyrd';
// Straight from the files, not `../ui`: its index pulls in audio and input.
import { wrapText } from '../ui/kit';
import { formatScore } from '../ui/results';

/** Characters of a banner's blurb per line, beside the thumbnail (blurbs are at most 34). */
export const BLURB_WRAP = 36;
/** Characters of an heirloom's gift per line. */
export const GIFT_WRAP = 36;
export const RECORDS_PER_PAGE = 8;

export interface ShireRow {
  id: ShireId;
  name: string;
  blurb: string[];
  locked: boolean;
  /** "Earn a torc in Meadowham" for a locked shire, else ''. */
  lockText: string;
  torc: Torc;
  /** "RENOWN 1,240", or "Not yet ruled". */
  best: string;
  ruled: boolean;
}

export function shireRows(save: Readonly<SaveData>): ShireRow[] {
  return SHIRE_IDS.map((id, i) => {
    const def = SHIRES[id];
    const p = save.progress.shires[id];
    const locked = !shireUnlocked(save, id);
    const prev = SHIRE_IDS[i - 1];
    return {
      id,
      name: def.name,
      blurb: wrapText(def.blurb, BLURB_WRAP),
      locked,
      lockText: locked && prev ? `Earn a torc in ${SHIRES[prev].name}` : '',
      torc: locked ? 0 : p.torc,
      best: p.reigns > 0 ? `RENOWN ${formatScore(p.renown)}` : 'Not yet ruled',
      ruled: p.reigns > 0,
    };
  });
}

/** Banners on one page of the shire map. */
export const SHIRES_PER_PAGE = 5;
const ROMAN = ['I', 'II', 'III', 'IV'];

export interface ShirePage {
  rows: ShireRow[];
  /** 0-based, clamped into range. */
  page: number;
  pages: number;
  hasPrev: boolean;
  hasNext: boolean;
  /** "I", "II". */
  label: string;
}

/** The page the shire map opens on: the one with the newest open shire. */
export function newestShirePage(save: Readonly<SaveData>): number {
  return Math.floor(newestShire(save) / SHIRES_PER_PAGE);
}

/** Index in `SHIRE_IDS` of the last shire that is open. */
export function newestShire(save: Readonly<SaveData>): number {
  let last = 0;
  SHIRE_IDS.forEach((id, i) => {
    if (shireUnlocked(save, id)) last = i;
  });
  return last;
}

export function shirePage(save: Readonly<SaveData>, page: number): ShirePage {
  const rows = shireRows(save);
  const pages = Math.max(1, Math.ceil(rows.length / SHIRES_PER_PAGE));
  const p = Math.min(pages - 1, Math.max(0, Math.floor(page)));
  return {
    rows: rows.slice(p * SHIRES_PER_PAGE, (p + 1) * SHIRES_PER_PAGE),
    page: p,
    pages,
    hasPrev: p > 0,
    hasNext: p < pages - 1,
    label: ROMAN[p] ?? `${p + 1}`,
  };
}

/** The WYRDMARK banner under the shire list. */
export interface WyrdBanner {
  locked: boolean;
  /** "Earn a torc in Kingsburh" while locked, else ''. */
  lockText: string;
  /** The last land ruled, for the thumbnail; null shows the rune-marked "?". */
  map: readonly string[] | null;
  /** "Ashcombe 004217", or what the Wyrdmark is before any land was ruled. */
  line: string;
  /** "WYRD 3": the deepest depth opened. */
  depthText: string;
}

export function wyrdBanner(save: Readonly<SaveData>): WyrdBanner {
  const locked = !wyrdUnlocked(save);
  const last = SHIRE_IDS[SHIRE_IDS.length - 1] as ShireId;
  const recent = locked ? undefined : wyrdRecent(save)[0];
  const def = recent ? generateWyrdmark(recent.seed, recent.depth) : null;
  return {
    locked,
    lockText: locked ? `Earn a torc in ${SHIRES[last].name}` : '',
    map: def ? def.map : null,
    line: def && recent ? `${def.name} ${seedText(recent.seed)}` : 'Any six digits',
    depthText: locked ? '' : `WYRD ${wyrdDepth(save)}`,
  };
}

export interface HeirloomRow {
  id: HeirloomId;
  name: string;
  gift: string[];
  owned: boolean;
  /** Carried into the next reign. */
  taken: boolean;
  /** "TAKEN", "OWNED" (left behind) or "AT 7 TORCS". */
  status: string;
}

export interface HeirloomList {
  points: number;
  /** "7 TORC POINTS". */
  pointsText: string;
  /** How many a reign may carry. */
  slots: number;
  /** How many are taken. */
  taken: number;
  /** "TAKEN 3/4". */
  takenText: string;
  rows: HeirloomRow[];
}

export function heirloomList(save: Readonly<SaveData>): HeirloomList {
  const points = torcPoints(save);
  const owned = heirloomsOwned(save);
  const taken = heirloomsTaken(save);
  const slots = heirloomSlots(save);
  return {
    points,
    pointsText: `${points} TORC ${points === 1 ? 'POINT' : 'POINTS'}`,
    slots,
    taken: taken.length,
    takenText: `TAKEN ${taken.length}/${slots}`,
    rows: HEIRLOOM_IDS.map((id) => {
      const def = HEIRLOOMS[id];
      const has = owned.includes(id);
      const carried = taken.includes(id);
      return {
        id,
        name: def.name,
        gift: wrapText(def.desc, GIFT_WRAP),
        owned: has,
        taken: carried,
        status: carried ? 'TAKEN' : has ? 'OWNED' : `AT ${def.torcs} TORCS`,
      };
    }),
  };
}

// --- The Wyrdmark screen ----------------------------------------------------------------------

/** Recent seeds listed on the Wyrdmark screen (the save keeps `WYRD.recent`; the newest fit). */
export const WYRD_ROWS = 4;

/** What the player has dialled: a land and how deep to rule it. */
export interface WyrdDial {
  seed: number;
  depth: number;
}

function clampDepth(depth: number, deepest: number): number {
  const d = Number.isFinite(depth) ? Math.floor(depth) : 1;
  return Math.max(1, Math.min(Math.max(1, deepest), d));
}

/**
 * The dial as the screen opens: the last land ruled at the depth it was ruled, else a
 * random land (`u` is the caller's `Math.random()`) at the deepest depth opened.
 */
export function wyrdDialStart(save: Readonly<SaveData>, u: number): WyrdDial {
  const deepest = wyrdDepth(save);
  const last = wyrdRecent(save)[0];
  if (last) return { seed: last.seed, depth: clampDepth(last.depth, deepest) };
  return { seed: randomSeed(u), depth: deepest };
}

/** A digit shifts in from the right; the oldest falls off the left. */
export function wyrdType(d: WyrdDial, digit: number): WyrdDial {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) return d;
  return { seed: (d.seed * 10 + digit) % (WYRD.seedMax + 1), depth: d.depth };
}

/** The last digit falls off the right; a zero shifts in on the left. */
export function wyrdBackspace(d: WyrdDial): WyrdDial {
  return { seed: Math.floor(d.seed / 10), depth: d.depth };
}

/** The die: a fresh seed from `u` in 0..1. */
export function wyrdRoll(d: WyrdDial, u: number): WyrdDial {
  return { seed: randomSeed(u), depth: d.depth };
}

/** Depth up or down, kept within 1..the deepest opened. */
export function wyrdDeeper(d: WyrdDial, by: number, save: Readonly<SaveData>): WyrdDial {
  return { seed: d.seed, depth: clampDepth(d.depth + by, wyrdDepth(save)) };
}

/** A recent row loads its seed and its depth. */
export function wyrdLoad(save: Readonly<SaveData>, row: number): WyrdDial | null {
  const e = wyrdRecent(save)[row];
  return e && row < WYRD_ROWS
    ? { seed: e.seed, depth: clampDepth(e.depth, wyrdDepth(save)) }
    : null;
}

export interface WyrdRecentRow {
  /** "004217". */
  seed: string;
  /** "WYRD 3". */
  depth: string;
  /** "1,930". */
  renown: string;
  torc: Torc;
  /** This row is what the dial shows. */
  current: boolean;
}

/** Everything the Wyrdmark screen writes, as plain strings. */
export interface WyrdView {
  /** "004217". */
  seed: string;
  /** "WYRD 3". */
  depthText: string;
  hasShallower: boolean;
  hasDeeper: boolean;
  /** "BEST 1,930" at this depth, or "Not yet ruled". */
  best: string;
  name: string;
  /** "HRIMFANG", or '' if the land has no terror line. */
  terror: string;
  /** "7 YEARS". */
  years: string;
  goals: string[];
  map: readonly string[];
  recent: WyrdRecentRow[];
}

export function wyrdView(save: Readonly<SaveData>, dial: WyrdDial): WyrdView {
  const deepest = wyrdDepth(save);
  const depth = clampDepth(dial.depth, deepest);
  const def = generateWyrdmark(dial.seed, depth);
  const best = wyrdBest(save, depth);
  return {
    seed: seedText(dial.seed),
    depthText: `WYRD ${depth}`,
    hasShallower: depth > 1,
    hasDeeper: depth < deepest,
    best: best > 0 ? `BEST ${formatScore(best)}` : 'Not yet ruled',
    name: def.name,
    terror: terrorTitle(def) ?? '',
    years: `${def.years ?? WYRD.years} YEARS`,
    goals: def.charter.map((g) => g.text),
    map: def.map,
    recent: wyrdRecent(save)
      .slice(0, WYRD_ROWS)
      .map((e) => ({
        seed: seedText(e.seed),
        depth: `WYRD ${e.depth}`,
        renown: formatScore(e.renown),
        torc: e.torc,
        current: e.seed === dial.seed && e.depth === depth,
      })),
  };
}

export interface RecordRow {
  name: string;
  /** "7 kills". */
  kills: string;
  /** "Huscarl of Saltmere, year 4". */
  detail: string;
}

export interface RecordsPage {
  rows: RecordRow[];
  /** 0-based, clamped into range. */
  page: number;
  pages: number;
  hasPrev: boolean;
  hasNext: boolean;
  /** "2 / 4", or '' when everything fits one page. */
  label: string;
  /** Shown instead of rows when there are no records. */
  empty: string[];
}

export const NO_RECORDS: readonly string[] = ['No names yet.', 'Level a hero to three.'];

function recordRow(r: HeroRecord): RecordRow {
  const kind = r.kind.charAt(0).toUpperCase() + r.kind.slice(1);
  return {
    name: r.name,
    kills: `${r.kills} ${r.kills === 1 ? 'kill' : 'kills'}`,
    detail: `${kind} of ${r.shire === 'wyrdmark' ? 'the Wyrdmark' : SHIRES[r.shire].name}, year ${r.year}`,
  };
}

export function recordsPage(
  records: readonly HeroRecord[],
  page: number,
  perPage = RECORDS_PER_PAGE,
): RecordsPage {
  const pages = Math.max(1, Math.ceil(records.length / perPage));
  const p = Math.min(pages - 1, Math.max(0, Math.floor(page)));
  return {
    rows: records.slice(p * perPage, (p + 1) * perPage).map(recordRow),
    page: p,
    pages,
    hasPrev: p > 0,
    hasNext: p < pages - 1,
    label: pages > 1 ? `${p + 1} / ${pages}` : '',
    empty: records.length === 0 ? [...NO_RECORDS] : [],
  };
}
