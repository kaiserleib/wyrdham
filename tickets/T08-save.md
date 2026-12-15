# T08 — Save data: torcs, renown, heirlooms, records
Status: done
Wave: 1 · Depends on: T00 · Blocks: T19

## Goal
What persists between reigns, and the small API the menus and the scene use to read and write it.

## Owns
- `src/meta/**`
- `src/ui/debugSaves.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/design.md` → Scoring (Torcs), Meta progression, Menus and flow (Counsel)
- `src/meta/*` as it stands (schema normalisation pattern, `SaveStore`, `recordRun`)
- `src/content/heirlooms.ts`, `src/sim/types.ts` (`SHIRE_IDS`, `HEIRLOOM_IDS`)

## Requirements
1. Replace the placeholder `Progress`/`SaveStats` with: `progress.shires: Record<ShireId, { torc: 0|1|2|3; renown: number; reigns: number }>`, `progress.records: HeroRecord[]` (max 30, newest first; `{ name, kind: "huscarl"|"hunter", shire, kills, year }`), `progress.hints: string[]` (hint ids seen), `stats.reigns`. Bump `SAVE_VERSION`; an old or malformed save normalises to defaults field by field (keep the existing pattern and tests' spirit). Keep `Settings` as is.
2. API in `src/meta/index.ts` (keep the existing exports that scenes use, replacing `recordRun`): `recordReign(r: { shire: ShireId; victory: boolean; renown: number; goalsMet: number; goals: number; goldRenown: number; heroes: HeroRecord[] }): ReignResult` → computes the torc (bronze: victory; silver: and all goals met; gold: and renown ≥ goldRenown), keeps the best torc and renown, appends hero records, and returns `{ torc, renown, bestRenown, prevTorc, newBest, torcPoints, newHeirlooms: HeirloomId[], unlockedShire: ShireId | null }`. Keep a thin `recordRun(score)` only if something outside your paths still imports it; otherwise delete it.
3. Pure helpers: `torcFor(victory, goalsMet, goals, renown, goldRenown): 0|1|2|3`, `torcPoints(save): number` (sum of best torcs), `heirloomsOwned(save): HeirloomId[]` (by `HEIRLOOMS[id].torcs`), `shireUnlocked(save, id): boolean` (the first always; others need torc ≥ 1 in the previous one in `SHIRE_IDS` order), `hintSeen(id)`, `markHint(id)`.
4. `resetProgress()` erases torcs, renown, records, hints and stats but keeps settings (the Settings overlay's RESET uses it; if it calls `resetSave`, keep that name working with this meaning).
5. `src/ui/debugSaves.ts`: `?save=fresh` → a new player; `?save=all` → gold in every shire, all heirlooms, a few records, all hints seen.

## Tests
Schema normalisation (missing, malformed, out-of-range fields; version bump from the scaffold's v1), torc rules, best-of logic, heirloom thresholds 2/4/7/10/13, shire unlock chain, record cap of 30, reset keeps settings.

## Acceptance criteria
- [x] `recordReign` returns everything the judgement screen needs in one object
- [x] A v1 save loads without throwing and keeps its settings
- [x] `?save=all` and `?save=fresh` work
- [x] build, test, lint pass; committed

## Out of scope
The screens that show any of this (T19). Applying heirlooms in the sim (already in `createWorld`).

## Contracts touched
None.

## Contract changes
No contract file changed. Edits outside the Owns paths, each the smallest that keeps the build green now that `progress.highScore` and `stats.runs` are gone:
- `src/scenes/TitleScene.ts`: the BEST line reads `bestRenown(getSave())` instead of `progress.highScore` (two lines). T19 replaces this screen.
- `src/ui/ui.test.ts`: the "debug saves" test asserts on `stats.reigns` instead of `progress.highScore` (two lines).
- `src/ui/debugSaves.test.ts`: new, the tests for the owned `debugSaves.ts`.
- `docs/tech-stack.md`: the "Saves" rule of the road names `recordReign` and the hint functions instead of `recordRun`.

`GameScene`, `flow.ts`, `ResultsOverlay` and `tools/sections/menus.ts` are untouched: they still use `recordRun(score)` / `RunResult`, which stay as a deprecated shim (below).

## Notes
**Save shape (v2)**, in `src/meta/schema.ts`:
```ts
progress.shires: Record<ShireId, { torc: Torc /* 0|1|2|3 */; renown: number; reigns: number }>
progress.records: HeroRecord[]   // newest first, at most MAX_RECORDS (30)
progress.hints: string[]         // hint ids seen
stats.reigns: number
type HeroRecord = { name: string; kind: 'huscarl' | 'hunter'; shire: ShireId; kills: number; year: number }
```

**API** (all from `src/meta`):
- `recordReign(report: ReignReport): ReignResult`. Report: `{ shire, victory, renown, goalsMet, goals, goldRenown, heroes }`. Result: `{ torc, renown, bestRenown, prevTorc, newBest, torcPoints, newHeirlooms, unlockedShire }`. `torc` is what *this* reign earned and `prevTorc` the shire's best before it, so "a better torc than before" is `torc > prevTorc`; `bestRenown` and `torcPoints` are the values after the reign. It writes to storage at once (not on the 300 ms debounce). Call it once per reign.
- Pure, take a save: `torcFor(victory, goalsMet, goals, renown, goldRenown)`, `torcPoints(save)`, `heirloomsOwned(save)` (in `HEIRLOOM_IDS` order; pass it to `createWorld({ heirlooms })`), `shireUnlocked(save, id)`, `bestRenown(save)` (best of any shire; an addition, used by the title).
- Live save: `hintSeen(id)`, `markHint(id)` (marking twice writes nothing), `resetProgress()` (and `resetSave`, now the same function), plus the unchanged `getSave`, `getSettings`, `updateSettings`, `onSaveChange`, `loadSave`, `useMemorySave`, `flushSave`.
- Also exported: `createDefaultProgress`, `normalizeProgress`, `normalizeRecord(s)`, `MAX_RECORDS`, `RECORD_KINDS`, types `Torc`, `ShireProgress`, `HeroRecord`, `ReignReport`, `ReignResult`.

**Calls made while the user was away**
- *v1 → v2 needs no migration code.* `normalize` drops unknown fields and defaults missing ones, so a scaffold save keeps its settings and loses its `highScore`/`runs` (a score from the placeholder game means nothing here).
- *`recordRun(score)` and `RunResult` stay as a deprecated shim* because `GameScene`, `flow.ts`, `ResultsOverlay` and the gallery's menus section use them. The shim **saves nothing**: its "best" is the best renown in the save or of this session's runs. So until T19 switches `GameScene` to `recordReign`, a finished reign is not persisted and `stats.reigns` does not move. T19 should delete `recordRun`, `RunResult` and `legacyBest` once nothing imports them.
- *`resetSave` now keeps settings* (it is `resetProgress`). `SettingsOverlay` still saves and re-applies the settings around the call; that is now redundant but harmless.
- *A defeat saves renown, counts the reign and still enters its heroes in the records*; it earns no torc and opens no shire. Torc and renown are best-of separately.
- *`unlockedShire`* is the next shire only when this reign is the one that opened it. *`newHeirlooms`* can hold two (1 → 4 points).
- *With `goals: 0`* every goal counts as met, so a victory is at least silver.
- *Bad input is repaired, not thrown on:* a non-finite or negative renown is 0; a hero record with an empty name, an unknown shire or a kind other than huscarl/hunter (e.g. `fyrd`) is dropped; names are trimmed and cut at 40 characters; `year` is at least 1; hints are distinct non-empty strings (at most 64).
- *`?save=all`* hard-codes the six hint ids from T09's brief (`hint_tap`, `hint_cot`, `hint_river`, `hint_winter`, `hint_well`, `hint_bounty`) rather than importing `content/lines.ts`, which does not exist yet. If T09 names them differently, update `HINTS` in `src/ui/debugSaves.ts`.

**Verified:** build, test (317 pass), lint; `E2E_PORT=5158 npm run e2e` (6 pass); in Chromium on port 5108, `?save=fresh` and `?save=all` boot to the title with the expected save and leave `localStorage` untouched, and a stored v1 save boots without errors with its settings kept.
**Not verified:** nothing on a device; the Settings overlay's RESET was not clicked through in a browser (covered by unit tests of `resetSave` only).
