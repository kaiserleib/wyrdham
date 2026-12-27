# Tech Stack & Architecture — Wyrdham

Unlike `design.md` and `art-direction.md`, this document describes what **already exists** in the scaffold. Keep it true: when a contract changes, change it here in the same commit.

## Decision summary

| Concern | Choice |
|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`) |
| Build / dev server | **Vite**, Node ≥ 22.12 |
| Rendering | **Canvas 2D** at a fixed low logical resolution, nearest-neighbor upscaled. No game framework. All drawing goes through the `Renderer` interface, so it can be swapped for WebGL if profiling ever calls for it. |
| Art | **Procedural pixel art in code**: string-grid sprites → cached offscreen canvases. No image files. |
| Audio | **Web Audio**: sfxr-style layered presets and a 4-channel step sequencer (two pulses, triangle, noise drums). No audio files. |
| Simulation | Fixed 60 Hz timestep, seeded PRNG (mulberry32), pooled entities. Deterministic, and it runs headless in Vitest. |
| Tests | **Vitest** (unit and headless simulation), **Playwright** (browser smoke test) |
| Web | **PWA** on GitHub Pages: generated icons, hand-written service worker |
| Mobile | **Capacitor 8** wrapping the same `dist/` (see `docs/mobile.md`) |

**Why no framework:** the art pipeline is procedural, so an asset pipeline is dead weight; the sim must be deterministic and headless so subagents can verify their work with bot tests; and small plain modules behind written contracts are what parallel agents work best on.

## Commands

```
npm run dev        # vite --host (reachable from phones on the LAN)
npm run build      # tsc --noEmit && vite build
npm run test       # vitest run
npm run test:sim   # vitest run tests/sim (the playthroughs: every shire × 10 seeds × 4 players, about 4 s)
npm run lint       # eslint + prettier --check
npm run format     # prettier --write
npm run e2e        # playwright smoke (starts its own dev server; E2E_PORT overrides the port)
```

In a fresh git worktree there is no `node_modules`: run `npm ci` there (or symlink the main checkout's). `npm ci`, not `npm install`: older npm versions fail to resolve this dependency set from scratch but install from the lockfile fine.

## Mobile-port requirements (built in from day one)

- **Input:** Pointer Events only (no separate mouse and touch paths). `touch-action: none` on the canvas. No hover-dependent UI. Tap targets ≥ 44 CSS px. A `pointerId` can be any signed 32-bit number (iOS hands out negative ones), so "no pointer" is `null` or a separate flag, never `-1`.
- **Viewport:** `viewport-fit=cover`, honor `env(safe-area-inset-*)`, no pinch-zoom, double-tap zoom or pull-to-refresh. Portrait.
- **Lifecycle:** auto-pause on `visibilitychange` / `pagehide` (and Capacitor `App.pause`). Never simulate a catch-up burst after resume.
- **Audio:** create or resume the `AudioContext` inside the first user gesture. Respect the mute and volume settings.
- **Frame rate:** fixed 60 Hz sim, decoupled from display refresh (60/90/120 Hz). Render with interpolation alpha. Catch-up capped at 5 steps.
- **Performance:** no allocations in per-tick hot paths (pools, scratch objects, no closures or arrays per entity per frame). Target: 60 fps on a 2021 mid-range Android phone.
- **Persistence:** only through `platform.storage` (localStorage on the web, Preferences in the native shell).
- **Platform services** (`src/platform/`): storage, haptics, lifecycle, orientation and the store sit behind small interfaces with web and Capacitor implementations.

## Display & resolution

- **Playfield:** fixed **240 × 400 logical px** (`WORLD_W`, `WORLD_H`). Top bar y 0..30, the map (10 × 12 plots of 24 px) y 30..318, chronicle strip and bottom bar y 318..400. Everything the player needs is inside it, so every device sees the same town.
- **HUD bands:** the logical buffer is 240 wide and **400..520** tall (`engine/display.ts`). Extra height on tall phones becomes bands above and below the playfield; the top and bottom bars themselves stay inside the playfield (`game/playui/layout.ts` works out the bands, the safe area and the pause target).
- **Scaling:** the frame is drawn to an offscreen canvas at logical resolution, then blitted with smoothing off: an integer scale if it fills ≥ 85% of the width, otherwise fractional nearest-neighbor, letterboxed.
- **Coordinates:** origin at the playfield's top-left, +y down. `Renderer` primitives take playfield coordinates and add `offsetY` (the top band) and the shake; menus and the HUD zero both and draw in buffer coordinates.

## Layout

```
game.config.json          the game's identity: slug, name, bundle id, publisher, site
index.html                game entry (mobile meta tags)
src/
  main.ts                 boot: display, loop, scenes, platform, dev hooks
  config.ts               GAME_NAME, GAME_VERSION, PRIVACY_URL (from game.config.json, package.json)
  engine/                 loop, display, scene stack, rng, pool, math, events (EventBus + GameEvents)
  sim/
    types.ts              CONTRACT: constants, Intent, Body, entity types
    world.ts              CONTRACT: World, RunState, System, DrawLayer, createWorld
  content/                all tunables and data tables
  game/
    module.ts             CONTRACT: GameModule
    modules.ts            the ordered module list (SIM_MODULES, MODULES)
    game.ts               createGame / createHeadlessGame: wires modules, owns the tick
    <feature>/            one folder per module in the order table below
    bots/                 the reeve bot (not a module): tests, the dev jump and the tools play through it
    playui/               top bar, pause button, `playUi` (what GameScene and the dev hooks call)
  gfx/                    renderer (CONTRACT: renderer.ts), sprites, sprite cache, fonts, palette, ui widgets
    fx/                   particles, popups, toasts, shake, hitstop: reacts to events only
  art/                    *.sprites.ts (sprite definitions), grid helpers
  audio/                  mixer, sfx presets, sequencer, songs/
  input/                  keyboard, pointer, floating stick → Intent
  meta/                   save schema, SaveStore, the app-wide save API
  ui/                     menu model, MenuScene base, drawing helpers, logo, settings model
  scenes/                 Boot, Title, Game, Pause, Settings, Results, flow.ts (routing)
  platform/               storage, haptics, lifecycle, orientation, store: web/ and capacitor/
  debug/                  URL flags, perf overlay
