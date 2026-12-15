# T20 — Integration, bots and balance
Status: todo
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
- [ ] All five checks pass
- [ ] `tickets/T20-BALANCE.md` shows the targets met (or says exactly which is not and why)
- [ ] A full reign played by hand in the browser reaches the judgement with no console errors
- [ ] The five Dev-moment URLs work
- [ ] Notes list the open follow-ups and the human-judgment checks (how the music sounds, whether a shire feels fair, whether text is readable on a phone)
- [ ] build, test, lint pass; committed

## Out of scope
PWA, icons, store text (T21). Browser e2e depth and perf budgets (T22).

## Contracts touched
Any, additively, as fixes require; list each.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
