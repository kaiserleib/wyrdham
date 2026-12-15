# T01 — Land: terrain tiles, seasons, cursor and reach
Status: todo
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
- [ ] All four seasons of Meadowham look distinct in the gallery, and winter is unmistakably snow
- [ ] Forest crowns overlap the plot above without gaps or z-fighting
- [ ] The sweep runs once per season change and never on the first tick
- [ ] Cursor and reach draw from `viewOf(w)` (set them by hand in the gallery to show it)
- [ ] build, test, lint pass; committed

## Out of scope
Buildings, lairs, walkers (T02, T03, T10). Snow and petal particles (T16). Selecting plots (T11).

## Contracts touched
Reads `sim/types.ts` (map constants), `sim/world.ts`, `game/view.ts`, `engine/events.ts` (`seasonChanged`).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
