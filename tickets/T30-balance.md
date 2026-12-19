# T30 — Bots and balance for 1.1
Status: todo
Wave: 6 · Depends on: T23, T24, T25, T26, T27, T28 (merged) · Blocks: integration

## Goal
The bots play 1.1 the way a person would (they swear oaths, work the errands, mind the factions), every shire and the Wyrdmark meet their difficulty targets, `goldRenown` is set from the expert bot, and the playthrough tests assert it all again.

## Owns
`src/game/bots/**`, `tests/sim/**`, the numbers in `src/content/**` (balance only: say every change in the table), `tickets/T30-BALANCE.md` (new), `docs/design.md` → "Difficulty targets", "Dev moments", and the balance numbers quoted in the 1.1 section.

## Read first
`tickets/WAVE5-NOTES.md`, `tickets/WAVE6-NOTES.md`; `docs/design.md` → "Version 1.1" (all), "Difficulty targets"; `tickets/T20-BALANCE.md` (how 1.0 was balanced, the knife edges, and what a bot can't see); `src/game/bots/`; `tests/sim/`.

## Requirements
1. Bots: answer the oath sitting (novice: none or a random one; typical: the offer it can most likely keep, judged from the town's rate of growth; expert: the best renown it can keep, and it plans for it), respect `w.offered` (already), build toward the active errand when cheap (typical and expert), keep factions out of bane and push one or two toward boon when it costs little (typical and expert use `wantsNow`). The idle bot still does nothing.
2. The table: extend `tests/sim/table.ts` to ten shires plus the Wyrdmark at depths 1, 3 and 5 over ten seeds each; write `tickets/T30-BALANCE.md` before and after, like T20's, with columns for oaths kept/sworn and renown from oaths, errands done, and median favor.
3. Targets (put them in "Difficulty targets"): typical bot holds the hall in ≥ 9/10 Meadowham, then about one seed fewer every one or two shires down to ≥ 5/10 in Kingsburh; charter targets similarly from ≥ 6 down to ≥ 2; the expert earns gold in ≥ 7/10 Meadowham and 2–4 in Kingsburh; idle loses every shire to the terror and never before it; Wyrdmark depth 1 typical holds ≥ 6/10, depth 5 ≤ 4/10. Favor: a typical reign ends with at least one faction at boon in ≥ half the seeds and none at bane in most; oaths: the typical bot keeps ≥ 60% of those it swears. If a target fights the design, show the evidence and tune for a person.
4. `goldRenown` per shire from the expert bot (as T20 did); `WYRD.goldBase`/`goldPerDepth` from the Wyrdmark rows.
5. Dev moments: update the `?t=` table for the new reign lengths (Saltmere's raid and Skarde, Wyrmfell's Hrimfang now come later) and add one for a new shire and one for `?wyrd=`; un-skip and update `tests/sim/jump.test.ts`.
6. Un-skip and rewrite the wave-0 skipped tests in `tests/sim/playthrough.test.ts` with the new targets (tolerance one seed). `npm run test:sim` must stay under about a minute; if ten shires × four players × ten seeds is too slow, keep the full table in the probe and assert a representative subset, and say which.

## Tests
`npm run test:sim` green with the new targets; the full table printed in `T30-BALANCE.md`.

## Acceptance criteria
- [ ] Bots use oaths, errands and favor
- [ ] All targets met (or justified with evidence); table written
- [ ] Dev moments updated and tested
- [ ] Wave-0 skips in `tests/sim` removed
- [ ] build, test, lint, test:sim pass; committed

## Out of scope
Menus (T29). New mechanics: if balance needs a rule change, make the smallest one and list it under Contract changes.

## Contracts touched
Reads everything; writes content numbers.

## Contract changes

## Notes
