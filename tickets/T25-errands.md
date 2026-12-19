# T25 — Errands and the tutorial
Status: done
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
- [x] Errands run in Meadowham and the next four shires, with staged buildings (Barrowdown: minster, lodge, rune stone; Saltmere: watchtower, smithy. Ettinmoor and Wyrmfell add no building, so their chains stage nothing: see Notes)
- [x] The tutorial holds the clock for the first two steps and lights the plots
- [x] The strip shows the errand; Wuffa's hints are retired
- [x] Errand events off the allowlists (`heroArrived` went onto `NO_LISTENER`: the retired counsel was its only listener)
- [x] `docs/design.md` "Counsel (hints)" replaced by a pointer to Errands
- [x] build, test, lint pass; committed

## Out of scope
Errands for shires 6–10 (T26 writes them in `shires2.ts` using your `Errand` shape and `needMet`). The Charter sheet's errand line (T23 draws it from `currentErrand`). Bots (T30).

## Contracts touched
`Errand`, `world.offered`, `world.errand`, `world.clockHeld`, `run.errandRenown`, `Need`, `needMet`; events `errandStarted`, `errandDone`, `buildingUnlocked`.

## Contract changes
None to the contract types or events. Additive, outside the Owns paths, each as small as it could be:
- `src/sim/queries.ts`: `bestHeroLevel(w)` exported beside `needMet` (what `heroLevel` reads).
- `src/game/playui/index.ts`: the play UI drops its cached drawer on `buildingUnlocked` (the drawer lays its buttons out once, so a kind unlocked mid-reign never appeared).
- `src/game/rules/index.ts` `fastForward`: ticks spent with the calendar held do not count against the skip's tick cap (the dev jump `?t=` fell 20–30 s short).
- `tests/ids.test.ts`: the three errand events off both allowlists; `heroArrived` onto `NO_LISTENER`.
- Tests that used Meadowham as a plain test bed now call `skipErrands(w)` or allow for the two 30 s holds: `foes.test.ts`, `folk.test.ts`, `works.test.ts`, `playui.test.ts` (one helper, four tests), `moot.test.ts` (`LIMIT` + 60), `rules.test.ts` and `tests/sim/smoke.test.ts` (+ 60 s). `e2e/helpers.ts` gains `skipTutorial(page)`, used by two smoke tests.
- `src/game/sheets/chronicle.test.ts`: the counsel tests rewritten for the errand line.
- `docs/design.md`: "Counsel (hints)" is a pointer; "Errands" gains the "Let lie" rule. `docs/tech-stack.md`: z 41 in the draw order.

## Notes

### API for later tickets
- `currentErrand(w): Errand | null` (`game/errands`): the active errand; null in the gap between errands, after the last, and in a land with none. T23's Charter line reads this.
- `skipErrands(w)` (`game/errands`): plays the shire as if it had no chain (whole drawer, no holds, no errand ever starts). Call before the first tick. For tests and tools that want the plain town. e2e: `skipTutorial(page)`.
- `plotLit(w, tx, ty)`, `pulseColor(time)`: what the plot pulse draws (layer `errandPlots`, z 41).
- `needMet` knows `wood`, `heroLevel`, `kills`, `bounties`, `oaths`, `dooms`. `bestHeroLevel(w)` is exported for the oath templates.
- Content: `ERRANDS`, `ERRAND_RULES` (`gapDays`, `holdMax`, `passDays`, `checkEvery`, `pulseSeconds`), `ERRAND_LINES`, `UNLOCK_LINES` (one line per stageable kind; **T26: a kind you stage needs a line here**, the content test checks it, and its checks run over every shire that has `errands`, so shires 6–10 are covered as soon as they carry chains).
- Sheets: `counselLines(say)`, `COUNSEL_W`, `dropHints(strip)`, `drawStrip(r, strip, errandText?)`.
- T26 chain rules the content test enforces: text ≤ 34 and drawable, `say` present and ≤ 60, renown 10–30, one need, plots on open meadow or a lair (and able to take the building asked for), unlocks in the shire's `buildings`, each once, nothing asked before it is on offer, cot/farm/woodcutter never staged, and the last unlock at errand index ≤ 2 (so two errands let lie still put it in the drawer by about the end of year 2).

