# T01 — Land: terrain tiles, seasons, cursor and reach
Status: done
Wave: 1 · Depends on: T00 · Blocks: T10, T16

## Goal
The map looks like a place: seasonal terrain tiles for every plot, shore lips, forests that overlap the plot behind, the winter sweep on a season change, the selection cursor and the reach square. It replaces the flat-colour stub in `src/game/land/`.

## Owns
- `src/game/land/**`
- `src/art/land.sprites.ts` (import it from `src/art/index.ts`: one line)
- `tools/sections/land.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/art-direction.md` → Rules, Palette (Seasons), "Land (T01)", Backgrounds
- `docs/design.md` → Playfield
- `src/game/view.ts`, `src/sim/grid.ts`, `src/gfx/sprite.ts`, `src/art/grid.ts` (`rampPal`), `src/art/icons.sprites.ts` for the sprite pattern

## Requirements
1. Define the sprites in art-direction → "Land (T01)" with exactly those ids: `tile_meadow_<season>`, `tile_forest_<season>` (24×30, anchor bottom-centre), `tile_water_<season>`, `tile_rock_<season>`, `tile_shore` (4 frames), `fx_cursor` (2 frames). Build the season variants by swapping ramps (`rampPal`), not by redrawing. The palette ramps (`MEADOW`, `FOREST`, `WATER`, `ROCK`, `SNOW`, …) already exist in `src/gfx/palette.ts`; add the autumn ochre and rust ramps locally in your sprites file.
2. `export const landModule: GameModule` with one layer `land` at z 0. It fills the playfield behind the map with `INK`, then draws: ground tiles for every plot (variant frame = `(tx*7 + ty*13) % 2`), shore lips where water meets non-water, then forest and rock plots back to front (row by row) so crowns overlap the row above. Water shimmer at 1.5 fps from `w.time`.
3. **The winter sweep.** Listen to `seasonChanged` in `init` (per-world state in a `WeakMap`). For 1.2 s after it, a horizontal edge travels from the top of the map to the bottom; rows above the edge draw the new season, rows below the old one. The first `seasonChanged` of a reign (spring, year 1) does not sweep.
4. **Cursor.** If `viewOf(w).selected >= 0` draw `fx_cursor` centred on that plot, bouncing at 3 fps. Draw it in a second layer `landCursor` at z 60 so it sits above buildings.
5. **Reach.** If `view.preview` is set, draw the reach square of that kind around the selected plot (`rangeOf(w, kind)` plots each way, clipped to the map) as a 35%-alpha `GOLDLEAF.base` rect with a 1 px `GOLDLEAF.dark` border, in the `landCursor` layer under the cursor. For `farm` instead ring each water plot among the 8 neighbours with a 1 px `WATER.hot` frame; for `woodcutter` ring the forest neighbours with `GOLDLEAF.base`; for `fisher` ring orthogonal water plots.
6. Export `seasonShown(w): { season, sweepY }` (the season currently drawn and the sweep edge in px or null) so the town view can switch roofs to `_snow` in step with the sweep.
7. No allocations per frame in the draw path. Nothing reads or writes sim state other than `w.map.terrain`, `w.cal`, `w.time`.

## Tests
Unit-test the pure parts: shore-edge detection for a small map, sweep progress → which season a row draws, reach rect clipping at the map edges. Gallery section `tools/sections/land.ts`: every tile × season, the cursor, and a 10×12 render of Meadowham in each season.

## Acceptance criteria
- [x] All four seasons of Meadowham look distinct in the gallery, and winter is unmistakably snow (checked by eye in screenshots of the gallery; spring and summer differ only by flowers and a warmer fleck, as the art direction asks)
- [x] Forest crowns overlap the plot above without gaps or z-fighting (by eye, gallery and the running game)
- [x] The sweep runs once per season change and never on the first tick (unit tests; seen in the game at `?t=43` across autumn → winter)
- [x] Cursor and reach draw from `viewOf(w)` (set them by hand in the gallery to show it)
- [x] build, test, lint pass; committed (e2e smoke also passes)

## Out of scope
Buildings, lairs, walkers (T02, T03, T10). Snow and petal particles (T16). Selecting plots (T11).

## Contracts touched
Reads `sim/types.ts` (map constants), `sim/world.ts`, `game/view.ts`, `engine/events.ts` (`seasonChanged`).

## Contract changes
No contract file changed. Two sanctioned one-line edits outside Owns:
- `src/art/index.ts`: imports `./land.sprites`.
- `tests/ids.test.ts`: `tile` removed from `UNDRAWN_PREFIXES` (rule 6). T02 and T03 edit the same line, so expect a trivial merge conflict there and in `src/art/index.ts`.

