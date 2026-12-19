# T28 — Meta: save v3, ten heirlooms, slots, titles, the Wyrdmark ladder
Status: done
Wave: 5 · Depends on: T00b · Blocks: T29, T30

## Goal
The save holds everything 1.1 needs and migrates every v2 save without losing a torc. Ten heirlooms with a limited loadout, the two new heirloom effects not yet wired, the reeve's titles, and the Wyrdmark's progress.

## Owns
`src/meta/**`, `src/content/heirlooms.ts`, `src/ui/debugSaves.ts` (+ test), the heirloom icons in `src/art/icons.sprites.ts` (the `icon_heirloom_*` block only) and `UNDRAWN_HEIRLOOMS` in `src/art/icons.test.ts`, Linden Shields in `src/sim/combat.ts` `damageBuilding`, the Scop's Harp in `src/game/folk/index.ts` (one line in arrivals; T23 also edits that file for the tithe), the boot wiring that passes the loadout to a reign (`src/scenes/flow.ts` or wherever `heirloomsOwned` is passed into `createWorld` today: change it to the taken heirlooms; a one-line edit, T29 owns the rest of scenes).

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "Meta progression, 1.1", "Save v3", "The Wyrdmark" (depth rules), "Meta progression"; `src/meta/schema.ts`, `src/meta/index.ts` and their tests (the v1 → v2 migration is the pattern); `docs/art-direction.md` (icons: 15×15, the heirloom style already used).

## Requirements
1. `SAVE_VERSION` 3. Shape per the design: `progress.shires` over all ten `SHIRE_IDS`; `progress.heirloomsTaken: HeirloomId[]`; `progress.wyrd = { depth, best: Record<string, number>, recent: { seed, depth, renown, torc }[] }`. Normalization repairs every field (bad ids dropped, taken ⊆ owned, taken ≤ slots, depth ≥ 1, recent ≤ `WYRD.recent`, seeds 0..`WYRD.seedMax`).
2. Migration v2 → v3 with a test on a real v2 blob (write one by hand from the v2 schema): torcs, renown, reigns, records, hints, settings all carry; new shires empty; `heirloomsTaken` = the first `heirloomSlots` owned (in `HEIRLOOM_IDS` order); wyrd at depth 1. A v1 blob still loads.
3. API: `heirloomSlots(save)` (3, +1 at each of `HEIRLOOM_RULES.moreSlotsAt` torc points), `heirloomsTaken(save)`, `toggleHeirloom(id): boolean` (refuses an unowned one or a full loadout), `reeveTitle(save): string` (design table; past Bretwalda with a Wyrdmark depth > 1, "Bretwalda, Wyrd N"), `wyrdUnlocked(save)` (bronze in Kingsburh), `wyrdDepth(save)`, `wyrdRecent(save)`.
4. `recordReign` for the Wyrdmark (replace the wave-0 placeholder): needs the seed and depth (extend `ReignReport` with optional `seed?: number; depth?: number`); a silver torc or better at depth d opens d + 1; keeps best renown per depth; puts the seed at the front of `recent` (one entry per seed+depth, newest first, capped); torcs earned there don't count as torc points; reports `unlockedDepth: number | null` in `ReignResult`. Scripted shires as before, plus: a newly unlocked heirloom is taken if a slot is free.
5. Heirlooms: unlock thresholds 2, 4, 7, 10, 13, 16, 19, 22, 25, 28 (already in content; check). Linden Shields: `damageBuilding` × `HEIRLOOM_RULES.lindenMul` with `w.perks.linden`. Scop's Harp: newcomers' wait (`arriveDays` and `eagerDays`) minus `harpDays`, never below 1. The Ledger is T24's; Moot-Horn and Crown are done.
6. Five 15×15 icons (`icon_heirloom_ledger`, `_moothorn`, `_linden`, `_harp`, `_crown`) in the existing heirloom style; empty `UNDRAWN_HEIRLOOMS`; the gallery shows them.
7. Debug saves (`?save=`): `fresh`, `all` (gold in all ten shires, every heirloom owned, five taken, Wyrdmark depth 4 with a few recent seeds), and keep any others that exist, updated.
8. Un-skip and rewrite the wave-0 skipped tests in `src/meta/**` and `src/ui/debugSaves.test.ts` for ten shires and ten heirlooms.

## Tests
Normalization and migration (v1, v2, a newer version), slots, toggling, titles, the Wyrdmark record (depth unlock, best, recent, no torc points), new heirloom unlock auto-take, Linden and Harp effects.

## Acceptance criteria
- [x] Save v3 with a migration test from a real v2 blob
- [x] Loadout API with slots; reigns get the taken heirlooms, not all owned
- [x] Wyrdmark progress recorded
- [x] Linden and Harp work; five icons drawn
- [x] Wave-0 skips in meta and debug saves removed
- [x] `docs/design.md` "Meta progression" updated
- [x] build, test, lint pass; committed

## Out of scope
The screens (T29): the Heirlooms loadout screen, the Wyrdmark screen, the title's rank line, results lines.

## Contracts touched
`HEIRLOOM_IDS`, `Perks`, `ReignReport`, `ReignResult`, `HeroRecord.shire` (`RealmId` already).

