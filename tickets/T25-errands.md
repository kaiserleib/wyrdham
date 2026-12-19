# T25 — Errands and the tutorial
Status: todo
Wave: 5 · Depends on: T00b · Blocks: T26 (errand shape), T30

## Goal
Each scripted shire hands the reeve a chain of small, concrete errands that point at the next useful thing and pay for it, and new buildings arrive with them. Meadowham's chain is a real tutorial that holds the clock for the first two steps and lights up the plots to use. Wuffa's old six hints retire into it.

## Owns
`src/game/errands/**`, `src/content/errands.ts`, `needMet` in `src/sim/queries.ts` (the new `Need` fields), `src/game/sheets/strip.ts`, `src/game/sheets/counsel.ts` (retire or reduce), the hint loop in `src/game/sheets/index.ts` (keep the edit small: T24 also registers a sheet there), `src/content/content.test.ts` errand checks, `tools/sections/` entry for the strip and the plot pulse.

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "Errands" (the spec, with Meadowham's table) and "Counsel (hints)"; `src/game/sheets/counsel.ts`, `strip.ts`, `index.ts`; `src/game/playui/drawer.ts` (it already reads `w.offered`); `src/game/land/index.ts` for how plots are tinted.

## Requirements
1. `needMet` learns `wood`, `heroLevel` (a living huscarl or hunter with `level ≥`), `kills`, `bounties`, `oaths`, `dooms` (from `run.stats`). One field per need, as before.
2. `errandsModule` system (after moot): at the first tick, start errand 0 (if the shire has errands). Starting an errand: set `w.errand.index`, add its `unlocks` to `w.offered` (emit `buildingUnlocked` per kind and a chronicle line in `content/errands.ts`: "A mason has come: you may raise a minster."), emit `errandStarted`, push its `say` to the chronicle (tone plain; the strip prefixes Wuffa), set `clockHeld` if `hold`. Each tick (cheap: count needs only on `dayPassed` or every 0.25 s and after `buildingFinished`): when the need holds, finish it: reward via `applyEffect` (from `game/moot`), `run.errandRenown += renown`, `errand.done++`, emit `errandDone`, sfx `goal`, a gold chronicle line "Done: <text>", clear `clockHeld`, and start the next after `ERRAND_RULES.gapDays` days (index −1 in between). After the last, index stays −1. A `hold` releases after `ERRAND_RULES.holdMax` seconds of play even if not done (so an idle reeve still has a reign).
3. Plot pulse: a draw layer in the errands module (z 41, inside the map slide band) drawing a 1 px gold outline that pulses (~1.2 s period) on each of the active errand's `plots`. Use the palette's gold; follow `docs/art-direction.md`.
4. The strip: when no chronicle line is showing, it shows the current errand in ink with a gold ◆ (or a 5 px lozenge drawn, if the font has no ◆). Chronicle lines still take over and fade as now.
5. Meadowham's chain: the thirteen errands in the design table, with real plot lists from Meadowham's map (the river-meadow plots beside water near the hall; meadow touching the NW forest; the den), rewards as listed, renown 10–30 each, `say` lines that carry the old hints' teaching, each ≤ 60 characters. Errand 11 ("Swear an oath") uses `{ oaths: 1 }`; errand 10 `{ bounties: 1 }`. Starting `w.offered` in Meadowham is cot, farm, woodcutter (fisher arrives with errand 7, as listed).
6. Chains for Barrowdown, Saltmere, Ettinmoor and Wyrmfell: four to seven errands each, introducing what that shire adds (Barrowdown: minster, lodge, rune stone, the barrow; Saltmere: tower, smithy, the landings; Ettinmoor: wood is scarce, rune stone away from the cave; Wyrmfell: a lair cleared). Stage the shire's new buildings with `unlocks` so they arrive with their errand, but never hold back something the shire's charter or its terror plainly needs past year 2: every unlock must be reachable by an ordinary player by the end of year 2.
7. Retire Wuffa's six hints: the errands replace them. Keep `hintSeen`/`markHint` and the save's hint list (other code and the save use them).
8. Content checks in `content.test.ts`: every errand's text fits (≤ 34, drawable), `say` ≤ 60, plots on the map and on meadow (or a lair), unlocks are in the shire's `buildings`, every kind the shire offers is either in `startOffered` or unlocked by some errand.

## Tests
Chain progression, gap, unlocks, hold and its cap, rewards and renown, the last errand, a shire with no errands (offered = everything, nothing emitted), each new `Need` field. A headless Meadowham run with the typical bot finishes every errand up to the oath one (or say why not). The idle reeve's Meadowham reign still ends (hold cap).

## Acceptance criteria
- [ ] Errands run in Meadowham and the next four shires, with staged buildings
- [ ] The tutorial holds the clock for the first two steps and lights the plots
- [ ] The strip shows the errand; Wuffa's hints are retired
- [ ] Errand events off the allowlists
- [ ] `docs/design.md` "Counsel (hints)" replaced by a pointer to Errands
- [ ] build, test, lint pass; committed

## Out of scope
Errands for shires 6–10 (T26 writes them in `shires2.ts` using your `Errand` shape and `needMet`). The Charter sheet's errand line (T23 draws it from `currentErrand`). Bots (T30).

## Contracts touched
`Errand`, `world.offered`, `world.errand`, `world.clockHeld`, `run.errandRenown`, `Need`, `needMet`; events `errandStarted`, `errandDone`, `buildingUnlocked`.

## Contract changes

## Notes
