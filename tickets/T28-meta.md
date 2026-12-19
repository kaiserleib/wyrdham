# T28 — Meta: save v3, ten heirlooms, slots, titles, the Wyrdmark ladder
Status: todo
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
- [ ] Save v3 with a migration test from a real v2 blob
- [ ] Loadout API with slots; reigns get the taken heirlooms, not all owned
- [ ] Wyrdmark progress recorded
- [ ] Linden and Harp work; five icons drawn
- [ ] Wave-0 skips in meta and debug saves removed
- [ ] `docs/design.md` "Meta progression" updated
- [ ] build, test, lint pass; committed

## Out of scope
The screens (T29): the Heirlooms loadout screen, the Wyrdmark screen, the title's rank line, results lines.

## Contracts touched
`HEIRLOOM_IDS`, `Perks`, `ReignReport`, `ReignResult`, `HeroRecord.shire` (`RealmId` already).

## Contract changes

## Notes
