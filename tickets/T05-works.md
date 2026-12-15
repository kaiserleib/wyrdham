# T05 — Works: building, staffing and production
Status: todo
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
- [ ] A scripted headless run (two farms, a fisher, a woodcutter, three cots) shows food and wood rising at the designed rates
- [ ] All reject reasons are reachable and emit `commandRejected`
- [ ] `statusLine` covers working, understaffed, unstaffed, scared, under construction
- [ ] build, test, lint pass; committed

## Out of scope
Eating, mood, beds, arrivals, houses, tithe (T06). Tower shooting (T14). Doom and petition commands (T12). Bounty command (T14).

## Contracts touched
Reads `Building`, `Town`, `World`; emits `buildingPlaced`, `buildingFinished`, `buildingRazed`, `commandRejected`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
