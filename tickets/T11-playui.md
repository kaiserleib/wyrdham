# T11 — Play UI: bars, plot selection, build drawer, building card
Status: done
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
- [x] In `npm run dev` (port 5111, `?mute`) at a 390×844 viewport, you can build a small town with touch emulation only, and with the keyboard only (Playwright, touch taps: two cots, farm, fisher, two woodcutters, well, a cot on row 10; with wood topped up through `__game.world` so the run did not wait on the woodcutters. Keyboard only: two cots and a well from the title screen on the starting stores)
- [x] The selected plot is never hidden under a sheet (looked at rows 0, 6, 10, 11 under the drawer and the card, on 520 and 400 px buffers)
- [x] The clock is stopped while a sheet is open and runs at 2× with SPEED on (`run.time` moved 0 s in 0.6 s with the drawer open; 0.83 s then 1.80 s per wall second at 1× and 2× in headless Chromium)
- [x] e2e still passes (`E2E_PORT=5161 npm run e2e -- --trace off`): pause and `__scene.items()` hooks intact (6 passed)
- [x] build, test, lint pass; committed (lint was run as `eslint . --ignore-pattern .shots` + `prettier --check .`: the repo's eslint config does not ignore the gitignored `.shots/` scratch folder, so plain `npm run lint` fails on any worktree that has screenshot scripts in it)

## Out of scope
Dooms, Charter, Petition, bounty and hero sheets, the chronicle strip, counsel hints (T17). Drawing buildings and walkers (T10).

## Contracts touched
Extends the `playUi` object (additive). Edits `GameScene.ts`/`main.ts` minimally to call `playUi.update`, `playUi.onUi` and `playUi.items`.

## Contract changes
All additive.
- **`playUi`** (`src/game/playui/index.ts`) gained everything in requirement 1, plus `onKey(w, code)`, `plotPoint(w, tile)`, `flash(w, store)`, `flashing(w)`, `drawer(w)`, `card(w)`. `registerPlotHandler`'s function also gets the tapped point (`(w, tile, x, y)`, playfield px) and the call returns an unregister function. `registerBarAction(id, null)` puts the "SOON" toast back.
- **`src/ui/sheet.ts`**: `SheetHost.focusButton(id): boolean` puts the keyboard highlight on a button. Without it a sheet opened by Enter could not start with the highlight on RAISE. (Outside my Owns paths: one new method, nothing else touched.)
- **`src/scenes/GameScene.ts`**: `update` calls `playUi.update(w, dt)` every frame before stepping; new `onKey(code)` forwards to `playUi.onKey`.
- **`src/main.ts`**: a `keydown` listener sends non-repeat key codes to `GameScene.onKey` when it is the top scene; WASD no longer navigates in a reign (D is DOOMS: design → Controls lists both, they can't both hold); `__scene.items()` returns `playUi.items(world)` in a reign (`docs/tech-stack.md` → Dev hooks updated).
- New draw layers `playuiSlide` (z −2) and `playuiSlideRestore` (z 99), as the tech-stack doc already describes.

## Notes
### API for later tickets (T17, T19, T20, T22)
```ts
import { playUi } from '../playui';
playUi.host(w)                      // the world's SheetHost
playUi.openSheet(w, sheet)          // replaces any open sheet; the sim stops (modal)
playUi.closeSheet(w)                // also clears view.selected / view.preview
playUi.registerBarAction('dooms' | 'charter', (w) => …)   // button and the D / C key
playUi.registerPlotHandler((w, tile, x, y) => boolean)    // asked first on every plot tap; returns unregister
playUi.flash(w, 'food' | 'wood' | 'silver')               // that number goes madder for 0.5 s
playUi.items(w) / playUi.plotPoint(w, tile)               // e2e: what to tap, buffer px
playUi.update(w, dt)                // GameScene calls it every frame
```
- **Any way a sheet closes clears the selection**: the play UI watches the host, so T17's sheets need no `onClose` for that. The slide follows `view.selected` and the open sheet's `height`, for T17's sheets too: set `viewOf(w).selected` before `openSheet` (a lair's bounty card) and the map slides for it.
- The plot handler runs **after** `view.selected` is set and `tap_plot` has played. Return true only if you opened something. A lair plot with no handler toasts the lair's name.
- A tap outside a sheet closes it and is swallowed whole: it does not select the plot under it (design → Controls).
- Pause is taken on press, also with a sheet open (the sheet is still there after RESUME). Esc/P closes a non-modal sheet; with none, or with a modal one (the petition), it asks for a pause.
- `commandRejected` with reason `cost` does not say which store. A build's rejection flashes wood and silver, any other (tx −1) food and silver. T17 can call `playUi.flash` when it knows better.
- `__scene.items()` ids in a reign: `dooms`, `speed`, `charter`, `pause`; in the drawer the building kinds, `raise`, `close`; in the card `raze`, `close`.
- **The chronicle strip** (y 318..334) is painted as blank vellum by the bottom bar (z 100). T17 writes its line on it at z 110.
- Sheet sounds: `sheet_open`, `sheet_close`, `ui_move` (highlight moved), `ui_confirm` (any sheet button). `tap_plot` on selection; `ui_move` for the keyboard cursor and SPEED.

### Calls I made
- **Drawer height is not a fixed 206.** Three columns of 76×30 under a 68 px card do not fit 13 kinds inside the 210 px limit. Up to four rows: card 72 px, rows at 32 px pitch (Meadowham 172 px tall, Barrowdown 204). Five rows (the three shires that offer everything): 76×28 buttons stacked with no gap, sheet 210. Still ≥ 28 px tap targets.
- **Card text is in the main font**, not the small one, and the drawer buttons draw their own faces (icon, short name, cost with wood and silver icons) because the small font read too small at phone size. The description runs full width above RAISE; the reject reason sits left of RAISE. A cost the stores can't cover is written in madder, and tapping such a kind flashes that store in the top bar.
- The picked kind keeps a gold band inside its button. Before any pick: "RAISE WHAT? / Pick a building below." and RAISE disabled.
- **Folk is shown as heads/beds** ("6/12"): it is the number that says when to raise a cot.
- SPEED's ribbon reads `SPEED 1X` / `SPEED 2X` and its boss plate turns gold at 2×: the 9 px icon alone was easy to miss.
- The building card shows a house's four needs as the longhouse asks them (`houseNeeds(w, b, 3)`); other kinds show their two `desc` lines. Under RAZE's left: "Razing gives back N wood." RAZE turns to a red `RAZE? / TAP AGAIN`. Reopening the card forgets the question.
- Card and drawer text is worked out when the sheet opens, not per frame: the sim is stopped while one is open, so it can't go stale.
- **Keyboard**: arrows move the cursor (from the hall, then from where it last was, since closing a sheet clears the selection); Enter opens the sheet with the highlight on RAISE when the remembered kind can go there, so a repeat build is Enter, Enter. Picking a kind by Enter or a digit moves the highlight to RAISE. No WASD in a reign.
- **The stick**: every press calls `input.releaseStick()`, and so does `playUi.update` each frame (covers the second between the reign ending and the results, when the scene no longer forwards pointers). The stick layer is still in the module list; it just never has an active stick to draw.
- When the map slides, the vellum below the map is drawn up with it, so the 12 px gap above the sheet is not a dark hole.
- Terrain lines ("Forest. Woodcutters want it near.") and the drawer's short names are local (`playui/text.ts`); `content/lines.ts` has none.

### Not verified
- On a real phone, or with a real finger: only Playwright touch emulation in headless Chromium (390×844 and 390×650).
- Drawing over real building art (T10 is not merged here: buildings are still lettered squares) and the look of the toast (the scaffold's dark banner; T16 owns it).
- The 2× clock measured 1.80 s per second, 1× 0.83 s, in headless Chromium: the ratio holds, the absolute rate is the headless frame rate.
- The hurt-building bar only in the gallery (nothing hurts a building yet).
