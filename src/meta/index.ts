// App-wide save API. Boot calls `loadSave()` once; everything else is synchronous.
// Until then (and in tests) the save lives in memory, so reads and writes never throw.
import { platform } from '../platform';
import { MemoryStorage } from '../platform/web/storage';
import { SaveStore } from './save';
import { SHIRE_IDS, type HeirloomId, type ShireId } from '../sim/types';
import {
  bestRenown,
  createDefaultSave,
  heirloomsOwned,
  MAX_RECORDS,
  normalize,
  normalizeRecords,
  normalizeSettings,
  shireUnlocked,
  torcFor,
  torcPoints,
  type HeroRecord,
  type SaveData,
  type Settings,
  type Torc,
} from './schema';

export * from './schema';
export { CORRUPT_BACKUP_KEY, SAVE_DEBOUNCE_MS, SAVE_KEY, SaveStore } from './save';
export type { SaveStoreOptions } from './save';

export interface ReignReport {
  shire: ShireId;
  /** The hall stood at the last Yule. */
  victory: boolean;
  renown: number;
  goalsMet: number;
  goals: number;
  /** The shire's `goldRenown`. */
  goldRenown: number;
  /** Heroes who reached level 3 this reign. */
  heroes: readonly HeroRecord[];
}

/** Everything the judgement screen shows about what a reign earned. */
export interface ReignResult {
  /** The torc this reign earned (0 on a defeat). */
  torc: Torc;
  /** This reign's renown. */
  renown: number;
  /** Best renown in this shire, after this reign. */
  bestRenown: number;
  /** Best torc in this shire before this reign. */
  prevTorc: Torc;
  /** This reign beat the shire's best renown. */
  newBest: boolean;
  /** Total torc points after this reign. */
  torcPoints: number;
  /** Heirlooms this reign unlocked. */
  newHeirlooms: HeirloomId[];
  /** The shire this reign opened, if any. */
  unlockedShire: ShireId | null;
}

/** @deprecated The scaffold's result shape; goes with `recordRun`. */
export interface RunResult {
  score: number;
  /** Best score after this run. */
  best: number;
  /** Best score before it. */
  prevBest: number;
  newBest: boolean;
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

/**
 * Records a finished reign and stores it right away (a closed tab mustn't lose it): counts it,
 * keeps the shire's best torc and renown, and adds its heroes to the front of the records.
 * A defeat saves renown but no torc.
 */
export function recordReign(r: ReignReport): ReignResult {
  const s = store.data;
  const before = s.progress.shires[r.shire];
  const renown = Number.isFinite(r.renown) ? Math.max(0, Math.floor(r.renown)) : 0;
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
  store.set(saved);
  void store.saveNow();

  return {
    torc,
    renown,
    bestRenown: after.renown,
    prevTorc: before.torc,
    newBest: renown > before.renown,
    torcPoints: torcPoints(saved),
    newHeirlooms: heirloomsOwned(saved).filter((id) => !ownedBefore.includes(id)),
    unlockedShire: next !== undefined && nextWasLocked && torc >= 1 ? next : null,
  };
}

/** Best score `recordRun` has seen this session, on top of what the save holds. */
let legacyBest = 0;

/**
 * @deprecated Scaffold shim so `GameScene` builds until T19 calls `recordReign`. It saves
 * nothing: "best" is the best renown in the save, or of this session's runs.
 */
export function recordRun(score: number): RunResult {
  const n = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const prevBest = Math.max(legacyBest, bestRenown(store.data));
  legacyBest = Math.max(prevBest, n);
  return { score: n, best: legacyBest, prevBest, newBest: n > prevBest };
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
  legacyBest = 0;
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
  legacyBest = 0;
  swap(new SaveStore(new MemoryStorage()));
}
