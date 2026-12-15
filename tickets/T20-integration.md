# T20 — Integration, bots and balance
Status: done
Wave: 4 · Depends on: all of waves 1–3 · Blocks: T21, T22

## Goal
It becomes a game. Bots play every shire start to finish, everything that only breaks when all modules run together is fixed, the numbers are tuned to the design's difficulty targets, and the dev jump flags work.

## Owns
- `tests/sim/**`, `tests/ids.test.ts`, `tests/*.test.ts`
- `src/content/**` (tuning)
- `src/game/rules/index.ts` (`startRun` fast-forward)
- Bug fixes anywhere, kept small and listed under Contract changes
- `docs/design.md` and `docs/tech-stack.md` where the built game differs (keep them true)
- `tickets/T20-BALANCE.md` (the balance table)

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE4-NOTES.md`
- `docs/design.md` (all), especially Difficulty targets, Dev moments, Scoring
- every ticket's Notes section in `tickets/` (follow-ups addressed to you)
- `tests/sim/harness.ts`, `tests/sim/bots.ts`
- `~/git/game-factory/pipeline/4-build.md` → "The integration wave"

## Requirements
1. **Bots** (`tests/sim/bots.ts`; browser-loadable: no Node or Vitest imports). `reeveBot(skill)` plays by `issue()` only, deciding every `skill.reactTicks`: a priority planner reading the world like a player would: keep beds ahead of folk (cots), keep food positive through next winter (farms by water first, fishers), a woodcutter early, wells where they cover the most cots, then alehouse, market, minster for longhouses, a hide and a lodge before year 3, towers near landings, a smithy, rune stones with spare silver; answer petitions (yes when it can afford and can keep a promise); feast when mood < 40 and food is plentiful; fyrd when foes are at the hall with no hero; geld when raiders outnumber defenders; bounties on lairs once a hero exists and silver allows. Three skills: `novice` (slow, places by first-fit, ignores adjacency, forgets wood), `typical`, `expert` (scores candidate plots by adjacency and reach overlap). `godBot` = expert with `god: true`. `idleBot` unchanged.
2. **Playthrough tests** (`tests/sim/*.test.ts`, run by `npm run test:sim`: add the script if missing, excluded from the fast `npm run test` if the suite takes > 20 s): every shire × 10 seeds × 3 skills to the end; collect hall standing, charter goals met, renown, torc, folk at the end, buildings lost, heroes lost, causes of defeat; assert the design's difficulty targets with a tolerance of one seed; assert determinism (same seed and bot → same hash), no pool overflow (`droppedSpawns === 0`), stores never negative or NaN, `run.time` ends at 300 on victories.
3. **Balance.** Tune `src/content/**` only (and say what changed and why) until the targets hold. Set each shire's `goldRenown` so the expert bot earns gold in roughly 6–8 of 10 seeds on Meadowham, falling to 2–4 on Wyrmfell. Where a bot fails because it can't see what a person can, show the evidence and tune for a person. Silent help must remove dead ends, not guarantee wins. Write `tickets/T20-BALANCE.md`: a table per shire (skill × hall standing, charter, torcs, median renown, median final folk, most common cause of loss) before and after tuning.
4. **Integration fixes.** Play a whole Meadowham reign and a Saltmere reign in the browser (port 5120, `?mute`, touch emulation 390×844) by hand through the UI, start to judgement, and fix what is broken or unreadable: draw order, sheets over the wrong things, double chronicle lines, double sfx, music cues, text overflow, anything a module's Notes flagged. Restore the two `it.todo`s in `tests/ids.test.ts` (every event has an emitter and a listener, with an explicit short allowlist; every sfx preset is used) and make them pass by wiring or deleting what is unused.
5. **Dev jump.** `?shire=<id>&t=<seconds>`: `startRun(w, startT)` plays the expert bot headlessly on that same world for `startT` seconds of sim time before the first frame (answering petitions), so the town at `t` is a plausible, built-up one. The bot must be importable from `src` for this without dragging in test code: move the bot logic to `src/game/bots/` and re-export from `tests/sim/bots.ts`. The five URLs in design → Dev moments must each show the named moment within 10 s of loading; adjust the seconds in the doc if tuning moved them.
6. **Autopilot / ads / screenshots tooling** (`tools/autopilot.mjs`, `tools/ads/clips.mjs`, `tools/release/screenshots.mjs`): point them at the new bot and the Dev moments so they run without error; define five clips matching the Dev moments. Don't render videos.
7. Finish with all of: `npm run build`, `npm run test`, `npm run lint`, `npm run test:sim`, `E2E_PORT=5170 npm run e2e -- --trace off`.

## Tests
See requirements 2 and 4.

## Acceptance criteria
- [x] All five checks pass (build; test 1062 passed; lint; test:sim 17 passed; e2e 6 passed)
- [x] `tickets/T20-BALANCE.md` shows the targets met (Barrowdown and Ettinmoor sit on the kind side of their slots; it says why)
- [x] A full reign played through the UI in the browser reaches the judgement with no console errors (Meadowham and Saltmere, 390×844, touch taps; a script made the taps, the expert bot chose them: see Notes)
- [x] The five Dev-moment URLs work (three of them moved: see Notes)
- [x] Notes list the open follow-ups and the human-judgment checks
- [x] build, test, lint pass; committed

## Out of scope
PWA, icons, store text (T21). Browser e2e depth and perf budgets (T22).

## Contracts touched
Any, additively, as fixes require; list each.

## Contract changes
All additive unless marked **changed**.

**Contracts**
- `src/sim/stepper.ts` (new): `setStepper(world, fn)`, `stepSim(world, dt)`. `createGame` registers a tick that runs the `SIM_MODULES` systems only.
- `src/game/rules`: `fastForward(w, startT)` (new, exported). **Changed:** `startRun(w, startT)` now plays the expert bot up to `startT` (it used to set the clock only), and asks for `hearth` only at time 0. A reign joined part-way stops on the first tick at or past the mark (`run.time` may read 139.99999…).
- `runStarted { time > 0 }` is now a signal to presentation: fx drops queued toasts, popups, particles and shots; the strip keeps its last line; `MusicCues` asks for its song again.
- `src/game/bots/` (new): the bots. `tests/sim/bots.ts` re-exports them (same path for the autopilot). **Changed:** `BotSkill` fields (`reactTicks`, `place`, `forgetsWood`, `plans`, `defenceFrom`, `clearsLairs`, `tricks` replace the scaffold's `lookahead`, `margin`, `aimNoise`).
- `BuildingDef.keepsWatch?` (tower, smithy).
- Content: `TERROR_RULES.season`, `.greyback.stops`, `.hrimfang.hallEvery`; `FOE_RULES.raider.hallDmgMul`, `.ettin.waitSeconds`. **Removed:** `HOUSES.wellRange / aleRange / minsterRange` (unused; reaches come from `rangeOf`).
- `GameScene`: `MOMENT_SEED` ('moment') is the seed of a `?t=` jump with no `?seed=`.
- `tests/sim/harness.ts`: `RunStats` gained fields (see tech-stack → Testing).
- `package.json`: `test:sim`.

**Rules changed in other tickets' modules** (each small; reasons in `tickets/T20-BALANCE.md`)
- `terrors`: arrival by `season` + `day`; Greyback's `stops`; Hrimfang's perch order; a terror's bite reaches `meleePx + (r − 5)` (a perched Hrimfang could not hit the huscarl hitting him).
- `foes`: `doorY` standing spot; `wolfBait` (a pack spreads); ettins skip the hall and go home with nothing else to smash; raiders' hall damage multiplier; relentless raiders take no silver.
- `works`: watch buildings stay staffed during the fyrd. `folk`: houses stand still during the fyrd.
- `moot`: doom mood mods are `feast` and `double_tithe` (were `doom_feast`, `doom_tithe`).
- `gfx/fx`: `buildingLift` / `buildingFlash` **removed** (the town view's own pop and flash is the one implementation); toasts are vellum; haptics on a building lost (medium) and a terror arriving (heavy); `runStarted` handling above.
- `sheets/dooms`: a doom that can't be proclaimed is `dim` (pressable) and plays `reject`.
- `playui`: the silver number blinks on `bountyPosted`.
- Tests in those modules were updated to the new rules (28 by a helper agent, reviewed; the rest by hand).

## Notes

### What exists now
- **Bots** (`src/game/bots`): `reeveBot(skill)` is a priority planner (`plan()` builds an ordered list of wants; `build()` raises the first it can afford and keeps back what a higher want is short of). It reads only what a player can see. `godBot` is the expert with `god`. Tune a skill in `skills.ts`.
- **Tables and probes**: see tech-stack → Testing. A whole table is 3 s, so tune by table.
- **Dev jump**: `?shire=&t=`; the page is ready about 0.3 s after load.

### Dev moments (checked in the browser, each loads with no console error)
| URL | Seen |
|---|---|
| `?shire=meadowham&t=44` | winter falls 1 s in; wolves by 5 s |
| `?shire=meadowham&t=200` | 9 crofts, market, hide, year 4 summer (**moved from t=150**, which is autumn and half the town; Meadowham has no longhouses) |
| `?shire=saltmere&t=140` | raiders land 2 s in |
| `?shire=saltmere&t=276` | Skarde and crew ashore, banner up (**moved from 287**: the terror now comes at 274) |
| `?shire=wyrmfell&t=276` | Hrimfang in the air, perched on the hall by 5 s (**moved from 288**) |

### The reigns played in the browser
`.shots/reign.cjs <shire> <seed> <save>` (gitignored; kept in the worktree) drives the real UI at 390×844 with touch taps: PLAY → shire → BEGIN → plot → kind → RAISE, DOOMS rows, the den's POST button, petition buttons, SPEED 2×. The expert bot decides each order and the script turns it into taps. Meadowham (seed `hand1`, fresh save): 34 buildings raised, 0 taps failed, gold torc, renown 1,271, no console errors. Saltmere (`hand2`, `save=all`): 29 raised, 0 failed, geld paid in year 2, Skarde survived, renown 1,561, no console errors. I looked at the charter, drawer, cards, petition, dooms, bounty, raid, terror and judgement screenshots. This is a scripted hand, not a person's: it proves the flow, not the feel.

Found and fixed there: Skarde's banner said "Three ships" (two now); Hrimfang's line said "snow" in autumn; after a `?t=` jump the strip showed "Year 1. The thaw." and a stale charter toast.

### Decisions I made (the user was away)
1. **Terror on day 4 of autumn** (274 s; 26 s of fight), not "about 40 s": 40 s before Yule is mid-summer, and the note also said last autumn and after the petition. Tuned from there.
2. **Charters rewritten** to what the economy actually carries (Meadowham is 40 folk and 8 crofts, not 20 and 3), and goals the last fight destroys were dropped ("2 heroes", and my own interim "2 watchtowers" and "a smithy" on Saltmere, which is why Saltmere has two goals). A person may find Meadowham's 40 folk steep for a first shire; bronze only needs the hall.
3. **`goldRenown` no longer rises** shire to shire (content test relaxed to a sanity check).
4. **Fyrd**: weaker (6 men, 2 dmg), but it no longer silences towers and the smithy or costs longhouses their level.
5. **Ettins in autumn only**; they never touch the hall.
6. **One finish pop**: fx's was removed, the town view's kept.
7. **Typical bot orders every 2.5 s** of reign time and the novice every 4 s; the scaffold's reaction knobs meant nothing here.

### Open follow-ups
- **A lodge or hide past the pool's room brings no hero** (now the 11th: `MAX_HEROES` 16 − `fyrdMax` 6) and nothing says so. Not fixed.
- **`icon_bld_*` against the buildings**: not compared. Not done.
- **Song changes are still hard cuts** (the one-line fade in `attachAudio`). Not done.
- `stickOpacity` / `stickRadiusScale` still in the save schema.
- T21: `tools/ads/stills.mjs` still assumes the logo's old `LOGO_Y`. `capture.mjs` ran one clip (`raid`, 720 frames) without error; the other four and `edit.mjs` were not run. `screenshots.mjs` ran for `ios` only.
- Barrowdown and Ettinmoor are kinder than their slots; Grum-and-Grim and Hrimfang are knife edges (BALANCE → "Knife edges").
- The expert bot kills Greyback less often than the typical bot; not investigated.
- Hero name tags can sit on top of a hide's antlers or the hall door (cosmetic).
- Wolf-pack spreading and watch-staffing during the fyrd have no dedicated unit test (the playthroughs exercise them).
- The bots never raze, never bounty a foe, never feast for growth.

### Only a person can judge
- **Nobody has heard the audio** (every browser run was `?mute`), and **nobody has used a real phone**.
- Whether each shire feels fair, and whether Meadowham's charter is right for a first reign.
- Whether 26 s of terror reads as a fight or a scramble, and whether "the fyrd saves you" is too easy an answer on Meadowham.
- Whether losing the dearest building to an ettin every autumn is fun on Ettinmoor.
- Whether card and petition text is comfortable to read at arm's length (it is legible in 390×844 screenshots).
- Whether vellum toasts read well over the map in motion (seen in one still).
