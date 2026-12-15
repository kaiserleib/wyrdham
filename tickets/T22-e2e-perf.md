# T22 — End-to-end tests and performance
Status: todo
Wave: 4 · Depends on: T20 · Blocks: —

## Goal
The browser smoke test covers the real game by touch, and the game holds 60 fps with a full town and a battle on a mid-range phone budget.

## Owns
- `e2e/**`
- `src/debug/**` (perf probes only)
- Performance fixes anywhere, kept small and listed under Contract changes

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE4-NOTES.md`
- `docs/tech-stack.md` → Dev hooks, Dev URL flags, Mobile-port requirements, Testing
- `docs/design.md` → Controls, Dev moments
- `e2e/helpers.ts`, `e2e/smoke.spec.ts` as they stand

## Requirements
1. **e2e** (Playwright, touch, 390×844, `?mute&save=fresh&seed=e2e`): (a) boot → title → PLAY → shire map shows one open and four locked → Meadowham → the charter sheet opens and the clock is stopped → close it → the clock runs; (b) tap a meadow plot → drawer → pick Cot → RAISE → `__game.world.buildings` grows and wood drops by 10; a second tap on that plot opens the building card; (c) DOOMS opens and Feast is disabled without 30 food or enabled with it, per the world; SPEED doubles `run.time` progress over one second of wall time (within tolerance); (d) pause from the top-right button freezes `tick`; resume continues; (e) `?shire=meadowham&t=296` → judgement appears with a torc icon or a defeat line → RULE AGAIN starts a new reign at `time < 10`; (f) `?save=all` → shire map shows five open; heirlooms screen lists five owned; (g) keyboard-only: arrows + Enter build a cot. Use the dev hooks (`__scene.items()`, `__game.world`) to find tap points; add helper functions for "tap plot (tx, ty)" (through the map offset and scale) and "tap sheet button id". No console errors in any test.
2. **Perf**: with `?perf`, measure on the dev build in headless Chromium with 4× CPU throttling (CDP `Emulation.setCPUThrottlingRate`): the moments `?shire=wyrmfell&t=288` (Hrimfang, full town, snow) and `?shire=saltmere&t=287` for 20 s each. Budgets: mean frame ≤ 16.7 ms, p95 sim ≤ 4 ms, p95 render ≤ 10 ms, zero pool overflows, heap growth ≤ 2 MB over the 20 s. Add this as `e2e/perf.spec.ts` (skipped by default, run with `PERF=1`) and record the numbers in Notes.
3. Fix what misses a budget: per-frame allocations (strings built every frame, arrays in draw paths, closures per entity), redundant full-map redraws (cache the static land for the current season to an offscreen canvas through the renderer if needed), text measured every frame.
4. At 2× speed the game steps twice per frame: confirm the budgets hold at 2× too.
5. Run the whole suite three times to check it isn't flaky.

## Tests
The specs in requirement 1 and the perf spec in 2.

## Acceptance criteria
- [ ] `E2E_PORT=5172 npm run e2e -- --trace off` passes three times in a row
- [ ] Perf numbers for both moments at 1× and 2× are in Notes and within budget (or the miss is explained with a measured cause)
- [ ] No new console errors or warnings in a full bot-played reign in the browser
- [ ] build, test, lint pass; committed

## Out of scope
Balance (T20). Native shells (stage 7).

## Contracts touched
Perf probes in `src/debug` (additive).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
