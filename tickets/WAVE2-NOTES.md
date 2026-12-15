# Wave 2 notes: what wave 1 landed

Wave 1 (T01–T09) is merged. Each ticket's **Notes** section in `tickets/T0N-*.md` documents its API in full; this is the short version plus what you must not get wrong.

## Machine
`node`/`npm` are not on PATH: start every shell command with `export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;`. For screenshots, Playwright only resolves from inside the repo: put scripts in your worktree's `.shots/` (gitignored) and `require('playwright')` there. The scratchpad is shared between agents: use a private subfolder.

## Sim (T05 works, T06 folk)
- `src/game/works`: handles `build` / `raze`; exports `dailyOutput(w, b)`, `statusLine(w, b)` (≤ 34 chars), `staffTown(w)`, `ceorlsMul(w)`, `forestCount`. **Staffing is rewritten every day** (and when a building finishes, is razed or destroyed), so a test that sets `Building.staff` by hand must do so after the day's staffing or give the town enough folk. The fyrd (`moot.fyrdT > 0`) zeroes all staff at once.
- `src/game/folk`: exports `houseNeeds(w, b, level)`, `houseStatus(w, b)` (≤ 34 chars), `moodParts(w)` (includes the base 50 as "The burh"; mod labels are derived from `MoodMod.id`, e.g. `double_tithe` → "Double tithe", so **choose mod ids that read well**), `titheNow(w)`. Daily folk rules run inside the `folk` system (after `works`), not in the event listener. No `tithePaid` when the tithe is 0. The folk floor of 2 means the `abandoned` ending is only reachable when something else takes folk (Greyback).
- For exact-rate tests, build a game from just the modules you need (`createGame({ modules: [commandsModule, calendarModule, yourModule] })`) rather than the whole headless game; keep one whole-game wiring test.
- Calendar: `seasonChanged` fires before that tick's `dayPassed`; on the first tick only `seasonChanged` fires.

## Sound (T07)
Every sfx id in design → Audio has a preset now, so **write sfx ids inline** (`w.events.emit('sfx', { id: 'coins' })`); the audit accepts them. Songs: `theme`, `hearth`, `frost`, `fray`. They differ in tempo: change songs with the audio module's fade (see `src/audio` exports; `fadeTo(id, seconds)`), or just emit `songRequested`. A second `horn`, `winter` or `wolf` within 1 s is dropped by the voice limiter: emit once per party.

## Content (T09)
- `src/content/lines.ts`: `fill(line, vars)`, `variant(lines, n)`, and tables for seasons, threats (per foe kind and terror, with banner title and subtitle), `foeStruck`, hero deeds, houses, tithe, folk, promises, dooms, lairs, goals, hints (`hint_tap`, `hint_cot`, `hint_river`, `hint_winter`, `hint_well`, `hint_bounty`), the king's lines, `REJECT_LINES` and `COST_LINES`. Read the file for exact names. Pass a hero's **short name** to `{name}`.
- The alms line is "A grain cart from the abbey. No note." (the design's wording was too long).
- `PetitionDef.needsBuilding?: BuildingKind`: the moot must skip a petition whose building the shire does not offer. Promise deadlines in the texts assume `seasonsLeft` counts down at each season change.
- Wight threat rules have `perYear: 0.5`: floor the party size.
- All five shires exist and load.

## Art (T01, T02, T03, T04)
- Land: `seasonAtRow(w, ty)` (the season a plot row is drawn in this frame: use it for `_snow` roofs), `seasonShown(w)` → `{ season, from, sweepY }` (a reused object), `SWEEP_SECONDS`. The cursor and reach square are drawn by land at z 60 from `viewOf(w)`. Cursor bounce and water shimmer use `w.time`, which stops while a sheet is open: T11 may leave that.
- Buildings: `BUILDINGS[kind].sprite`, `+ '_2' | '_3'` for house levels, `+ '_snow'` (not for `bld_farm`, `bld_site`, `bld_rubble`: check `hasSprite`). `bld_farm` frame = season. Building sprites and `fx_fire` are anchored bottom-centre; `fx_smoke`, `fx_haunt`, `fx_zzz` are centre-anchored. Suggested overlay offsets are in T02's Notes.
- Walkers: hero id = `HEROES[kind].sprite + (level > 1 ? '_' + level : '')` (fyrd has no levels); `_hit` sprites (frame 0 wind-up, 1 blow) exist for all heroes and for raider, ettin, skarde, grumgrim only. Folk ids are `folk_man_a|b|c`, `folk_woman_a|b|c`, `folk_monk`. Lairs: `LAIRS[kind].sprite` + `_cleared`. `fx_shadow` is an ink checker: draw with `alpha`.
- UI kit: `import { kit, SheetHost, type Sheet, type SheetButton } from '../../ui'`. `kit.panel/button/text/iconText/icon/bar/rule/wrapText` and colours. **Text on vellum goes through `kit.text` (no shadow)**; `r.text` has a black shadow that smears on vellum. `SheetButton.dim` draws disabled but stays pressable. A sheet's `draw` runs after its buttons. `SheetHost`: call `host.layout(pfTop + 400, r.height)`, drive the map slide from `host.top`, keep content out of the top-right 28×28 (`CLOSE_HIT`), pass a `sound` callback for `sheet_open` / `sheet_close`. `ui_shield` has 3 frames (madder, woad, green) for the three bar buttons. `ui_knot` is drawn by `kit.panel`.

## Save (T08)
`recordReign(report)`, `heirloomsOwned(save)`, `shireUnlocked`, `torcFor`, `torcPoints`, `bestRenown`, `hintSeen`, `markHint`, `resetProgress`. `GameScene` still calls the no-op `recordRun`; T19 switches it.

## Ownership reminders for wave 2
- T10 owns `src/game/townview`, T11 `src/game/playui`, T12 `src/game/moot`, T13 `src/game/director` + `src/game/foes`, T14 `src/game/heroes` + `src/game/towers`, T15 `src/game/rules`, T16 `src/gfx/fx`.
- T13 and T14 are built at the same time and meet only through `sim/combat.ts`, the `foes` / `heroes` pools and the events. T14: a foe in state `air` can only be shot. T13: read heroes from `w.heroes`.
- T12 emits `doomProclaimed`; T14 spawns the fyrd on it; T13 makes raiders flee on the geld.
- Forest crowns are drawn by the land layer, so buildings always draw over them. Fine for now.
