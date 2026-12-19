// App-wide save API. Boot calls `loadSave()` once; everything else is synchronous.
// Until then (and in tests) the save lives in memory, so reads and writes never throw.
import { platform } from '../platform';
import { MemoryStorage } from '../platform/web/storage';
import { SaveStore } from './save';
import { WYRD } from '../content/wyrd';
import { SHIRE_IDS, WYRDMARK, type HeirloomId, type RealmId, type ShireId } from '../sim/types';
import {
  createDefaultSave,
  heirloomSlots,
  heirloomsOwned,
  heirloomsTaken,
  MAX_RECORDS,
  normalize,
  normalizeRecords,
  normalizeSettings,
  normalizeTaken,
  shireUnlocked,
  torcFor,
  torcPoints,
  type HeroRecord,
  type SaveData,
  type Settings,
  type Torc,
  type WyrdProgress,
  type WyrdSeed,
} from './schema';

export * from './schema';
export { CORRUPT_BACKUP_KEY, SAVE_DEBOUNCE_MS, SAVE_KEY, SaveStore } from './save';
export type { SaveStoreOptions } from './save';

export interface ReignReport {
  shire: RealmId;
  /** The hall stood at the last Yule. */
  victory: boolean;
  renown: number;
  goalsMet: number;
  goals: number;
  /** The shire's `goldRenown`. */
  goldRenown: number;
  /** Heroes who reached level 3 this reign. */
  heroes: readonly HeroRecord[];
  /** The Wyrdmark only: the land's six-digit seed (default 0). */
  seed?: number;
  /** The Wyrdmark only: the depth played (default 1; never deeper than the deepest opened). */
  depth?: number;
}

/** Everything the judgement screen shows about what a reign earned. */
export interface ReignResult {
  /** The torc this reign earned (0 on a defeat). */
  torc: Torc;
  /** This reign's renown. */
  renown: number;
  /** Best renown in this shire (in the Wyrdmark: at this depth), after this reign. */
  bestRenown: number;
  /** Best torc in this shire (in the Wyrdmark: on this seed at this depth) before this reign. */
  prevTorc: Torc;
  /** This reign beat the shire's (the depth's) best renown. */
  newBest: boolean;
  /** Total torc points after this reign. */
  torcPoints: number;
  /** Heirlooms this reign unlocked. */
  newHeirlooms: HeirloomId[];
  /** The shire this reign opened, if any. */
  unlockedShire: ShireId | null;
  /** The Wyrdmark depth this reign opened, if any. */
  unlockedDepth: number | null;
}

const listeners = new Set<(save: SaveData) => void>();
let store = attach(new SaveStore(new MemoryStorage()));
/** Set by `useMemorySave`: `loadSave` then leaves platform storage alone. */
let memoryMode = false;

function attach(next: SaveStore): SaveStore {
  next.onChange((save) => {
    for (const cb of listeners) cb(save);
  });
  return next;
}

function swap(next: SaveStore): void {
  store.dispose();
  store = attach(next);
}

/**
 * Reads the save from `platform.storage` and flushes pending writes on
 * `platform.lifecycle.onPause`. Call once at boot, after the platform is selected.
 * Changes made before this resolves are replaced by what was stored.
 */
export async function loadSave(): Promise<void> {
  if (memoryMode) {
    // Still "fires on load", so boot code behaves the same in both modes.
    for (const cb of listeners) cb(store.data);
    return;
  }
  const next = new SaveStore(platform.storage);
  swap(next);
  next.bindLifecycle(platform.lifecycle);
  await next.load();
}

/**
 * Switches to a throwaway in-memory save (tests, `?save=fresh`-style flags), starting from
 * `save` or defaults. Nothing touches platform storage afterwards, even if `loadSave` is called.
 * Listeners stay subscribed and are notified.
 */
export function useMemorySave(save?: SaveData): void {
  memoryMode = true;
  const initial = save ? normalize(save) : createDefaultSave();
  swap(new SaveStore(new MemoryStorage(), {}, initial));
  for (const cb of listeners) cb(initial);
}

/** Current save; defaults before `loadSave` resolves. Treat as immutable: every change makes a new object. */
export function getSave(): Readonly<SaveData> {
  return store.data;
}

export function getSettings(): Readonly<Settings> {
  return store.data.settings;
}

/** Merges `patch` into settings; out-of-range or malformed values are repaired. */
export function updateSettings(patch: Partial<Settings>): Readonly<Settings> {
  const s = store.data;
  store.set({ ...s, settings: normalizeSettings({ ...s.settings, ...patch }) });
  return store.data.settings;
}

