// Persistent save format. Pure data + validation; no I/O.
import { HEIRLOOM_RULES, HEIRLOOMS, REEVE_TITLES } from '../content/heirlooms';
import { WYRD } from '../content/wyrd';
import {
  HEIRLOOM_IDS,
  SHIRE_IDS,
  WYRDMARK,
  type HeirloomId,
  type RealmId,
  type ShireId,
} from '../sim/types';

/**
 * v1 was the scaffold's `{ highScore, runs }`; v2 is torcs, renown, records and hints over five
 * shires; v3 has ten shires, the heirlooms taken and the Wyrdmark's ladder.
 */
export const SAVE_VERSION = 3;

export const STICK_RADIUS_SCALE_MIN = 0.5;
export const STICK_RADIUS_SCALE_MAX = 2;

export interface Settings {
  /** Volume 0..1. */
  musicVolume: number;
  /** Volume 0..1. */
  sfxVolume: number;
  haptics: boolean;
  /** Virtual stick alpha 0..1. */
  stickOpacity: number;
  /** Multiplier on the stick's base radius. */
  stickRadiusScale: number;
}

/** 0 none, 1 bronze, 2 silver, 3 gold. Also the torc's worth in torc points. */
export type Torc = 0 | 1 | 2 | 3;

export interface ShireProgress {
  /** Best torc earned here. */
  torc: Torc;
  /** Best renown of any reign here, won or lost. */
  renown: number;
  /** Reigns finished here. */
  reigns: number;
}

export const RECORD_KINDS = ['huscarl', 'hunter'] as const;

/** A hero who reached level 3: one line in the hall of records. */
export interface HeroRecord {
  /** Name with byname. */
  name: string;
  kind: (typeof RECORD_KINDS)[number];
  shire: RealmId;
  kills: number;
  /** Year of the reign in which they reached level 3. */
  year: number;
}

export const MAX_RECORDS = 30;
const MAX_NAME = 40;
const MAX_HINTS = 64;

/** One Wyrdmark land the player has ruled: a line on the Wyrdmark screen. */
export interface WyrdSeed {
  /** 0..`WYRD.seedMax`. */
  seed: number;
  depth: number;
  /** Best renown on this seed at this depth. */
  renown: number;
  /** Best torc on this seed at this depth. */
  torc: Torc;
}

export interface WyrdProgress {
  /** Deepest depth opened, at least 1. */
  depth: number;
  /** Best renown at each depth played, keyed by the depth. */
  best: Record<string, number>;
  /** Newest first, one per seed and depth, at most `WYRD.recent`. */
  recent: WyrdSeed[];
}

export interface Progress {
  shires: Record<ShireId, ShireProgress>;
  /** The loadout a reign carries: owned heirlooms, in `HEIRLOOM_IDS` order, at most the slots. */
  heirloomsTaken: HeirloomId[];
  wyrd: WyrdProgress;
  /** Newest first, at most MAX_RECORDS. */
  records: HeroRecord[];
  /** Ids of the counsel hints already shown. */
  hints: string[];
}

export interface SaveStats {
  /** Reigns finished, in any shire. */
  reigns: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  progress: Progress;
  stats: SaveStats;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  musicVolume: 0.7,
  sfxVolume: 0.8,
  haptics: true,
  stickOpacity: 0.5,
  stickRadiusScale: 1,
});

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    progress: createDefaultProgress(),
    stats: { reigns: 0 },
  };
}

export function createDefaultProgress(): Progress {
  const shires = {} as Record<ShireId, ShireProgress>;
  for (const id of SHIRE_IDS) shires[id] = { torc: 0, renown: 0, reigns: 0 };
  return { shires, heirloomsTaken: [], wyrd: createDefaultWyrd(), records: [], hints: [] };
}

export function createDefaultWyrd(): WyrdProgress {
  return { depth: 1, best: {}, recent: [] };
}

