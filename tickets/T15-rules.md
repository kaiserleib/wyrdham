# T15 — Rules: charter, renown and how a reign ends
Status: todo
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
- [ ] `summary(w)` has everything the judgement screen in the design lists
- [ ] Each ending is covered by a test and happens exactly once
- [ ] build, test, lint pass; committed

## Out of scope
Torc computation and saving (T08, T19). Showing goals (T17).

## Contracts touched
Writes `run.score`, `charterMet`, `phase`, `run.victory`, `run.cause`; emits `charterGoalMet`, `scoreChanged`, `reignEnded`, `runOver`, `chronicle`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