function cleanRenown(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

/**
 * Records a finished reign and stores it right away (a closed tab mustn't lose it): counts it,
 * keeps the shire's best torc and renown, and adds its heroes to the front of the records.
 * A defeat saves renown but no torc. A heirloom this reign unlocked is taken if a slot is free.
 * A Wyrdmark reign (`shire: 'wyrdmark'`, with `seed` and `depth`) goes on the ladder instead.
 */
export function recordReign(r: ReignReport): ReignResult {
  if (r.shire === WYRDMARK) return recordWyrd(r);
  const s = store.data;
  const before = s.progress.shires[r.shire];
  const renown = cleanRenown(r.renown);
  const torc = torcFor(r.victory, r.goalsMet, r.goals, renown, r.goldRenown);
  const ownedBefore = heirloomsOwned(s);
  const next = SHIRE_IDS[SHIRE_IDS.indexOf(r.shire) + 1];
  const nextWasLocked = next !== undefined && !shireUnlocked(s, next);

  const after = {
    torc: Math.max(before.torc, torc) as Torc,
    renown: Math.max(before.renown, renown),
    reigns: before.reigns + 1,
  };
  const records = [...normalizeRecords(r.heroes), ...s.progress.records].slice(0, MAX_RECORDS);
  const saved: SaveData = {
    ...s,
    progress: { ...s.progress, shires: { ...s.progress.shires, [r.shire]: after }, records },
    stats: { reigns: s.stats.reigns + 1 },
  };
  const newHeirlooms = heirloomsOwned(saved).filter((id) => !ownedBefore.includes(id));
  // Appended, so when the slots run out it is the new ones that wait, not the player's choices.
  saved.progress.heirloomsTaken = normalizeTaken(
    [...s.progress.heirloomsTaken, ...newHeirlooms],
    torcPoints(saved),
  );
  store.set(saved);
  void store.saveNow();

  return {
    torc,
    renown,
    bestRenown: after.renown,
    prevTorc: before.torc,
    newBest: renown > before.renown,
    torcPoints: torcPoints(saved),
    newHeirlooms,
    unlockedShire: next !== undefined && nextWasLocked && torc >= 1 ? next : null,
    unlockedDepth: null,
  };
}

/** The ladder: silver or better at the deepest depth opens the next; no torc points. */
function recordWyrd(r: ReignReport): ReignResult {
  const s = store.data;
  const wyrd = s.progress.wyrd;
  const renown = cleanRenown(r.renown);
  const torc = torcFor(r.victory, r.goalsMet, r.goals, renown, r.goldRenown);
  const seed = Math.min(WYRD.seedMax, cleanRenown(r.seed ?? 0));
  const depth = Math.min(wyrd.depth, Math.max(1, cleanRenown(r.depth ?? 1)));
  const key = String(depth);
  const bestBefore = wyrd.best[key] ?? 0;
  const same = wyrd.recent.find((e) => e.seed === seed && e.depth === depth);
  const entry: WyrdSeed = {
    seed,
    depth,
    renown: Math.max(same?.renown ?? 0, renown),
    torc: Math.max(same?.torc ?? 0, torc) as Torc,
  };
  const opens = torc >= 2 && depth === wyrd.depth;
  const after: WyrdProgress = {
    depth: opens ? depth + 1 : wyrd.depth,
    best: { ...wyrd.best, [key]: Math.max(bestBefore, renown) },
    recent: [entry, ...wyrd.recent.filter((e) => e !== same)].slice(0, WYRD.recent),
  };
  const records = [...normalizeRecords(r.heroes), ...s.progress.records].slice(0, MAX_RECORDS);
  store.set({
    ...s,
    progress: { ...s.progress, wyrd: after, records },
    stats: { reigns: s.stats.reigns + 1 },
  });
  void store.saveNow();

  return {
    torc,
    renown,
    bestRenown: Math.max(bestBefore, renown),
    prevTorc: same?.torc ?? 0,
    newBest: renown > bestBefore,
    torcPoints: torcPoints(s),
    newHeirlooms: [],
    unlockedShire: null,
    unlockedDepth: opens ? depth + 1 : null,
  };
}

/**
 * Takes an owned heirloom into the loadout, or leaves it behind if it is already taken.
 * Returns whether anything changed: false for a heirloom not yet owned or a full loadout.
 */
export function toggleHeirloom(id: HeirloomId): boolean {
  const s = store.data;
  const taken = heirloomsTaken(s);
  let next: HeirloomId[];
  if (taken.includes(id)) next = taken.filter((t) => t !== id);
  else if (heirloomsOwned(s).includes(id) && taken.length < heirloomSlots(s)) next = [...taken, id];
  else return false;
  store.set({
    ...s,
    progress: { ...s.progress, heirloomsTaken: normalizeTaken(next, torcPoints(s)) },
  });
  return true;
}

/** Whether a counsel hint has been shown before. */
export function hintSeen(id: string): boolean {
  return store.data.progress.hints.includes(id);
}

/** Remembers that a counsel hint was shown. Marking it twice writes nothing. */
export function markHint(id: string): void {
  if (!id || hintSeen(id)) return;
  const s = store.data;
  store.set(normalize({ ...s, progress: { ...s.progress, hints: [...s.progress.hints, id] } }));
}

/** Fires on load and on every change, and survives `loadSave` / `useMemorySave`. Returns an unsubscribe function. */
export function onSaveChange(fn: (save: Readonly<SaveData>) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Erases torcs, renown, records, hints and stats, and stores that right away. Settings stay. */
export function resetProgress(): Promise<void> {
  store.set({ ...createDefaultSave(), settings: store.data.settings });
  return store.saveNow();
}

/** The Settings overlay's RESET: the same as `resetProgress`. */
export const resetSave = resetProgress;

/** Writes any pending change now. Resolves once stored. */
export function flushSave(): Promise<void> {
  return store.flush();
}

/** Test helper: back to the pre-boot state, with no listeners. */
export function resetSaveForTests(): void {
  listeners.clear();
  memoryMode = false;
  swap(new SaveStore(new MemoryStorage()));
}