export class SaveFormatError extends Error {}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function count(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function clamped(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function normalizeSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const d = DEFAULT_SETTINGS;
  return {
    musicVolume: clamped(s.musicVolume, d.musicVolume, 0, 1),
    sfxVolume: clamped(s.sfxVolume, d.sfxVolume, 0, 1),
    haptics: typeof s.haptics === 'boolean' ? s.haptics : d.haptics,
    stickOpacity: clamped(s.stickOpacity, d.stickOpacity, 0, 1),
    stickRadiusScale: clamped(
      s.stickRadiusScale,
      d.stickRadiusScale,
      STICK_RADIUS_SCALE_MIN,
      STICK_RADIUS_SCALE_MAX,
    ),
  };
}

function normalizeShire(v: unknown): ShireProgress {
  const s = isObj(v) ? v : {};
  return {
    torc: Math.floor(clamped(s.torc, 0, 0, 3)) as Torc,
    renown: count(s.renown, 0),
    reigns: count(s.reigns, 0),
  };
}

/** A record with a bad name, kind or shire is dropped; bad numbers are repaired. */
export function normalizeRecord(v: unknown): HeroRecord | null {
  if (!isObj(v)) return null;
  const name = typeof v.name === 'string' ? v.name.trim().slice(0, MAX_NAME) : '';
  const kind = RECORD_KINDS.find((k) => k === v.kind);
  const shire = v.shire === WYRDMARK ? WYRDMARK : SHIRE_IDS.find((id) => id === v.shire);
  if (!name || !kind || !shire) return null;
  return { name, kind, shire, kills: count(v.kills, 0), year: Math.max(1, count(v.year, 1)) };
}

/** Keeps the valid records, in order, up to the cap. */
export function normalizeRecords(v: unknown): HeroRecord[] {
  const out: HeroRecord[] = [];
  if (!Array.isArray(v)) return out;
  for (const raw of v) {
    if (out.length >= MAX_RECORDS) break;
    const rec = normalizeRecord(raw);
    if (rec) out.push(rec);
  }
  return out;
}

function normalizeHints(v: unknown): string[] {
  const out: string[] = [];
  if (!Array.isArray(v)) return out;
  for (const id of v) {
    if (out.length >= MAX_HINTS) break;
    if (typeof id === 'string' && id && id.length <= MAX_NAME && !out.includes(id)) out.push(id);
  }
  return out;
}

function sumTorcs(shires: Readonly<Record<ShireId, ShireProgress>>): number {
  let n = 0;
  for (const id of SHIRE_IDS) n += shires[id].torc;
  return n;
}

/** Heirlooms a reign may carry at this many torc points. */
export function slotsAt(points: number): number {
  let n: number = HEIRLOOM_RULES.slots;
  for (const at of HEIRLOOM_RULES.moreSlotsAt) if (points >= at) n++;
  return n;
}

function ownedAt(points: number): HeirloomId[] {
  return HEIRLOOM_IDS.filter((id) => points >= HEIRLOOMS[id].torcs);
}

/**
 * Keeps the owned ids, once each, up to the slots, in `HEIRLOOM_IDS` order. Anything that is
 * not a list (a v2 save has none) becomes the first owned heirlooms that fit.
 */
export function normalizeTaken(v: unknown, points: number): HeirloomId[] {
  const owned = ownedAt(points);
  const slots = slotsAt(points);
  if (!Array.isArray(v)) return owned.slice(0, slots);
  const kept: HeirloomId[] = [];
  for (const raw of v) {
    if (kept.length >= slots) break;
    const id = owned.find((o) => o === raw);
    if (id && !kept.includes(id)) kept.push(id);
  }
  return owned.filter((id) => kept.includes(id));
}

function normalizeWyrdSeed(v: unknown, deepest: number): WyrdSeed | null {
  if (!isObj(v)) return null;
  const { seed, depth } = v;
  if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > WYRD.seedMax)
    return null;
  if (typeof depth !== 'number' || !Number.isInteger(depth) || depth < 1 || depth > deepest)
    return null;
  return {
    seed,
    depth,
    renown: count(v.renown, 0),
    torc: Math.floor(clamped(v.torc, 0, 0, 3)) as Torc,
  };
}

/** Depth at least 1; bests only for depths that are open; recent seeds valid, distinct and capped. */
export function normalizeWyrd(v: unknown): WyrdProgress {
  const from = isObj(v) ? v : {};
  const depth = Math.max(1, count(from.depth, 1));
  const best: Record<string, number> = {};
  if (isObj(from.best)) {
    for (const key of Object.keys(from.best)) {
      const d = Number(key);
      const renown = from.best[key];
      if (!Number.isInteger(d) || d < 1 || d > depth || String(d) !== key) continue;
      if (typeof renown !== 'number' || !Number.isFinite(renown) || renown < 0) continue;
      best[key] = Math.floor(renown);
    }
  }
  const recent: WyrdSeed[] = [];
  if (Array.isArray(from.recent)) {
    for (const raw of from.recent) {
      if (recent.length >= WYRD.recent) break;
      const e = normalizeWyrdSeed(raw, depth);
      if (e && !recent.some((o) => o.seed === e.seed && o.depth === e.depth)) recent.push(e);
    }
  }
  return { depth, best, recent };
}

/**
 * `migrateTaken`: the save is older than the loadout, so whatever sits in `heirloomsTaken`
 * is ignored and the first owned heirlooms are taken.
 */
export function normalizeProgress(v: unknown, migrateTaken = false): Progress {
  const p = isObj(v) ? v : {};
  const from = isObj(p.shires) ? p.shires : {};
  const shires = {} as Record<ShireId, ShireProgress>;
  for (const id of SHIRE_IDS) shires[id] = normalizeShire(from[id]);
  return {
    shires,
    heirloomsTaken: normalizeTaken(migrateTaken ? undefined : p.heirloomsTaken, sumTorcs(shires)),
    wyrd: normalizeWyrd(p.wyrd),
    records: normalizeRecords(p.records),
    hints: normalizeHints(p.hints),
  };
}

