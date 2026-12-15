# T02 — Building sprites
Status: done
Wave: 1 · Depends on: T00 · Blocks: T10, T11

## Goal
Every building in the game as a sprite, in its normal and snow-roofed form, plus the construction site, rubble and the small overlay sprites. Pure art: no game code.

## Owns
- `src/art/buildings.sprites.ts` (import it from `src/art/index.ts`: one line)
- `tools/sections/buildings.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/art-direction.md` → all Rules, Palette, "Buildings (T02)", Sprite sizes
- `docs/brief.md` → Look and sound
- `src/gfx/sprite.ts` (`defineSprite`, anchors, frames), `src/art/grid.ts`, `src/art/icons.sprites.ts`
- `../captain-blastroid/src/art/` for how larger multi-ramp sprites were composed (read-only reference; verify the path exists)

## Requirements
1. Define every id in art-direction → "Buildings (T02)" at the stated size and frame count, anchored bottom-centre: `bld_hall` (48×54), `bld_cot`, `bld_cot_2`, `bld_cot_3`, `bld_farm` (4 frames = spring, summer, autumn, winter), `bld_fisher`, `bld_woodcutter`, `bld_well`, `bld_alehouse`, `bld_market`, `bld_minster`, `bld_smithy`, `bld_tower`, `bld_lodge`, `bld_hide`, `bld_runestone`, `bld_site`, `bld_rubble`, and `fx_fire`, `fx_smoke`, `fx_haunt`, `fx_zzz`.
2. Each `bld_*` except `bld_site`, `bld_rubble` and `bld_farm` also exists as `<id>_snow` (e.g. `bld_cot_2_snow`, `bld_hall_snow`): the same grid with the thatch ramp swapped for `SNOW` on the roof's upper surfaces. Generate the variant from the same string grid with a different palette mapping rather than redrawing. `bld_farm` frame 3 is its winter look.
3. Style: cartoon, chunky, wonky (rule 7). 1 px outline in the darkest step of each material's ramp. Light from the top-left. Roofs are the biggest shape; each building must be recognisable at a glance by one prop (barrel, anvil, cross, antlers, fish rack, striped awning). The three house levels must read as the same house growing.
4. If the sprite compiler can't express something you need (e.g. per-sprite anchor), look for an existing option before adding one; an additive option to `defineSprite` is allowed and goes under Contract changes.
5. Gallery section: every sprite at 1× and 3×, normal beside snow, the four farm frames, and a mock street on meadow green: hall, three house levels, well, alehouse, minster, in a row with correct overlap.

## Tests
A test that every id above (and every `_snow` variant) is defined with the stated size (`getSprite`/`hasSprite`), and that each sprite uses only quantized colours.

## Acceptance criteria
- [x] Every listed id exists at the listed size and frame count (asserted in `tests/buildings.test.ts`)
- [x] In the gallery at 3×, a stranger could name each building (my own eye on Playwright screenshots of the gallery, not a stranger's; the hall's dragon finials read as gilded hooks more than dragons)
- [x] Snow variants differ only on the roof (asserted: same silhouette, every changed pixel is a `SNOW` colour, none in the bottom two rows)
- [x] No image files added
- [x] build, test, lint pass; committed

## Out of scope
Drawing buildings on the map, fire rules, smoke timing (T10). Drawer icons `icon_bld_*` (T04).

## Contracts touched
None (art only).

## Contract changes
None to the contracts. Two small edits outside Owns, both foreseen by the rules:
- `tests/ids.test.ts`: removed `bld` from `UNDRAWN_PREFIXES` (rule 6).
- `tests/buildings.test.ts`: new file, for the Tests section (the ticket names no path for it).

`defineSprite` needed no new option: `anchor: 'bottom'` already existed.

## Notes

**What exists.** Importing `src/art` registers:
- `bld_hall` (48×54, 2 frames: door dark, door glowing), `bld_cot`, `bld_cot_2`, `bld_cot_3`, `bld_fisher`, `bld_woodcutter`, `bld_well`, `bld_alehouse`, `bld_market`, `bld_minster`, `bld_smithy` (2 frames: forge low, forge hot), `bld_tower`, `bld_lodge`, `bld_hide`, `bld_runestone`, each also as `<id>_snow` with the same size and frame count.
- `bld_farm` (4 frames: 0 spring, 1 summer, 2 autumn, 3 winter; no `_snow`, use frame 3), `bld_site` (2 frames: one rafter, both rafters), `bld_rubble`. None of these three has a `_snow` id, so check `hasSprite(id + '_snow')` or special-case them.
- `fx_fire` (12×14, 3 frames), `fx_smoke` (6×6, 3 frames: small puff, full puff, thinning), `fx_haunt` (16×16, 2), `fx_zzz` (9×7, 2).

**Anchors.** Every `bld_*` and `fx_fire` is anchored bottom-centre: pass the x of the plot's centre and the y of its bottom edge (the hall: the centre and bottom of its 2×2). `fx_smoke`, `fx_haunt` and `fx_zzz` are anchored at their centre, since they float. Art-direction does not say where the overlays anchor; this was my call.

**Where the overlays sit well** (offsets from the building's anchor, as in the gallery's street): fire on the roof at about (−2, −16) and (+5, −20); smoke rising from about (+2, −height) upward in steps of 7 px, frames 0 → 1 → 2; zzz and the wisp just above the roof top.

**How they are made.** `src/art/buildings.sprites.ts` paints each building onto a cell grid with a few helpers (`thatch()` from a ridge profile, `wall()`, `door()`, `part()` which outlines a part's silhouette in the darkest step of its own ramp) and writes the result out as a string grid for `defineSprite`. A paint holds two colours, usual and winter, so each building is one grid registered twice with two palettes, as the ticket asks. Only roof tops use two-colour paints (`capped(ramp)`); the eave row keeps its thatch colour so a white roof still has a gold lip.

**Calls I made**
- Snow maps a step brighter than the ramp it covers (dark → `SNOW.base`, base → `SNOW.light`, light and hot → `SNOW.hot`, outline → `SNOW.outline`). A straight ramp swap left the roofs grey-blue.
- Buildings without thatch still get snow on their top surfaces: the market's awning, the tower's parapet and platform, the minster's bell-cote, the smithy's chimney cap, the hide's turf, the top of the runestone.
- The hide's turf uses the `FOREST` ramp, not `MEADOW`, so it does not vanish into the grass.
- The hall is drawn side-on with crossed horns at both gable ends; the finials are gilded so they stand out from the beams.
- The minster is drawn gable-end on (cross, bell-cote, round window), since that is what makes a church read at 24 px.
- The fisher's hut stands over a strip of water drawn inside its own sprite; the runestone stands on a small grass mound. Both stay as they are in the snow variant (only roofs change), so on snow ground the mound is a green patch.
- `fx_zzz` is dark woad blue, not white: white disappears against snow roofs.
- `fx_smoke` has no outline, so it reads as smoke and not as a stone.
- `bld_rubble` uses one colour outside the named ramps, a charred `#181010` (quantized), for burnt posts.

**Not done / to know**
- `../captain-blastroid/src/art/` does not exist (that repo has no `src/art`), so nothing was taken from it.
- The gallery section draws its own 1× and 3× canvases and ignores the page's zoom buttons.
- Judged by eye from Playwright screenshots of `tools/gallery.html` (the Buildings section and the two mock streets). Not seen on a phone, and not seen on T01's real terrain tiles, which did not exist yet.
- `npm run e2e` was not run: this ticket adds no game code.