tools/                    gallery and audio dev pages, PWA plugin, release and ad tooling
tests/                    cross-module specs; sim/ = headless harness and bots. Unit tests sit beside source.
e2e/                      Playwright
docs/, tickets/           design, contracts, the work
```

## Contracts

The contracts are `src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts` (`GameEvents`), `src/gfx/renderer.ts` and `src/game/module.ts`. **Read them; they are short and commented.** Parallel tickets depend on these shapes.

- Change contracts only additively: new optional fields, new events at the end, new functions. Never change an existing payload or constant. Record every change in your ticket's "Contract changes" section.
- The coordinator may land a contracts-first commit before a wave, so that every ticket in the wave codes against the same shapes.

### The town is played by commands (`sim/types.ts`, `sim/commands.ts`)
Wyrdham has no avatar. The scaffold's `Intent` is still filled by the input module but **nothing in the sim reads it**. Everything the player does is a `Command` (`build`, `raze`, `doom`, `bounty`, `petition`) pushed with `issue(world, cmd)` (`sim/world.ts`). The play UI pushes them from taps; bots push them directly. Each module registers a handler for the command types it owns in its `init` with `onCommand(world, type, fn)`; the commands system runs first every tick and drains the queue (`drainCommands`). A command that can't be done emits `commandRejected` and changes nothing.

### `World` (`sim/world.ts`)
`tick`, `time`, `rng` (the only randomness in the sim), `events`, `phase`, `god`, `run` (`seed`, `shire`, `score` = renown, `time`, `victory`, `cause`), `nextId()`, and the town:

| Field | What it is |
|---|---|
| `cal` | `year` 1..years, `season` 0..3, `day` 0..14, `dayCount`: derived from `run.time` by the calendar system |
| `map` | `terrain[]`, `building[]`, `lair[]` per plot (index with `tileIndex(tx, ty)`, `sim/grid.ts`), `landings[]` |
| `town` | `food`, `wood`, `silver`, `folk`, `beds`, `jobs`, `working`, `mood`, `moodTarget`, `fear`, `hungry`, `cold`, `mods[]`, `favor{ceorls,thegns,monks}`, `almsGiven` |
| `moot` | `pending` petition id, `promises[]`, `asked[]`, doom `cooldown{}`, `fyrdT` |
| `buildings[]` | every `Building`, oldest first (`map.building[]` points at the same objects) |
| `lairs[]`, `foes` (pool), `heroes` (pool), `bounties[]` | the fighting |
| `commands[]`, `perks`, `charterMet[]`, `terror`, `lairsCleared` | orders, heirlooms in force, goals, the terror |

`createWorld({ seed, god, shire, shireDef, heirlooms })` loads the shire's map, places the hall and the lairs and sets the starting stores.

**The shire in play (1.1).** `world.shire` is the `ShireDef` being played: `SHIRES[id]` for the ten scripted shires (`content/shires.ts`, shires 6–10 in `content/shires2.ts`), or the generated one for the Wyrdmark (`run.shire === 'wyrdmark'`, built by `generateWyrdmark(seed, depth)` in `src/wyrd/` and passed as `shireDef`). **Read the shire's rules from `world.shire`, never `SHIRES[world.run.shire]`.** `reignYears(def)` and `reignSeconds(w)` (`sim/world.ts`) give the reign's length; nothing may assume five years. `world.offered` is the drawer's list (errands add to it); `canBuild` checks it. `world.errand` (`index`, `done`) and `world.clockHeld` belong to the errands module; `moot.oathOffer` / `oathT` to the moot; `run.oathRenown`, `run.errandRenown` and `run.stats` (`kills`, `bounties`, `oaths`, `dooms`) are counters written by the module that owns the act (heroes, towers and terrors count kills through `sim/combat.ts`; heroes count bounties; moot counts oaths and dooms). `placeBuilding` and `removeBuilding` are the only ways a building enters or leaves the map.

**The clock.** `run.time` is the reign's clock: `reignSeconds(w)` (60 × the shire's years) from first spring to last Yule. It stands still while `clockHeld` is set (other systems still run). It stops while `moot.pending` or `moot.oathOffer` is set: `game.step` then runs only systems marked `whileFrozen` (commands, moot). The scene also stops stepping while a sheet is open and steps twice per frame at 2× (`playUi.modal`, `playUi.speed`).

**Stepping a world you don't own** (`sim/stepper.ts`): `createGame` registers its tick with `setStepper(world, fn)`; `stepSim(world, dt)` runs one tick of the simulation systems only (the modules in `SIM_MODULES`: no input, no presentation systems; event listeners still hear everything). `startRun`'s fast-forward is the one user.

**Shared sim helpers** (import freely, they are contracts):
- `sim/grid.ts`: `tileIndex`, `tileTx/Ty`, `tileCx/Cy` (plot centre px), `tileAtPx`, `plotDist` (Chebyshev), `countNear`.
- `sim/queries.ts`: `canBuild`, `isWorking`, `rangeOf`, `covered`, `countBuildings`, `countHouses`, `countHeroes`, `needMet`, `canDoom`, `doomSilver`, `smithyMul`, `heroPrice`.
- `sim/combat.ts`: `damageFoe`, `damageHero`, `damageBuilding`, `damageLair`, `addFear`, `findFoe`, `findHero`, `findLair`. All harm goes through these; they emit the events and release the dead.

### Modules (`game/module.ts`, `game/modules.ts`)
Every feature is a `GameModule` exported from its folder's `index.ts`: an optional `init(world)` to subscribe to events and register command handlers, `systems` that run each tick, and `layers` that draw. `SIM_MODULES` is the simulation in system order; headless runs use exactly these. `MODULES` adds input in front and presentation behind. `createGame()` (`game/game.ts`) is the only place the order is applied and pools are compacted.

**System order** (= module order):

| # | Module (`src/game/…`) | Owns |
|---|---|---|
| 1 | `commands` | draining the queue (`whileFrozen`) |
| 2 | `calendar` | `run.time`, `cal`, `dayPassed`, `seasonChanged` |
| 3 | `works` | `build` / `raze` commands, construction, staffing, production, repair |
| 4 | `folk` | eating, hearths, beds, mood, arrivals and departures, houses, tithe, alms |
| 5 | `favor` | 1.1: faction wants, the season drift, tiers (`favorTier`) |
| 6 | `moot` | petitions, promises, oaths, dooms, `applyEffect` (`whileFrozen`) |
| 7 | `errands` | 1.1: the errand chain, `offered`, `clockHeld` |
| 8 | `director` | sending ordinary threats per the shire's `threats` |
| 9 | `foes` | wolf, wight, raider, ettin behaviour; lairs |
| 10 | `terrors` | the five terrors |
| 11 | `heroes` | lodges and hides, hero behaviour, levels, bounties, the fyrd |
| 12 | `towers` | watchtower arrows |
| 13 | `rules` | charter goals, renown, how a reign ends |

Presentation, after the sim: `land` (terrain, z 0), `townview` (buildings, walkers, foes, heroes, z 40; it also has a system, which walks the folk and times the building pop and flash), `gfx/fx` (z 70, 95; the sky and weather at 65), `playui` (top bar, bottom bar, plot cursor, build drawer and the sheet host that draws every sheet, z 100), `sheets` (dooms, charter, petition and bounty sheets, which the play UI's host draws, and the chronicle strip, z 105).

**Draw z:** playui slide −2, fx shake −1, land 0, town 40, errand plots 41, sky 65, fx 70, fx overlay 95, slide restore 99, play UI and every sheet 100, chronicle strip 105.

**The map slide.** When a sheet covers the lower map, the play UI shifts everything drawn between z −2 and z 99 upward by changing `r.offsetY` (the same trick as the fx shake), so the selected plot stays visible. Layers in that band just draw in playfield coordinates.

**View state** (`game/view.ts`): presentation state more than one module needs: `viewOf(world)` → `{ selected, preview, slideY }`. `selected` is the chosen plot (-1 none); `preview` is the building kind whose reach should be drawn around `selected`. The play UI writes it; `land` and `townview` read it.

### Who owns which state
| State | Writer |
|---|---|
| `world.commands` | anyone, through `issue()`; drained by `commands` |
| `run.time`, `cal` | `calendar` |
| `map.building`, `buildings[]` | `works` (through `placeBuilding` / `removeBuilding`), and `sim/combat.ts` on destruction |
| `Building.staff`, `buildT`, `carry`, `scaredT` decay, `sinceHit`, repair | `works` (wolves set `scaredT`) |
| `Building.level`, `okDays`, `badDays`, `hauntT` decay | `folk` (wights set `hauntT`) |
| `town.food/wood/silver` | whoever earns or spends, directly; never let them go below 0 |
| `town.folk`, `beds`, `mood`, `moodTarget`, `fear` decay, `hungry`, `cold`, `almsGiven` | `folk` (anything may `addFear`; terrors may take folk and must emit `folkLeft`) |
| `town.jobs`, `working` | `works` |
| `town.mods`, `moot.*` | `moot` (apply an `Effect` with its exported `applyEffect`) |
| `town.favor` | `moot` through `applyEffect`, and `favor` at the season turn and for bane acts |
| `world.offered`, `world.errand`, `world.clockHeld`, `run.errandRenown` | `errands` |
| `run.oathRenown`, `run.stats.oaths`, `run.stats.dooms` | `moot` |
| `run.stats.kills` | `sim/combat.ts` (when a foe dies) |
| `run.stats.bounties` | `heroes` |
| `foes` pool | `director`, `foes`, `terrors` spawn; `sim/combat.ts` releases |
| `heroes` pool, `bounties`, `Building.heroId/heroT` | `heroes` |
| `run.score`, `charterMet`, `phase`, `run.victory`, `run.cause` | `rules` |
| `terror` | `terrors` |

### `GameEvents` (`engine/events.ts`)
Modules talk through `world.events`. The file is commented event by event; read it. Dispatch is **synchronous**. `tests/sim/harness.ts` lists every event (`EVENT_TYPES`): add new ones to both. `tests/ids.test.ts` requires every event to have an emitter and a listener in `src`, or a line in its allowlist saying why not.

### `Renderer` (`gfx/renderer.ts`)
`sprite(id, x, y, opts?)`, `rect`, `text(str, x, y, { color, align, shadow, font, scale })` (`scale` is an integer upscale for banners), `circle`, plus `offsetY`, `shakeX/Y`, `width`, `height` and the raw `ctx`. Sprite positions are centers, rounded to whole pixels at draw time. A missing sprite id draws nothing.

### Content as data
All tunables live in `src/content/*.ts` as typed `const` records, never inside system code. A balance pass should only touch `content/`.

## Rules of the road

- Import only from `engine/`, `sim/`, `gfx/`, `content/`, `platform/`, and another folder's `index.ts`. Never another feature's internals.
- All sim randomness comes from `world.rng`. `Math.random()` is banned in `src/sim`, `src/game`, `src/content` by lint (`tests/lint-rules.test.ts` proves the rule fires). Presentation code uses its own rng (`createRng(seed + '#fx')`), so drawing can never change the sim.
- The sim runs without a DOM: nothing under `src/sim`, `src/content` or a module's systems may touch `window`, `document` or a canvas at import time or in `update`. Drawing code only runs from `layers`.
- Set `prevX/prevY` at the start of your system's tick for anything you move; draw with `lerp(prev, cur, alpha)`.
- Per-world module state goes in a `WeakMap<World, State>` (or on the world, as a contract change), never in module-level variables: tests build many worlds.
- Sounds: `world.events.emit('sfx', { id, x })`. Ids are the keys of `SFX` in `src/audio/presets.ts`; an unknown id warns once and is silent, so an id can be emitted before its preset lands.
- The song follows the reign by itself: `gfx/fx/music.ts` listens to the seasons and the foes and asks for `hearth`, `frost`, `fray` and (on `runOver`) `theme`. Game modules should not request those.
- Songs: `world.events.emit('songRequested', { id })` (ids: `src/audio/songs/index.ts`). Song format: one step string per channel (`p1`, `p2`, `tri`, `noise`), notes like `C4`, `.` rest, `-` hold; see `src/audio/songs/theme.ts`.
- Saves: read and write through `src/meta` (`getSave`, `updateSettings`, `recordReign`, `hintSeen`/`markHint`…), never storage directly. Every field is normalized on load, so add fields with defaults.
- Menus extend `MenuScene` (`src/ui/menuScene.ts`); scene changes go through `flow` (`src/scenes/flow.ts`) and `later()`.

## Dev URL flags

Parsed in `src/debug/flags.ts`. Dev builds only, except `?seed`.

| Flag | Effect |
|---|---|
| `?debug` | Hitboxes and the perf readout (FPS, ticks/s, sim / render / frame ms, entity and particle counts) |
| `?perf` | `window.__perf` without drawing anything extra (`?debug` implies it) |
| `?god` | The hall can't be hurt and the folk never leave (`world.god`) |
| `?seed=XXXX` | Seed for the run's RNG (works in production builds too) |
| `?t=N` | **Jump to moment:** boot straight into a reign, `N` seconds in, with the expert bot having played it up to there (`flow.launch({ startT })` → `fastForward(world, startT)` then `startRun`; `src/game/rules`). Combine with `?shire=`. With no `?seed=` the seed is `moment` (`MOMENT_SEED`), so the town is the same on every load. Presentation is told by `runStarted { time > 0 }`: fx drops what the skip queued, the strip keeps only the last line, the music cues ask for their song again. Store screenshots and ad capture depend on it; the five moments are in design.md → Dev moments |
| `?shire=<id>` | The shire a reign starts in when the scene is not told one |
| `?wyrd=<seed>&depth=<n>` | Boot straight into a Wyrdmark reign on that six-digit seed (one to six digits) at depth `n` (default 1): the land is `generateWyrdmark(seed, depth)` and the world's seed is `wyrdRunSeed(seed, depth)`, so `?seed=` is ignored. Wins over `?shire=`. Combine with `?t=` for a jump. The depth is not checked against the save, but the ladder records no deeper than the deepest opened, so pair a deep one with `?save=all` (Wyrd 4) |
| `?sandbox` | Boot straight into a run with the feature tickets' test keys live (none yet: `bindSandboxKeys` in `GameScene.ts` is the hook) |
| `?save=fresh` / `?save=all` | A throwaway in-memory save: a new player, or one who has everything (`src/ui/debugSaves.ts`). The stored save is untouched |
| `?mute` | Start with audio muted |
| `?h=480` | Force the logical buffer height (400..520), for HUD layout checks |

## Dev hooks

On `window` in dev builds (`src/main.ts`). **This is a contract**: `e2e/helpers.ts`, `tools/release/screenshots.mjs`, `tools/ads/capture.mjs` and `tools/autopilot.mjs` rely on these names and shapes.

| Hook | Shape |
|---|---|
| `__scene.name()` | Class name of the top scene: `'BootScene'`, `'TitleScene'`, `'ShireScene'`, `'HeirloomsScene'`, `'RecordsScene'`, `'GameScene'`, `'PauseOverlay'`, `'SettingsOverlay'`, `'ResultsOverlay'` |
| `__scene.depth()` | Scenes on the stack |
| `__scene.items()` | The top menu's items: `{ id, x, y, w, h, cssX, cssY }[]` (buffer px, plus the CSS-px centre to click). In a reign (`GameScene`): the open sheet's buttons and its `close`, else `dooms`, `speed`, `charter`, `pause` (`playUi.items`) |
| `__scene.flow` | The scene router (`flow.launch({ seed, startT })`, `flow.title()`…) |
| `__game.world` | The running `World`, also under a pause or results overlay; `null` in menus |
| `__game.pause()` | `{ cssX, cssY }`: centre of the play UI's pause button (`playUi.pausePoint()`) |
| `__game.plot(tx, ty)` | `{ cssX, cssY }`: centre of that plot as drawn right now, through the display scale, the HUD band and the map slide (`playUi.plotPoint`); `null` off the map or outside a reign |
| `__perf()` | With `?perf` or `?debug`: the last one-second window (`fps`, `tps`, `sim`, `render`, `frame` ms and maxima), `entities`, `particles`, `poolOverflows` (spawns the foe and hero pools refused), `particlesDropped`, and `run` (totals since `__perf.reset()`: `frames`, `ticks` = loop updates, mean `sim` / `render` / `frame`, `frameMax`, `slowFrames`, `intervalMax`, and the 95th percentiles `tickP95` (one update's sim), `simP95` (all of a display frame's updates), `renderP95`, `frameP95`) |

**Bot contract** (`src/game/bots`, re-exported by `tests/sim/bots.ts`, which `tools/autopilot.mjs` loads in the browser via `import('/tests/sim/bots.ts')`; no Node, Vitest or DOM imports anywhere on that path): `Bot { name, god, start(w), decide(w) }`, `idleBot()`, `reeveBot(skill?)`, `godBot(skill?)`, `SKILLS { novice, typical, expert }` (`BotSkill`: `reactTicks`, `place`, `forgetsWood`, `plans`, `defenceFrom`, `clearsLairs`, `tricks`). A bot plays by calling `issue(world, cmd)` in `decide` (called every tick, also while a petition holds the clock: that is when it answers) and draws randomness only from its own rng. It reads the world as a player reads the screen. The autopilot replaces `input.writeIntent` with a function that calls `bot.decide(world)`, and answers petitions from `petitionRaised`.

## Testing

- Pure logic gets Vitest unit tests beside the source.
- `createHeadlessGame()` (`src/game/game.ts`) builds a DOM-free game: `issue()` commands, call `game.step(1/60)`, assert on state and events. To test one module alone, `createGame({ modules: [yourModule] })` (`src/game/calendar/calendar.test.ts` and `src/game/rules/rules.test.ts` are the pattern).
- `tests/sim/harness.ts`: `runSim(seed, bot, seconds, opts?)` plays a run and returns the event log, a determinism hash, the outcome and stats; `createSimGame(seed, { shire?, startT? })` / `createSimWorld` build the game as GameScene does. Stats are the town at the end (`folk`, `food`, `wood`, `silver`, `mood`, `buildings`, `renown`, `goalsMet`, `torc`, `cause`, `crofts`, `longhouses`, `heroes`, `lairsCleared`) and what happened on the way (`buildingsLost`, `heroesLost`, `terrorAt`, `terrorSlain`, `droppedSpawns`, `badStores`).
- `tests/sim/table.ts`: `rowOf(shire, player)` / `allRows()` / `formatRows()`: the balance table (every shire × 10 seeds × idle, novice, typical, expert). `tests/sim/playthrough.test.ts` asserts the design's difficulty targets on it; `tests/sim/jump.test.ts` covers the dev jump. `TABLE=1 npx vitest run tests/sim/table.probe.test.ts --reporter=verbose` prints the table (`DETAIL=1` adds a line per seed; `TABLE_SHIRES`, `TABLE_PLAYERS` narrow it) and `TRACE=<shire>:<seed>:<player> npx vitest run tests/sim/trace.probe.test.ts --reporter=verbose` prints one reign every `EVERY` seconds with the `EVENTS` named. Use these when tuning; a full table takes 3 s.
- `tests/ids.test.ts` audits event, sfx, song and sprite ids across the source: every event has an emitter and a listener (the deliberate exceptions are named in `NO_LISTENER`), every sfx preset is used, every id asked for exists.
- `e2e/smoke.spec.ts` (`E2E_PORT=5172 npm run e2e -- --trace off`; iPhone 13 at 390 × 844 and Pixel 7, Chromium, touch): title → shire map (one open, four locked) → Meadowham → the charter holds the clock → BEGIN; plot → drawer → Cot → RAISE → building card; DOOMS with and without the food for a feast; SPEED; pause and resume; the judgement at the last Yule (`?t=296`) and RULE AGAIN; `?save=all`; a cot raised with arrows and Enter. No console errors in any test. `e2e/helpers.ts` has `tapPlot(page, tx, ty)`, `tapSheet(page, id)`, `startReign`, `begin` (BEGIN, then RIGHT on the first errand's sheet), `dismissErrand`, `town`, `readClock` and readers for what the canvas menus show (`shireBanners`, `heirloomRows`, `sheetButtons`), which import the game's own modules inside the page.
- `e2e/perf.spec.ts` (`PERF=1 … npm run e2e -- perf`): the two terror moments under `?god` for 20 s at 1× and until the Yule at 2×, CPU throttled 4× over CDP; asserts the frame budget (mean sim + render ≤ 16.7 ms, p95 sim ≤ 4 ms, p95 render ≤ 10 ms, no pool overflow, heap growth ≤ 2 MB) and prints a `PERF` line per run. The numbers are JavaScript time per 60 Hz frame; canvas raster and compositing are not in them.
- `e2e/reign.spec.ts` (`REIGN=1 … npm run e2e -- reign`): the expert bot plays whole reigns in the browser at 2×, petitions answered by touch, and fails on any console error or warning.

## Tools

- `tools/gallery.html`: every palette, font and sprite, plus sections dropped into `tools/sections/` (each calls `registerGallerySection`). Sprites in any `src/**/*.sprites.ts` appear automatically. Any `tools/*.html` page is built and served without config.
- `tools/audio.html`: mixer, every sfx preset with a pitch slider, songs, a voice-limiter stress test.
- `tools/pwa/`: icons rendered from sprites, the service worker and the Vite plugin that emits both.
- `tools/release/`: store screenshots, feature graphic, App Store Connect scripts, `ios.sh`, `android.sh`. All read the game's identity from `game.config.json` (`config.mjs`).
- `tools/ads/`: `capture.mjs <clip>` films a clip from the dev server on a virtual clock (every frame exactly one 60 Hz frame; audio rendered through an `OfflineAudioContext` on the same clock), with the bot playing; clips are in `clips.mjs` (five game clips, one per Dev moment: `winter`, `street`, `raid`, `skarde`, `wyrm`). `edit.mjs` cuts clips to the beat of a music bed and exports 9:16, 1:1 and 16:9 (needs `ffmpeg`); `stills.mjs` composes image ads. Run against `npx vite --port 5141` (or set `SHOT_URL`).

## Deploy

Push to `main` → `.github/workflows/pages.yml` runs lint, test and build and publishes `dist/` to GitHub Pages. Vite's `base` is `'./'` and every URL in the manifest, service worker and HTML is relative, so the same build works at `https://<user>.github.io/wyrdham/`, on the LAN and inside the Capacitor shell.
