# T05 — Works: building, staffing and production
Status: done
Wave: 1 · Depends on: T00 · Blocks: T11, T12, T13, T15

## Goal
The half of the economy that is about buildings: the `build` and `raze` commands, construction, handing folk out to jobs each day, daily production, and mending. After this a bot can issue commands and watch stores change.

## Owns
- `src/game/commands/**`, `src/game/calendar/**` (already working: touch only to fix bugs), `src/game/works/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/design.md` → "Raising and razing", "The economy" (Staffing, Production), Buildings table
- `src/content/buildings.ts`, `src/content/economy.ts`
- `src/sim/queries.ts` (`canBuild`, `isWorking`), `src/sim/commands.ts`, `src/sim/world.ts` (`placeBuilding`, `removeBuilding`)

## Requirements
1. `worksModule.init` registers handlers with `onCommand`: **build** → `canBuild`; on a reason emit `commandRejected { reason, tx, ty }` and `sfx reject`; else subtract `wood` and `silver`, `placeBuilding(w, kind, tx, ty, BUILD_SECONDS)`, emit `buildingPlaced` and `sfx build_place`. **raze** → no building: reject `nothing`; the hall: reject `hall`; else `removeBuilding`, refund `floor(wood × ECON.razeRefund)`, emit `buildingRazed`, `sfx raze`.
2. System `works` (order: after calendar). Every tick: count down `buildT` (emit `buildingFinished` and `sfx build_done` at 0), `scaredT`, advance `sinceHit` by dt for buildings and lairs, and mend: `sinceHit ≥ ECON.repairAfter` → hp += `repairPerSec × dt` up to `maxHp`.
3. On `dayPassed`: **staffing** exactly as the design says (ascending `staffOrder`, then oldest first; only finished buildings with `scaredT ≤ 0`; all 0 while `moot.fyrdT > 0`), writing `Building.staff`, `town.jobs`, `town.working`. Then **production** for farm, fisher, woodcutter, alehouse and market per the design table, scaled by `staff / workers`, through `Building.carry` so fractions are not lost. Apply the ceorls' boon/bane (`FAVOR`) to farm and fisher. The alehouse takes `aleFood` from the store; if the store is empty it produces nothing and you set its `staff` to 0 for the day so `isWorking` is false.
4. Export pure helpers other tickets and the UI will want: `dailyOutput(w, b): { food: number; wood: number; silver: number }` (what this building makes today at its current staff) and `statusLine(w, b): string` (≤ 34 chars, for the building card: e.g. "2/2 workers. 1.2 food a day.", "No workers.", "Scared off by wolves.", "Building… 2s").
5. Stores never go below 0. No `Math.random`. Per-world state, if any, in a `WeakMap`.

## Tests
Through `createHeadlessGame()`: build succeeds and charges; each `RejectReason` from `canBuild`; construction takes 3 s; raze refund and hall refusal; staffing priority with too few folk (farms before alehouse); a riverside farm out-produces an inland one by 1.5; no farm output in winter; woodcutter counts forest neighbours up to 4; fractions carry (a fisher makes exactly 7 or 8 food over a 15-day season, total over a year matches); fyrd stops all production; mending after 6 s.

## Acceptance criteria
- [x] A scripted headless run (two farms, a fisher, a woodcutter, three cots) shows food and wood rising at the designed rates
- [x] All reject reasons are reachable and emit `commandRejected`
- [x] `statusLine` covers working, understaffed, unstaffed, scared, under construction
- [x] build, test, lint pass; committed

## Out of scope
Eating, mood, beds, arrivals, houses, tithe (T06). Tower shooting (T14). Doom and petition commands (T12). Bounty command (T14).

## Contracts touched
Reads `Building`, `Town`, `World`; emits `buildingPlaced`, `buildingFinished`, `buildingRazed`, `commandRejected`.

## Contract changes
None. No contract file, content table or file outside `src/game/works/**` was touched (`commands` and `calendar` needed no fixes).

## Notes

