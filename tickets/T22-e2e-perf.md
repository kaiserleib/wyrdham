# T22 — End-to-end tests and performance
Status: done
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
- [x] `E2E_PORT=5172 npm run e2e -- --trace off` passes three times in a row (18 tests, 12 skipped: the perf and reign specs)
- [x] Perf numbers for both moments at 1× and 2× are in Notes and within budget (JavaScript time only: see "What the perf numbers do not cover")
- [x] No new console errors or warnings in a full bot-played reign in the browser (Meadowham and Saltmere, `e2e/reign.spec.ts`)
- [x] build, test, lint pass; committed

## Out of scope
Balance (T20). Native shells (stage 7).

## Contracts touched
Perf probes in `src/debug` (additive).

## Contract changes
All additive.
- **Dev hook `__game.plot(tx, ty)`** (`src/main.ts`): `{ cssX, cssY } | null`, the centre of a plot as drawn now (display scale, HUD band, map slide), from `playUi.plotPoint`. This is what "tap plot (tx, ty)" needs; the page had no way to say where a plot is.
- **`__perf()`** (`src/debug/overlay.ts`): new fields `poolOverflows`, `particlesDropped`, and in `run`: `tickP95`, `simP95`, `renderP95`, `frameP95`. `percentile()` and `SAMPLE_CAPACITY` are exported. Nothing existing changed.
- **`WebHaptics`** (`src/platform/web/haptics.ts`): no `navigator.vibrate` until the page has had a user gesture (`navigator.userActivation.hasBeenActive`, or the first `pointerdown` / `keydown` where that API is missing). The constructor takes an optional second argument, `touched: () => boolean`. Outside my Owns paths; it is the fix asked for at the source.
- `docs/tech-stack.md`: the Dev hooks table and the Testing list describe the above and the three specs.
- `e2e/playwright.config.ts`: the iPhone project's viewport is 390 × 844 (the descriptor's 390 × 664 leaves room for Safari's bars).

No performance fix was needed anywhere, so no game code changed for speed.

## Notes

### What exists now
- **`e2e/smoke.spec.ts`**, 9 tests × 2 device profiles (iPhone 13 at 390 × 844, Pixel 7), all by touch except the last:
  boot; (a) title → shire map (one open, four locked; a locked banner stays put) → Meadowham → the charter holds `tick` at 0 → BEGIN → the clock runs; (b) plot (2, 3) → drawer → Cot → RAISE → one more building, wood −10 → second tap opens the building card; (c) DOOMS: Feast greyed and refused at 29 food, live and eaten at 50; SPEED 1× → 2× → 1×; (d) pause freezes `tick`, RESUME continues; (e) `?shire=meadowham&t=296` → judgement → RULE AGAIN → a new reign at `time < 10`; a `?t=` jump with no touch logs nothing (the haptics fix); (f) `?save=all`: five heirlooms owned, five shires open, Wyrmfell launches; (g) keys only: Enter, Enter, Enter Enter (BEGIN), ArrowLeft, Enter, arrows to Cot, Enter, Enter.
- **`e2e/helpers.ts`**: `tapPlot(page, tx, ty)`, `tapSheet(page, id)`, `waitForItem`, `waitForBars`, `startReign(page, shire)`, `begin`, `town` (buildings, stores, feast cooldown, shire, victory, cause, renown), `setStore`, `readClock`, `itemIds`, and three readers of what the canvas shows: `shireBanners`, `heirloomRows`, `sheetButtons` (sheet id, keyboard focus, which buttons are greyed). Those three run `import('/src/…')` inside the page as a string, so they read the game's own modules and live save. `collectErrors(page, true)` also collects warnings.
- **`e2e/perf.spec.ts`** (`PERF=1`) and **`e2e/reign.spec.ts`** (`REIGN=1`, `REIGN_SHIRES=a,b`): below.