## Contract changes
All additive except where said.
- `src/meta` `ReignReport`: optional `seed?: number`, `depth?: number` (the Wyrdmark only).
- `src/meta` `ReignResult`: new **required** `unlockedDepth: number | null`. Two hand-built results outside my paths needed one line each to compile: `src/scenes/models.test.ts` and `tools/sections/menus.ts` (`unlockedDepth: null`).
- `src/meta` `Progress`: `heirloomsTaken: HeirloomId[]`, `wyrd: WyrdProgress`; new types `WyrdProgress`, `WyrdSeed`. `SAVE_VERSION` 3.
- `src/content/heirlooms.ts`: new `REEVE_TITLES` (the title table is a tunable, and this is the content file the ticket owns).
- `src/sim/combat.ts`: imports `HEIRLOOM_RULES` (one line outside `damageBuilding`).
- `src/scenes/GameScene.ts`: `createGame({ heirlooms: heirloomsTaken(getSave()) })` instead of `heirloomsOwned` (the import and the call).
- `docs/art-direction.md`: "five heirlooms" → "ten heirlooms" in the icon table.
- Not changed, but now stale: the comment on `WorldOptions.heirlooms` in `src/sim/world.ts` ("Heirlooms the player has unlocked") should read "taken"; `README.md` still says "five heirlooms". Left for the coordinator (contract file / wave 7 docs).

## Notes

### API for T29 (all from `src/meta`)
- `heirloomsOwned(save)`: unlocked by torc points (unchanged). `heirloomSlots(save)`: 3, 4 from 15 points, 5 from 25. `heirloomsTaken(save)`: the loadout, in `HEIRLOOM_IDS` order (safe on a hand-edited save: it re-normalizes).
- `toggleHeirloom(id): boolean`: takes an owned heirloom or leaves a taken one; `false` (and no write) for an unowned heirloom or a full loadout. The write is debounced like settings. The Heirlooms screen can show "n / slots" from `heirloomsTaken(save).length` and `heirloomSlots(save)`.
- `reeveTitle(save)`: "Reeve" … "Bretwalda", or "Bretwalda, Wyrd N" at 30 points with depth > 1. Table: `REEVE_TITLES` in `content/heirlooms.ts`. All drawable in the UI font (tested).
- `wyrdUnlocked(save)` (a torc in Kingsburh), `wyrdDepth(save)` (deepest opened, ≥ 1), `wyrdRecent(save)` (`WyrdSeed[]`: `{ seed, depth, renown, torc }`, newest first, ≤ `WYRD.recent`), `wyrdBest(save, depth)` (best renown at a depth, 0 if never played; an extra the ticket didn't ask for, for the depth picker).
- `recordReign({ shire: 'wyrdmark', seed, depth, ... })`: `seed` is the **number** (0..999999), not the world's seed string. Returns `unlockedDepth` (d + 1 when a silver or gold at the deepest opened depth opened the next, else `null`), `bestRenown` and `newBest` for that depth, `prevTorc` = the best torc on that seed and depth before, `torcPoints` unchanged, no heirlooms or shire. The reign is counted in `stats.reigns` and its level-3 heroes go to the hall of records with `shire: 'wyrdmark'`.
- `GameScene` does not pass `seed`/`depth` to `reignReport` yet (T29 owns scenes): until it does, a Wyrdmark reign is recorded as seed 0, depth 1.

### Calls made
- **The loadout is stored in `HEIRLOOM_IDS` order**, not in the order tapped, so two saves with the same loadout are equal and the screen's rows don't depend on history.
- **An empty loadout is a choice.** A v3 save with `heirloomsTaken: []` stays empty; only a save older than v3, or a field that is not a list at all, gets the "first owned that fit" default. A v2 save's stray `heirloomsTaken` is ignored.
- **Migration takes `heirloomSlots` heirlooms, not always three** (the ticket's wording; the design's Save v3 paragraph says "the first three"): a v2 save with all 15 points has four slots and takes four.
- **Auto-take never evicts.** New heirlooms are appended after the player's choices before the cap, so with no free slot the new one waits. When a reign opens a slot and a heirloom together (15 → anvil, 25+ → harp), the new one takes the new slot.
- **Depth unlock needs the deepest depth**: silver at depth 1 when depth 3 is open opens nothing. A report with a depth deeper than is open is recorded at the deepest open depth rather than dropped.
- **`wyrd.best` keeps only depths 1..depth**; `recent` entries with a seed out of range or a depth not yet open are dropped, duplicates of a seed + depth keep the first.
- **Replaying a seed + depth** moves its line to the front and keeps its best renown and best torc (the screen lists seeds "with their best renown").
- **Linden** scales the harm in `damageBuilding` only (the `buildingDamaged` event carries the resulting hp as before). **Harp**: with `eagerDays` 2 and `harpDays` 1 an eager town gains a head every day.
- **Debug `all`**: renown 1240 + 90 per shire (Meadowham stays 1,240, which a T29-owned test reads), loadout oldsword, writ, moothorn, linden, crown, Wyrdmark depth 4 with five recent lines, title "Bretwalda, Wyrd 4". The six hint ids stay until T25 retires hints.
- Linden and Harp tests live in `src/meta/heirlooms.test.ts` (my path) rather than in the combat and folk test files other tickets edit.

### Not verified / left
- `npm run e2e` (E2E_PORT=5178): 14 passed, 4 failed (2 tests × 2 devices), 12 skipped. Both failing tests assert 1.0's five shires and five heirloom rows (`smoke.spec.ts:44` "the other four locked", `:232` `rows toHaveLength(5)`): ten have existed since T00b; e2e is wave 7's.
- The Heirlooms screen still shows OWNED for all ten and has no take/leave (T29). The new icons were checked by eye in the gallery's "Dooms, heirlooms" row only.
- The Ledger's effect is T24's; nothing here reads `perks.ledger`.
- Bot hashes were not re-probed: `linden` and `harp` are off unless taken, and no bot run carries heirlooms that I know of; the full test suite (including the sim hash tests that are not skipped) passes.
