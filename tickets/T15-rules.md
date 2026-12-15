# T15 — Rules: charter, renown and how a reign ends
Status: done
Wave: 2 · Depends on: T05, T06, T09 · Blocks: T17, T19, T20

## Goal
The scorekeeping: charter goals checked daily, renown recounted, the two ways to lose, the Yule ending, and the summary the judgement screen and the save need.

## Owns
- `src/game/rules/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/design.md` → The run, Scoring, Death and damage
- `src/content/economy.ts` (`RENOWN`, `REIGN_SECONDS`), `src/content/shires.ts`
- The stub `src/game/rules/index.ts` (keep `startRun`'s name and signature)

## Requirements
1. `rulesModule`, system last in the sim order. On `dayPassed`: recount `charterMet[i] = needMet(w, goal.need)`; on a false → true change emit `charterGoalMet { index }`, `sfx goal` and a chronicle line (a goal can be lost again and re-met; emit only the first time per reign). Recount renown with every term in design → Scoring (`RENOWN`), floor it, write `run.score`, and emit `scoreChanged` when it changed. Track per world: `terrorSlain` (from `w.terror.slain`), lairs cleared (`w.lairsCleared`).
2. **Endings** (once only; set `phase = "over"`, `run.victory`, `run.cause`, do a final recount, then emit `reignEnded { cause, victory, renown }`, `sfx victory`/`defeat`, and `runOver { victory }`): `run.time ≥ REIGN_SECONDS` with the hall standing → victory, `yule`; `buildingDestroyed` of the hall → defeat, `hallBurned`; `town.folk ≤ 0` → defeat, `abandoned`.
3. Export `summary(w): ReignSummary` = `{ shire, victory, cause, renown, goals: { text, met }[], goalsMet, goldRenown, terrorSlain, folk, parts: { label, amount }[] }` (the renown breakdown, non-zero parts only) for the Charter sheet, the judgement screen and `recordReign`.
4. `startRun(w, startT = 0)`: emits `runStarted` and requests the song (`hearth`). Leave the `startT` fast-forward as it is; T20 owns it.
5. Pure function `renownOf(w): number` with unit tests per term.

## Tests
Each renown term; goals met and lost; `charterGoalMet` only once; the three endings and that nothing more is emitted after the first; `summary` matches the world; a headless idle reign ends in `yule`.

## Acceptance criteria
- [x] `summary(w)` has everything the judgement screen in the design lists
- [x] Each ending is covered by a test and happens exactly once
- [x] build, test, lint pass; committed

## Out of scope
Torc computation and saving (T08, T19). Showing goals (T17).

## Contracts touched
Writes `run.score`, `charterMet`, `phase`, `run.victory`, `run.cause`; emits `charterGoalMet`, `scoreChanged`, `reignEnded`, `runOver`, `chronicle`.

## Contract changes
None. Only `src/game/rules/**` and this file changed. `ReignSummary` has one field more than the ticket lists (`lairsCleared`), and its `victory` / `cause` are `null` while the reign is still running.

## Notes

### API (`src/game/rules/index.ts`)
- `rulesModule`: one system, last in the sim order.
- `startRun(w, startT = 0)`: unchanged signature. Emits `runStarted`, then `songRequested { id: 'hearth' }` (it was `theme`). The `startT` skip is as it was (T20).
- `renownOf(w): number`: pure, whole number, no allocation. Charter goals count from `w.charterMet` as last recounted, so call it after a recount if the goals matter (`run.score` is always that).
- `summary(w): ReignSummary`: `{ shire, victory, cause, renown, goals: { text, met }[], goalsMet, goldRenown, terrorSlain, folk, lairsCleared, parts: { label, amount }[] }`. It reads the world fresh (it does not recount goals) and allocates, so call it when a sheet opens or the reign ends, not per frame. `shire` is the `ShireId`; the name is `SHIRES[id].name`.
  - For `recordReign`: `{ shire, victory: s.victory === true, renown, goalsMet, goals: s.goals.length, goldRenown, heroes }` (the level-3 heroes are T14's / T19's to gather; rules does not track them).
  - `parts` labels, in order, zero parts left out: `Folk`, `Crofts`, `Longhouses`, `Hoard`, `Charter`, `Terror slain`, `Heroes`, `Lairs cleared`, `Favor`, `Rune stones`. The amounts always add up to `renown`.

### What happens when
- **Daily.** `dayPassed` only sets a flag; the recount runs in the rules system, last in the tick, so it sees that day's production, eating, arrivals and house changes. With a petition pending the system does not run, and the recount happens on the first tick after the answer.
- **Goals.** `charterMet[i]` follows `needMet` every day in both directions. The first time a goal is met in a reign: `charterGoalMet { index }`, `sfx goal`, and the chronicle line `Charter met: <goal>.` (tone `good`). Losing it and meeting it again is silent, but renown follows it down and up.
- **Renown.** `run.score` is written daily; `scoreChanged { score, delta, x: 0, y: 0 }` only when the number changed (`delta` can be negative).
- **Endings.** Checked every tick: folk ≤ 0 → `abandoned`; else `run.time ≥ REIGN_SECONDS` → `yule`. The hall's `buildingDestroyed` → `hallBurned` at once, inside the event. Order at the end: `phase = 'over'`, `run.victory`, `run.cause`, a last recount (which may still emit `charterGoalMet` + `sfx goal` + `chronicle` and `scoreChanged`), then `reignEnded`, `sfx victory` / `defeat`, `runOver`. After that the module does nothing at all.

### Calls made (the user was away)
- **Crofts and longhouses are counted apart**: a longhouse is worth 25, not 25 + 10.
- **Houses and rune stones count once finished** (`countHouses` / `countBuildings`), like the charter's own needs.
- **The hoard term is floored on its own** (`floor(silver × 0.5)`). It is the only term that can be fractional, so the total is the same as flooring the sum, and the breakdown adds up exactly.
- **Favor at the boon** means `favor ≥ FAVOR.boon`, matching how the boons themselves apply.
- **Heroes**: living huscarls and hunters only; the fyrd never counts.
- **`abandoned` is skipped under `world.god`**, since the design says folk never leave there. A god bot or ad capture that zeroes folk by hand does not end the reign.
- **Hall falls on the very tick of the last Yule → defeat** (`hallBurned`): the event lands before the rules system looks at the clock.
- "Track per world: `terrorSlain`, lairs cleared": both already live on the world (`w.terror.slain`, `w.lairsCleared`), so rules keeps no copy; `summary` reads them. The only private state is which goals were announced and the day flag (a `WeakMap<World, …>`).

### Not verified
- Nothing in the sim clears a lair, slays a terror, levels a hero or moves favor yet (T12–T14, T18 are in this wave or later), so those renown terms are tested only by setting world state by hand. T20 should check them in a real reign.
- No listener shows `scoreChanged`, `charterGoalMet` or the breakdown yet (T11, T17, T19). The e2e smoke (`E2E_PORT=5165`) passes, which covers the Yule ending reaching the results overlay; nothing was looked at by eye, as this ticket draws nothing.
- `abandoned` is reached in tests only by setting `town.folk = 0`; the folk floor keeps it unreachable in play until Greyback (T18).
