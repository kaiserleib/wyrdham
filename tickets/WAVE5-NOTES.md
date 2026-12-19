# Wave 5 notes (version 1.1, first wave)

Version 1.0 (T00–T22) is done and live. Version 1.1 answers five complaints from play; read `docs/design.md` → **"Version 1.1: the long reign"** in full before anything else. It is the spec for every 1.1 ticket.

## Machine
`export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;` before every command. Never `npm install`. Stop your dev server before `npm run e2e` and when you finish. Ticket TNN uses dev port 51NN and `E2E_PORT` 51NN+50.

## What wave 0 of 1.1 (commit "T00b") already did
- **`world.shire`** is the `ShireDef` in play. Every `SHIRES[w.run.shire]` became `w.shire`. `run.shire` is a `RealmId` (`ShireId | 'wyrdmark'`). `createWorld({ shire, shireDef })`: the Wyrdmark passes its generated def.
- **Reign length** per shire: `ShireDef.years` (Meadowham 5; Barrowdown, Saltmere, Ettinmoor, Wyrmfell 6; the new shires 6–8). Use `reignYears(def)` / `reignSeconds(w)` from `sim/world.ts`. `REIGN_SECONDS` and `CAL.years` are the 5-year default only; nothing in the game may assume them. The calendar, terrors, rules and bots already follow the shire.
- **`world.offered`**: the drawer's kinds. Starts as `startOffered(def)` (the shire's buildings minus any kind an errand `unlocks`). `canBuild` and the drawer read it. With no errands (today) it is everything, as before.
- **`world.clockHeld`**: when true the calendar does not advance `run.time`; everything else runs.
- **`moot.oathOffer` / `moot.oathT`**: while `oathOffer !== null` the game is frozen exactly like a pending petition (`game.ts`): only `whileFrozen` systems run.
- **`run.oathRenown`, `run.errandRenown`** are renown parts "Oaths" and "Errands" (rules module, already counted). Renown is floored at 0.
- **`run.stats`**: `kills` (counted in `damageFoe`), `bounties` (counted in `heroes/bounties.ts`), `oaths`, `dooms` (the moot ticket counts these two).
- **Types**: `Errand`, `OathOffer`, `ActivePromise.renown?` and `.source?`, `Command { type: 'oath'; choice }`, `RejectReason 'favor'`, new `Need` fields (`wood`, `heroLevel`, `kills`, `bounties`, `oaths`, `dooms`; `needMet` does **not** know them yet: T25 adds them to `sim/queries.ts` `needMet`, and nobody else edits that function).
- **Events** (`engine/events.ts`, harness list): `favorTier`, `oathsOffered`, `oathSworn`, `oathJudged`, `errandStarted`, `errandDone`, `buildingUnlocked`, and the type `FavorTier`. They sit on both allowlists in `tests/ids.test.ts`; when you emit or hear one, take it off the list.
- **Content stubs**: `content/factions.ts` (`WANTS`, `FAVOR_RULES`), `content/oaths.ts` (`OATHS`, `OATH_RULES`), `content/errands.ts` (`ERRANDS`, `ERRAND_RULES`), `content/shires2.ts` (five stand-in shires), `content/shireParts.ts` (building lists and threat rules, split out of `shires.ts` to avoid an import cycle; `shires.ts` re-exports them), `content/wyrd.ts` (`WYRD`), heirlooms 6–10 in `content/heirlooms.ts` with `HEIRLOOM_RULES` numbers. **The Moot-Horn and the Crown already work** (`createWorld`).
- **Module stubs** in the system order: `favor` (after folk) and `errands` (after moot). `game/errands/index.ts` exports `currentErrand(w)`.
- **`src/wyrd/index.ts`**: `seedText`, `wyrdRunSeed`, and a placeholder `generateWyrdmark(seed, depth)`.
- **Skipped tests** that encode five shires, five heirlooms or 1.0 balance carry a comment naming the ticket that rewrites them and removes the skip (T28 meta, T29 menus, T30 balance).
- **`tests/sim/hashes.probe.test.ts`**: `HASHES=<file> npx vitest run tests/sim/hashes.probe.test.ts` writes every bot run's hash. Wave 0 changed none for 5-year reigns.

## Lines and text
Put each ticket's new player-facing lines in its own content file (`factions.ts`, `oaths.ts`, `errands.ts`, `shires2.ts`), not in `content/lines.ts`, so the wave merges cleanly. The UI font is the scaffold's; check new strings with `drawable()` as `content.test.ts` does.

## Shared files more than one ticket touches (keep your edit small and say so)
- `src/game/sheets/index.ts`: T24 registers the oath sheet; T25 replaces the hint loop with the errand line.
- `src/game/folk/index.ts`: T23 (monks' tithe tiers), T28 (the harp's arrival day).
- `src/content/economy.ts`: T23 owns `FAVOR` and `RENOWN.perFavor`; no one else edits it.