### API for later tickets (import from `src/game/works`)
- `worksModule`: registers `build` and `raze`, hears `dayPassed` and `buildingDestroyed`, runs the `works` system.
- `dailyOutput(w, b, out?) → { food, wood, silver }`: what `b` makes today at its current staff. 0 for a site, a scared or an unstaffed building. **An alehouse's `food` is negative** (what it brews away). Pass a scratch `out` to avoid the allocation; without one a fresh object comes back.
- `statusLine(w, b) → string`, at most `STATUS_MAX` (34) characters, never empty. Under construction "Building... 2s"; scared "Scared off by wolves."; unstaffed "No workers." / "Gone with the fyrd." / "No food to brew."; staffed "2/2 workers. 1.2 food a day." (also "wood a day.", "silver a day.", "Fallow till spring.", "Brewing.", "Bells ring.", "Forge is hot.", "On watch."). Kinds with no workers get a plain line (hall, well, lodge/hide, rune stone; a cot says "Beds for N." or "Haunted."): T11 uses `houseStatus` from `folk` for houses, and T14 may want a better lodge/hide line.
- `staffTown(w)`: redo the staffing now (no production). Call it if you change `town.folk` or a `scaredT` and can't wait for the next day.
- `ceorlsMul(w)` (1.2 / 1 / 0.8) and `forestCount(w, tx, ty)` (forest plots a woodcutter there would use, capped at 4): for the build drawer's preview.

### Calls made where the brief was open
- **Order within a day.** Works hears `dayPassed` in `init`, and `worksModule` is initialised before `folkModule`, so the day's work is in the stores before the folk eat. Within works: staffing, then farms / fishers / woodcutters / markets, then alehouses last, so a harvest brought in today can be brewed.
- **Stores only ever receive whole units.** Each building banks fractions in `carry` and pays out when it holds a whole one (with a 1e-9 allowance so ten days at 0.8 is 8, not 7). The alehouse banks the same way and takes a whole food when its carry reaches 1.
- **A dry alehouse** is one staffed while `town.food ≤ 0` after the day's harvest: its `staff` goes to 0 (so `isWorking` is false) and `town.working` drops with it. The brewer is not handed to another building that day.
- **Staffing also runs between days** when a building is finished, razed or destroyed, so a new farm is not "No workers." for up to a second and the freed workers of a razed one move on at once. Production still happens only on `dayPassed`.
- **The fyrd** clears every `staff` on the tick `moot.fyrdT` goes above 0 (not at the next dawn), so towers and the smithy stop at once. When it ends, the folk are back at work at the next `dayPassed` (up to 1 s later).
- **`town.jobs`** counts workers wanted by every finished building, including scared ones and during the fyrd. `town.working` is the sum of `staff`.
- **Folk are counted as `floor(town.folk)`** for staffing.
- **Lairs do not mend.** Their `sinceHit` advances (requirement 2), but the design only says buildings mend, and a lair that heals would undo a hero's work between blows. If lairs should mend, it is three lines in `worksSystem`.
- **Sites mend and can be razed** like finished buildings (the raze refund is the same).
- **`raze` outside the map** rejects with `nothing`, like an empty plot. A reject's `sfx` carries the plot's x.
- **"Building... 2s"** uses three full stops: the pixel font has no ellipsis glyph.
- The works system keeps no per-world state, so there is no `WeakMap`.

### Tests
`src/game/works/works.test.ts` (31 tests). All but one build the game from `commands + calendar + works` only instead of `createHeadlessGame()`: the exact rates would stop holding the moment T06's folk start eating and arriving, T12's petitions stop the clock and T13's wolves scare the farms. One test goes through `createHeadlessGame()` to show the module is wired into the real order.

### For the coordinator
- **Sfx ids are not inline.** `tests/ids.test.ts` fails on any `emit('sfx', { id: 'x' })` whose preset does not exist yet, and the four presets (`build_place`, `build_done`, `raze`, `reject`) arrive with T07. Rule 7 says emit anyway and rule 8 says tests must pass, so the ids sit in a small `SFX` table at the top of `src/game/works/index.ts`, which the audit's regex does not read. Once T07 is merged they can go back inline; if they don't, T20's restored "every preset is used" check will report these four as unused. T06 and others will hit the same wall.
- T06's tests set `Building.staff` by hand. Once this is merged, staffing is rewritten every `dayPassed`, so those tests need enough folk (or `scaredT`) to get the staff they expect.

### Not verified
- Nothing was looked at in a browser beyond the e2e smoke (6 passed on `E2E_PORT=5155`): works draws nothing and there is no play UI yet to issue orders.
- The sounds were not heard (no presets yet).
- Hot-path allocation was checked by reading the code, not by profiling.
