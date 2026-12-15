# T11 — Play UI: bars, plot selection, build drawer, building card
Status: todo
Wave: 2 · Depends on: T04, T05, T06 · Blocks: T17, T19, T20

## Goal
The reign becomes playable by thumb: the top bar, the bottom bar, tapping plots, the build drawer with cards and RAISE, the building card with RAZE, the map slide, the speed button, and full keyboard play. It also hosts the sheets a later ticket adds.

## Owns
- `src/game/playui/**`
- `tools/sections/playui.ts`
- Small edits in `src/scenes/GameScene.ts` and `src/main.ts` only to route key events and the `__scene.items()` hook (list them under Contract changes)

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/design.md` → Controls, Playfield, "Raising and razing", Menus and flow (the list of sheets)
- `docs/art-direction.md` → UI, Typography
- `src/ui/kit.ts`, `src/ui/sheet.ts` (T04), `src/game/view.ts`, `src/sim/queries.ts`, `src/game/works` (`statusLine`), `src/game/folk` (`houseStatus`), `src/game/townview` may not exist yet in your worktree: `pickAt` is wired by T17
- The stub `src/game/playui/index.ts`: keep the exported `playUi` shape; add to it

## Requirements
1. Keep `export const playUi` with `onPointer`, `onUi`, `modal`, `speed`, `pausePoint` and add: `host(w): SheetHost` (the per-world sheet host), `openSheet(w, sheet)`, `closeSheet(w)`, `registerBarAction(id: "dooms" | "charter", fn: (w) => void)` (T17 plugs its sheets into the bottom bar), `registerPlotHandler(fn: (w, tile) => boolean)` (T17 handles lair plots; return true if handled), `items(w)` (what `__scene.items()` should return in a reign: the open sheet's buttons, else the bar buttons), and `update(w, dt)` called by the scene every frame even while the sim is stopped (sheet animation, slide, button press feedback). All state per world in a `WeakMap`.
2. **Top bar** (y 0..30) and **bottom bar** (y 334..400) exactly as design → Playfield and art-direction → UI: resource icons and floored numbers (use the scaffold's `NumberText` pattern so steady frames don't allocate; if it went with the old HUD, re-create it here), year + season icon + season progress bar, mood face + bar, pause button (top-right, hit area ≥ 28 logical px). Bottom: DOOMS, SPEED, CHARTER on `ui_shield` backdrops with labels; SPEED shows `icon_speed_1`/`_2` and toggles `speed` between 1 and 2. DOOMS and CHARTER call the registered actions (until T17 lands they show a toast "SOON"). A resource number flashes `MADDER` for 0.5 s after a `commandRejected` with reason `cost`.
3. **Plot selection.** A tap on the map (use press-release within 10 px so a slip doesn't select) converts to a plot through `tileAtPx` **after undoing the map slide**. Set `view.selected`, play `sfx tap_plot`, then: a registered plot handler may take it; else empty meadow → build drawer; a building → building card; anything else (water, forest, rock) → just the cursor and a one-line toast naming the terrain ("Forest. Woodcutters want this nearby."). Closing a sheet clears `view.selected` and `view.preview`.
4. **Build drawer** (a `Sheet`, height 206): the card area on top (68 px): before any kind is picked it says "RAISE WHAT?"; after, the kind's name, cost with icons, two `desc` lines, the reject reason in `MADDER` if `canBuild` fails (texts from `src/content/lines.ts` if present, else a local table), and the 72×34 primary **RAISE** button (disabled when `canBuild` fails). Below: the shire's `buildings` in `BUILDABLE` order as 76×30 buttons in three columns (icon `icon_bld_<kind>`, name in the small font, cost), dimmed when `canBuild` fails for a reason other than... no: dimmed whenever `canBuild` fails, but still tappable so the card can explain why. Picking a kind sets `view.preview`. RAISE issues the command, closes the sheet. The last kind picked is remembered and pre-selected next time (most taps are repeats).
5. **Building card** (height 110): name (house level name), `statusLine`/`houseStatus`, hp bar if hurt, for a house the four needs as ticks and crosses (`houseNeeds`), **RAZE** (danger style on its confirm state; two taps) except on the hall. Sets `view.preview` to the building's kind so its reach shows.
6. **Map slide.** Two tiny layers at z −2 and z 99 shift `r.offsetY` by `-view.slideY` and restore it. `slideY` eases (180 ms) to the amount that puts the selected plot's row 12 px above the open sheet's top edge (0 when no sheet or the plot is already clear). The top bar is drawn after the restore so it doesn't move.
7. **`modal(w)`** is true while a sheet is open or animating; the scene then stops the sim. **Keys** per design → Controls: arrows move the plot cursor when no sheet is open (starting at the hall), Enter selects; inside a sheet they go to `SheetHost.nav/confirm/pick`; Esc closes a sheet or, with none, pauses; F toggles speed; D and C call the bar actions.
8. The floating stick must not appear in a reign: the play UI consumes pointers (there is `input.releaseStick()`; if the stick still draws, switch its layer off for this game and note how).
9. Gallery section: the bars at 400 and 520 buffer heights, the drawer with a card, the building card for a hurt croft.

## Tests
Unit tests (drive `playUi.onPointer` with synthetic `ScenePointer`s on a headless world plus `update`): tapping meadow opens the drawer and sets `view.selected`; picking a kind sets `view.preview`; RAISE issues exactly one `build` command with the right plot and closes; a dimmed kind shows its reason and RAISE is disabled; raze needs two taps; tap outside closes and clears; slide amount for plots in the top, middle and bottom rows; speed toggles; keyboard path builds a cot without the pointer; `items()` lists what is on screen.

## Acceptance criteria
- [ ] In `npm run dev` (port 5111, `?mute`) at a 390×844 viewport, you can build a small town with touch emulation only, and with the keyboard only
- [ ] The selected plot is never hidden under a sheet
- [ ] The clock is stopped while a sheet is open and runs at 2× with SPEED on (watch `__game.world.run.time`)
- [ ] e2e still passes (`E2E_PORT=5161 npm run e2e -- --trace off`): pause and `__scene.items()` hooks intact
- [ ] build, test, lint pass; committed

## Out of scope
Dooms, Charter, Petition, bounty and hero sheets, the chronicle strip, counsel hints (T17). Drawing buildings and walkers (T10).

## Contracts touched
Extends the `playUi` object (additive). Edits `GameScene.ts`/`main.ts` minimally to call `playUi.update`, `playUi.onUi` and `playUi.items`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