### Perf numbers
`PERF=1 E2E_PORT=5172 npm run e2e -- perf --trace off`. Dev build, headless Chromium (Playwright's headless shell), iPhone 13 profile at DPR 3, `Emulation.setCPUThrottlingRate` 4, on an Apple M2. Two runs; ms.

| Moment | Speed | Mean frame (sim + render) | p95 sim | p95 render | Worst frame | Pool overflows | Heap growth |
|---|---|---|---|---|---|---|---|
| `?shire=wyrmfell&t=276&god` | 1× | 1.23, 1.13 | 0.10 | 3.60, 3.50 | 3.8, 4.5 | 0 | +0.40, +0.37 MB |
| `?shire=wyrmfell&t=276&god` | 2× | 1.35, 1.80 | 0.10 | 3.40, 3.60 | 4.6, 5.0 | 0 | +0.30, +0.28 MB |
| `?shire=saltmere&t=276&god` | 1× | 1.24, 2.04 | 0.10 | 3.60, 3.70 | 6.0, 5.5 | 0 | +0.49, +0.43 MB |
| `?shire=saltmere&t=276&god` | 2× | 1.65, 1.92 | 0.10 | 3.60, 3.80 | 5.5, 6.4 | 0 | +0.32, +0.28 MB |

Budgets: 16.7 / 4 / 10 ms, 0 overflows, 2 MB. Everything is inside them by a wide margin, so requirement 3 (fix what misses) had nothing to fix. No particle was dropped during any run. Mean sim is 0.01 to 0.04 ms, below the page clock's 0.1 ms resolution: read it as "too small to measure".

How to read them:
- **Per 60 Hz frame, not per delivered frame.** "Mean frame" is the mean of one loop update (two sim steps at 2×) plus the mean of one render pass. "p95 sim" is `run.tickP95`, one update. The headless browser here delivers only 7 to 50 frames a second (see below), each running several catch-up updates, so the raw per-delivered-frame mean would measure the browser, not the game.
- **1× runs 20 s; 2× runs until 299 s of the reign** (10 to 17 s of wall time), because a reign joined at 276 s has 24 s left. Heap growth at 2× is over that shorter wall time but the same stretch of reign.
- **`?god` is added** to both moments. Without it Hrimfang usually takes the hall by 296 s and the second half of the run would measure the judgement screen.
- **The throttle is real but not exactly 4×**: a fixed loop in the page ran 2.5 to 3.4× slower with it on (the spec prints this and fails under 1.5×).
- Heap growth is measured after `HeapProfiler.collectGarbage` at both ends, so it is what the game keeps, not what it churns.

### What the perf numbers do not cover
- **Canvas raster and compositing.** `__perf` times JavaScript. Chromium records canvas calls and rasterises them later, off the measured path; on a phone that work is on the GPU. So "render 1.2 ms" is the cost of issuing the draw calls. Nothing here says the game holds 60 fps on a real mid-range phone; **nobody has run it on one.**
- **Frame delivery in this environment is broken, and it is not the game.** A blank page in the headless shell gets 8 to 30 `requestAnimationFrame` calls a second on this machine, and page timers are stretched the same way (a 16 ms `setTimeout` fires every 33 to 150 ms). `--disable-frame-rate-limit` gives 1,500+. I did not find the cause (my guess is macOS background scheduling of a browser started from an agent's shell; `taskpolicy -l 0 -t 0` did not clearly change it). Consequences: frame gaps over 83 ms make the loop drop ticks by design, so a reign in these tests runs slower than the wall clock; and no fps number from this machine means anything.
- **Garbage per frame**, sampled separately (`.shots/alloc.cjs`, not committed): 8 to 12 KB per delivered frame, about 85 to 230 KB a second, spread thin (largest: the folk walkers' update at about 25 KB/s, then particles, `trackBlows`, hero and terror updates). I found no per-frame string building or array making in the draw paths: the bars and popups already cache their number strings. Most of it looks like boxed numbers from unoptimised dev-build code. Not chased, since no budget is near.

### Decisions I made (the user was away)
1. **SPEED is asserted per loop update, and against the wall clock only when frames arrive on time.** The ticket asks for `run.time` doubling over a second of wall time. With frames arriving 100 to 150 ms apart the loop drops ticks and the wall-clock rate read 0.59 at 1×. So the test asserts exactly `speed` sixtieths of a second per 60 Hz update (from `__perf().run.ticks`), that updates never exceed 63 a second (2× is twice the steps, not a burst), and the ±10% wall-clock check only when no frame gap passed 80 ms. On this machine the wall-clock branch may never run.
2. **Feast is tested both ways by setting the food store** (29, then 50) rather than "per the world", so both branches run every time.
3. **Canvas screens are read from their models**, not pixels: the shire banners and heirloom rows from `src/scenes/models.ts` over the live save, plus one real tap each (a locked banner stays on the map; Wyrmfell launches under `?save=all`).
4. **The judgement test does not look for the torc icon.** It asserts the overlay is up with RULE AGAIN and SHIRES, `phase` is `over`, and either victory with renown above 0 or a non-empty cause. The overlay's own state (torc, king's line) is private to the scene; exposing it would be a hook for one assertion.
5. **The reign spec is opt-in** (`REIGN=1`): 3.4 minutes a reign here.
6. **The perf and reign specs run on the iPhone profile only.**

### The bot-played reigns
`REIGN=1 E2E_PORT=5172 npm run e2e -- reign --trace off`: the expert `reeveBot` gives orders through `input.writeIntent` (as `tools/autopilot.mjs` does), at 2×, and the test answers each petition by tapping `yes`. Errors and warnings both fail it. One run: Meadowham (seed `reign-meadowham`, `save=all`): the hall stands, renown 1,342, 33 buildings, 4 petitions, 204 s. Saltmere: the hall stands, renown 1,529, 30 buildings, 4 petitions, 205 s. Clean console in both. Building, razing and dooms go in as commands there, not taps (T20's `.shots/reign.cjs` did the taps).

### The haptics fix
Before: `?shire=wyrmfell&t=276` with no touch made 5 `navigator.vibrate` calls in 12 s and Chromium logged "Blocked call to navigator.vibrate…" as a console error for each. After: 0 calls, nothing logged. The new smoke test fails on the old code. Earlier e2e runs never saw the error because Playwright's `page.evaluate` counts as a user gesture; that test therefore evaluates nothing until its 8 s are up.

### Follow-ups
- Run the game on a real mid-range Android phone with `?debug` and read the fps there. That is the only thing that settles the 60 fps goal.
- Find out why headless frames are starved on this machine (or run the perf spec in CI on Linux and compare). If it is fixed, the wall-clock SPEED check starts running by itself.
- A keyboard player must press Enter twice on a sheet that opened by itself (the first shows the highlight). That includes BEGIN on the charter. It is how `SheetHost.confirm` is written; a person may want the charter to open with BEGIN already highlighted.
- The Pixel 7 profile is a second viewport and DPR in the same Chromium, not a second browser engine. Nothing runs in WebKit.
