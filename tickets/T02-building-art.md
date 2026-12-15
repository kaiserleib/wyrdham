# T02 — Building sprites
Status: todo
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
- [ ] Every listed id exists at the listed size and frame count
- [ ] In the gallery at 3×, a stranger could name each building
- [ ] Snow variants differ only on the roof
- [ ] No image files added
- [ ] build, test, lint pass; committed

## Out of scope
Drawing buildings on the map, fire rules, smoke timing (T10). Drawer icons `icon_bld_*` (T04).

## Contracts touched
None (art only).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