/**
 * Coerces any object into a valid SaveData: bad fields defaulted, unknown fields dropped.
 * That is also every migration. v1: its settings carry over and its score is dropped.
 * v2: everything carries over, the five new shires start empty, the Wyrdmark starts at
 * depth 1 and the loadout is the first owned heirlooms that fit the slots.
 */
export function normalize(raw: unknown): SaveData {
  const r = isObj(raw) ? raw : {};
  const stats = isObj(r.stats) ? r.stats : {};
  const old = typeof r.version === 'number' && r.version < 3;
  return {
    version: SAVE_VERSION,
    settings: normalizeSettings(r.settings),
    progress: normalizeProgress(r.progress, old),
    stats: { reigns: count(stats.reigns, 0) },
  };
}

/**
 * Parses a stored blob. Throws SaveFormatError on invalid JSON or a non-object;
 * the caller treats that as corruption. Anything else is repaired field by field.
 */
export function parseSave(json: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SaveFormatError(`Invalid JSON: ${(e as Error).message}`);
  }
  if (!isObj(raw)) throw new SaveFormatError('Not a save object');
  if (typeof raw.version === 'number' && raw.version > SAVE_VERSION) {
    // A newer build wrote this; keep what we understand rather than wiping progress.
    console.warn(`Save version ${raw.version} read by a v${SAVE_VERSION} build`);
  }
  return normalize(raw);
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

/** Bronze: the hall stands. Silver: and every charter goal is met. Gold: and renown ≥ `goldRenown`. */
export function torcFor(
  victory: boolean,
  goalsMet: number,
  goals: number,
  renown: number,
  goldRenown: number,
): Torc {
  if (!victory) return 0;
  if (goalsMet < goals) return 1;
  return renown >= goldRenown ? 3 : 2;
}

/** Total torc points: the sum of the best torc in every scripted shire (the Wyrdmark gives none). */
export function torcPoints(save: Readonly<SaveData>): number {
  return sumTorcs(save.progress.shires);
}

/** Heirlooms unlocked by the save's torc points, in `HEIRLOOM_IDS` order. */
export function heirloomsOwned(save: Readonly<SaveData>): HeirloomId[] {
  return ownedAt(torcPoints(save));
}

/** How many heirlooms a reign may carry: 3, and one more at each of `HEIRLOOM_RULES.moreSlotsAt`. */
export function heirloomSlots(save: Readonly<SaveData>): number {
  return slotsAt(torcPoints(save));
}

/** The loadout: the heirlooms the next reign carries, in `HEIRLOOM_IDS` order. */
export function heirloomsTaken(save: Readonly<SaveData>): HeirloomId[] {
  return normalizeTaken(save.progress.heirloomsTaken, torcPoints(save));
}

/** The reeve's rank by torc points; past the last rank, the deepest Wyrdmark depth opened. */
export function reeveTitle(save: Readonly<SaveData>): string {
  const points = torcPoints(save);
  let name = '';
  for (const t of REEVE_TITLES) if (points >= t.torcs) name = t.name;
  const top = REEVE_TITLES[REEVE_TITLES.length - 1]!;
  const depth = save.progress.wyrd.depth;
  return points >= top.torcs && depth > 1 ? `${name}, Wyrd ${depth}` : name;
}

/** The Wyrdmark opens with a torc in the last scripted shire. */
export function wyrdUnlocked(save: Readonly<SaveData>): boolean {
  const last = SHIRE_IDS[SHIRE_IDS.length - 1]!;
  return save.progress.shires[last].torc >= 1;
}

/** Deepest Wyrdmark depth opened (1 from the start). */
export function wyrdDepth(save: Readonly<SaveData>): number {
  return save.progress.wyrd.depth;
}

/** The last seeds ruled in the Wyrdmark, newest first. */
export function wyrdRecent(save: Readonly<SaveData>): readonly WyrdSeed[] {
  return save.progress.wyrd.recent;
}

/** Best renown of any Wyrdmark reign at this depth (0 if never played). */
export function wyrdBest(save: Readonly<SaveData>, depth: number): number {
  return save.progress.wyrd.best[String(depth)] ?? 0;
}

/** The first shire is always open; each other needs a torc in the one before it. */
export function shireUnlocked(save: Readonly<SaveData>, id: ShireId): boolean {
  const prev = SHIRE_IDS[SHIRE_IDS.indexOf(id) - 1];
  return prev === undefined || save.progress.shires[prev].torc >= 1;
}

/** Best renown of any reign in any shire. */
export function bestRenown(save: Readonly<SaveData>): number {
  let n = 0;
  for (const id of SHIRE_IDS) n = Math.max(n, save.progress.shires[id].renown);
  return n;
}