### Calls made (the user was away)
- **Errands are let lie after a year** (`ERRAND_RULES.passDays` 60, not in the spec). An errand still undone 60 days after it started is passed over with no reward and no `errandDone` ("Wuffa lets that errand lie."), and the next starts. Without it a reeve who never swears an oath never sees the market (Meadowham errand 12 unlocks it), and in this branch nothing counts oaths at all until T24 merges. A year, because an oath can only be sworn at the spring sitting.
- **Wuffa's `say` is not a `chronicle` event.** The ticket says to push it to the chronicle and have the strip prefix Wuffa; a chronicle line carries no speaker, so the sheets module hears `errandStarted` and shows `currentErrand(w).say` as counsel ("WUFFA: …", plain ink, 6 s a showing). A line too wide for the main font is broken at the space nearest its middle into two showings. `errandDone` cuts him short. He says it every reign, not once per save (`hintSeen`/`markHint` and the save's list are kept but nothing writes them now).
- **Ettinmoor and Wyrmfell stage nothing.** They add no building over Saltmere; holding a known building back there would only be a nuisance. Their chains teach the land (wood, the rune stone to the south; the lair the charter asks for).
- **Barrowdown and Saltmere unlock one errand early.** The mason comes with "Have 3 crofts", the errand before "Raise a minster"; the lodge and rune stone come with the minster errand; the tower with the crofts errand, the smithy with the tower errand. So a reeve slow to a dear building is not kept from the next one.
- Unlock lines are per kind and short enough for the strip's main font ("A mason has come: raise a minster.") rather than the spec's 42-character wording.
- The lozenge is drawn (the font has no ◆): the strip's own 5 px diamond in `GOLDLEAF.base`.
- The pulse steps through the gold ramp (dark, base, light, hot and back) in 1.2 s; it is never invisible, since the sim (and `w.time`) stands still while the drawer is open. A plot with a building on it, or a cleared lair, is not lit.
- "Have 40 wood before winter" has no deadline in its need: `wood: 40` whenever it happens.

### For T30 (bots and balance)
- The bots do not read errands. The typical bot finishes Meadowham's chain up to the oath errand in most seeds, except "Have 40 wood" (it spends wood as it comes, so that errand is let lie after a year and the fisher arrives a year late for it). Bots also sit out both 30 s holds: they act on the calendar, which is held. Teach them the active errand.
- The dev-jump towns (`?t=`, store shots, ads) are built by the expert bot under staged buildings now: Meadowham's market arrives late (after the oath errand).
- Errand renown is new score: about 235 in Meadowham, 100–160 elsewhere. `goldRenown` was not retuned. The playthrough balance tests still pass unchanged.
- Bot run hashes for Meadowham and the other four shires changed (errand events, staged drawer).

### Not verified
- The oath errand finishing in play: nothing increments `run.stats.oaths` until T24 (covered by a unit test on `needMet` only).
- e2e: 14 pass, 2 tests fail on both devices for reasons that predate this ticket (the shire map now has ten banners, the heirloom screen ten rows: wave 0's doing, wave 7's to fix). One of them, "the charter holds the clock until BEGIN", fails before it reaches the lines I changed, so my new assertions there (calendar held after BEGIN, running after `skipTutorial`) have not run.
- The tutorial was driven in a real browser at phone size (cot, farm, woodcutter, four cots, the well unlocked and in the drawer) and the gallery section loads with no console errors. Not played by hand past errand 5, and not on a device.
- "Reachable by an ordinary player by the end of year 2" is tested with the typical bot plus the first errand done by hand, for Barrowdown and Saltmere, and structurally (last unlock at index ≤ 2) in the content test.
