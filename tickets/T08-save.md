# T08 — Save data: torcs, renown, heirlooms, records
Status: todo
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
- [ ] `recordReign` returns everything the judgement screen needs in one object
- [ ] A v1 save loads without throwing and keeps its settings
- [ ] `?save=all` and `?save=fresh` work
- [ ] build, test, lint pass; committed

## Out of scope
The screens that show any of this (T19). Applying heirlooms in the sim (already in `createWorld`).

## Contracts touched
None.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