`seasonShown` returns one field more than the ticket asked for (`from`); see Notes.

## Notes

### API for later tickets (all from `src/game/land/index.ts`)
- `landModule`: layers `land` (z 0) and `landCursor` (z 60). `init` listens to `seasonChanged`.
- `seasonShown(w): { season, from, sweepY }`. `season` is the season the land is turning to; `from` is the one still drawn below the edge (equal to `season` when nothing sweeps); `sweepY` is the edge in playfield px, or null. **The object is reused per world: read it, don't keep it.**
- `seasonAtRow(w, ty): Season`: the season plot row `ty` is drawn in this frame. **T10: use this for `_snow` roofs** (`seasonAtRow(w, b.ty) === 3`; for the hall use its lower row, `b.ty + 1`).
- `SWEEP_SECONDS` (1.2): T16's snow and petals should fall for this long after `seasonChanged`.
- Pure helpers, also exported: `shoreEdges(terrain, tx, ty)` (bits N=1, E=2, S=4, W=8, the frame order of `tile_shore`), `sweepEdge(elapsed)`, `rowSeason(ty, season, from, sweepY)`, `reachRect(tx, ty, range, out)`.
- Sprites (`src/art/land.sprites.ts`): `tile_meadow_<season>`, `tile_forest_<season>` (24×30, anchor bottom), `tile_rock_<season>` (24×24, anchor bottom), `tile_water_<season>` (winter has 1 frame), `tile_shore` (4 frames, each a strip inside a 24×24 cell, drawn centred on the water plot), `fx_cursor` (26×26, 2 frames). The file also exports the `OCHRE` and `RUST` ramps.

### Calls made (the user was away)
- **The sweep turns the map a row at a time**, as the ticket words it: a row switches when the edge passes its middle, so 12 steps in 1.2 s. No edge line is drawn. A pixel-exact edge (clipping) would be smoother but would not match roofs that can only switch whole.
- **"First `seasonChanged` of a reign" means the first one this world's land module hears**, whatever season it names, so a `?t=N` start does not sweep either. Before that event (and in a world built with `createWorld` alone, as the gallery's four still maps are) the land draws `w.cal.season`.
- **Forest and rock plots draw a meadow tile underneath**; the trees and crags are sprites with transparency on top. `tile_rock` is anchored at the bottom so both are drawn from the plot's bottom edge.
- **Water plots shimmer out of step** (`frame = shimmer + tx + ty`), so the river is not one tile repeated. The ticket only fixed the variant rule for ground tiles.
- **Snow caps are stamped by the same generator** that draws the crown or crag (a `snow` flag), then the ramp is swapped (crowns go a step darker in winter). The shapes are not redrawn.
- **Winter ground is brighter than rule 6's 45–65% value band** (`SNOW.light` base). The acceptance box asks for unmistakable snow, and the palette table gives `#e8f0f8` as winter ground.
- **`tile_shore` is one sprite for all seasons**, per the id list, so the sand lip stays sand-coloured beside ice.
- **No lip along the map's edge**: off-map counts as more water.
- **A reach of 0 draws nothing** (cot, tower and so on): just the cursor.
- **The cursor and the shimmer run on `w.time`.** `GameScene` stops stepping while `playUi.modal(w)` is true, so if T11 makes the build drawer modal the cursor will stand still (on its first frame or its second) while it is open. See Follow-ups.
- `SWEEP_SECONDS`, the shimmer rate and the cursor rate are constants in `src/game/land/`, not in `src/content/`: they are presentation timings and `content/` is outside this ticket.

### Follow-ups
- T11: if the drawer is modal and a still cursor looks wrong, the fix is a presentation clock (the layer gets only `w`, `r`, `alpha` today), which is a contract question for the coordinator.
- T10: lairs and buildings draw at z 40, above every crown. A building on the row above a forest plot will have its base overlapped by nothing (crowns are in the land layer), which is right for roofs but means a tall crown never hides a building behind it. If that looks wrong, the forest pass would have to move into T10's depth sort.
- Meadowham's forest reads as an orchard of single trees rather than a closed wood. Denser crowns are an art pass in `CROWNS` in `land.sprites.ts`.

### Not verified
- "No allocations per frame" is by reading the code (one shared `SpriteOpts`, one shared rect, ids built at import), not by a heap profile.
- Looked at in Chromium only (Playwright screenshots of the gallery at 4× and of the game at 390×844). Not seen on a phone.
- The `farm`, `fisher` and `woodcutter` rings and the clipped reach were seen in the gallery tour for one plot each, not for every edge case; `reachRect` clipping is unit-tested.
