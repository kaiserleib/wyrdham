# Wave 6 notes (version 1.1, second wave)

Wave 5 (T23–T28) is merged. Read `tickets/WAVE5-NOTES.md` first; this file is what changed since, and what each wave 5 ticket left for you. Each ticket's own Notes section documents its API in full.

## Machine

`export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;` before every command. Never `npm install`. Ticket TNN uses dev port 51NN and `E2E_PORT` 51NN+50. Stop your dev server by its own pid before `npm run e2e` and when you finish. **Keep pid files and logs inside your own worktree**: the scratchpad is shared between agents and one overwrote another's pid file in wave 5.

## What landed

- **Favor (T23)**, `game/favor`: `favorTier(w, f)` (bane, none, boon, devoted), `wantsNow(w, f): { label, met, offered }[]`, `ceorlsYield`, `thegnsDamage`, `thegnsHeal`, `monksTithe`. Wants are judged at each season turn after the first, then drift. A want whose building is not in `w.offered` counts as unmet. `content/factions.ts`: `tierOf(favor)`, `WANTS`, `FAVOR_RULES`, `TIER_LINES`. Renown is `RENOWN.perFavor` per point above 50.
- **Oaths (T24)**, `game/moot`: the spring sitting on day 5 of spring from `ShireDef.oathsFrom` (Meadowham 2, else 1). `w.moot.oathOffer` holds up to three offers and freezes the reign; answer with `{ type: 'oath', choice }` (`-1` swears none). Headless, none is sworn after 20 frozen seconds. Kept oaths bank into `run.oathRenown`; broken ones take half. The sheet's buttons are `oath0`–`oath2` and `oathnone`. `oathJudged` has no listener yet.
- **Errands (T25)**, `game/errands`: `currentErrand(w)`, `skipErrands(w)` (the plain town, for tests and tools; call before the first tick). Chains stage buildings (`unlocks` → `buildingUnlocked`), hold the calendar (`w.clockHeld`, 30 s cap) and are let lie after `ERRAND_RULES.passDays`. `needMet` knows `wood`, `heroLevel`, `kills`, `bounties`, `oaths`, `dooms`. `e2e/helpers.ts` has `skipTutorial(page)`.
- **New shires (T26)**, `content/shires2.ts`: Fenwick, Holloway, Twyford, Grimsdyke, Kingsburh (years 6/7/7/7/8), `terrorLines(def)`, `terrorTitle(def)`. `terrorMul` (`hp`, `dmg`, `boats`) is read by the terrors module. Several lairs of a kind send parties turn about. A follow-up (T26b) reworked their errand chains to meet T25's chain rules.
- **Wyrdmark (T27)**, `src/wyrd`: `generateWyrdmark(seed, depth)`, `planWyrdmark(seed)`, `seedText`, `wyrdRunSeed`, `randomSeed(u)`, `parseSeed(text)`. Start a reign with `createWorld({ seed: wyrdRunSeed(seed, depth), shire: 'wyrdmark', shireDef: generateWyrdmark(seed, depth) })`. Generation takes about 0.1 ms.
- **Meta (T28)**, `src/meta`: save v3; `heirloomSlots`, `heirloomsTaken`, `toggleHeirloom`, `reeveTitle`, `wyrdUnlocked`, `wyrdDepth`, `wyrdRecent`, `wyrdBest(save, depth)`. `ReignReport` has optional `seed` and `depth` (the six-digit number, not the world's seed string); `ReignResult.unlockedDepth`.

## Seen in the browser after the merge

- The shire map draws ten banners in one column: the list runs off the screen and BACK sits on top of the sixth banner. (T29, requirement 1.)
- The reign plays: the errand strip, the charter sheet's wants, the oath sheet and the new shires' maps all draw, with no console errors.

## For T29 (menus)

- `e2e/smoke.spec.ts` fails in two tests on both devices: "title → shires → Meadowham: the charter holds the clock until BEGIN" (expects four locked banners) and "?save=all: five shires open, five heirlooms owned". T25 added assertions to the first that have never run because it fails earlier. Both are yours.
- `GameScene` does not pass `seed` and `depth` into the reign report, so a Wyrdmark reign records as seed 0, depth 1.
- The Heirlooms screen shows all ten as OWNED with no take or leave.
- The judgement may want `oathJudged`; if you listen to it, take it off `NO_LISTENER` in `tests/ids.test.ts`.
- The petition sheet says only "an oath" for a promise, not its +60 renown.
- You add the `?wyrd=<seed>&depth=<n>` flag. T30 writes a dev moment that uses it, in parallel with you: keep to exactly that spelling.
- `e2e/reign.spec.ts` and `tools/autopilot.mjs` answer petitions but not the spring moot; a bot-driven browser reign waits there. The coordinator fixes these in wave 7 unless you are already in the file.

## For T30 (bots and balance)

- `src/game/bots/reeve.ts` has a six-line stand-in that swears none at once. Replace it.
- The bots do not read errands: they sit out both 30 s holds in Meadowham and never bank 40 wood, so the fisher arrives a year late. Dev-jump towns (`?t=`, store shots, ads) are built under the staged drawer.
- Meadowham offers no minster, tower or smithy, so its monks and thegns gain at most +1 a season from wants; while a kind is staged its want counts as unmet. The user's first complaint was that faction approval does nothing and there is no time for it to matter: make sure favor moves visibly in the tutorial shire too, and say what you found.
- Errand renown is new score (240 in Meadowham, 125–165 in the next four) and `goldRenown` is not retuned.
- `tests/sim/table.ts` `playReign` runs `REIGN_SECONDS + 120`: too short for 6- to 8-year reigns and for idle reigns that wait out moots and holds. `runSim` takes only a `ShireId`; the Wyrdmark needs a `shireDef` option.
- `tests/sim/playthrough.test.ts`: "the typical reeve meets the charter about as often as the design asks" is `it.skip` since the merge (Wyrmfell and Meadowham both scored 9). Retune and remove the skip with the wave-0 ones.
- Bot run hashes moved in every ticket that touched the sim; re-probe with `tests/sim/hashes.probe.test.ts`.
- Numbers seen, not tuned. New shires, 10 seeds, errands off (hall kept / charter met): Fenwick typical 8/1, expert 10/9; Holloway 10/8, 10/10; Twyford 4/1, 6/3; Grimsdyke 0/1, 5/10; Kingsburh 0/0, 4/4. Every typical loss in Grimsdyke and Kingsburh is to the terror. Wyrdmark depth 1, 10 seeds: typical kept the hall in 7 and met the charter in 2; expert 10 and 9, renown 1,415–2,960 against `goldBase` 1800.
- `WYRD_CHARTER.cap` (T27) caps charter numbers at what the map can hold; set them properly.

## Shared files

- `docs/design.md`: T29 edits "Menus and flow"; T30 edits "Difficulty targets", "Dev moments" and balance numbers. Stay in your sections.
- `docs/tech-stack.md`: T29 adds the `?wyrd=` flag row; T30 does not edit it.
- `tests/ids.test.ts`: one-line edits only.
- `tickets/README.md`: leave the status table to the coordinator.
