# T03 — Folk, heroes, foes, terrors and lairs sprites
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T10, T18

## Goal
Everything that walks, flies or lurks, as sprites: the folk, the three hero kinds with their level looks, the four foes, the five terrors, the raiders' boat, the three lairs and the combat overlay sprites. Pure art.

## Owns
- `src/art/walkers.sprites.ts`, `src/art/lairs.sprites.ts` (import both from `src/art/index.ts`)
- `tools/sections/walkers.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/art-direction.md` → Rules, Palette, "Lairs (T03)", "Folk, heroes, foes (T03)"
- `docs/design.md` → Foes, Terrors (to know what each does and so what it should look like)
- `src/gfx/sprite.ts`, `src/art/grid.ts`, `src/art/icons.sprites.ts`

## Requirements
1. Define every id in those two tables at the stated size and frames, anchored bottom-centre, facing right: `folk_man_a|b|c`, `folk_woman_a|b|c`, `folk_monk`; `hero_huscarl`, `hero_huscarl_2`, `hero_huscarl_3`, `hero_hunter`, `_2`, `_3`, `hero_fyrd`, each with a `_hit` sprite (2 frames) for striking or shooting, e.g. `hero_huscarl_2_hit`; `foe_wolf`, `foe_wight`, `foe_raider` + `foe_raider_hit`, `foe_ettin` + `foe_ettin_hit`, `foe_boat`, `foe_greyback`, `foe_barrowking`, `foe_skarde` + `foe_skarde_hit`, `foe_grumgrim` + `foe_grumgrim_hit`, `foe_hrimfang` (40×24, 2 flap frames), `foe_hrimfang_perch` (32×24, 2 frames), `fx_shadow`, `fx_arrow`, `fx_frost` (3 frames), `fx_eyes` (2 frames); `lair_den`, `lair_barrow`, `lair_cave`, each with `_cleared`.
2. Big heads, readable silhouettes at 1×. Foes are higher-contrast than heroes, heroes than folk (rule 6). Wights and the Barrow-King use the `WIGHT` ramp and have no feet. Raiders wear horned helmets on purpose. The ettin's two heads face each other; Grum-and-Grim has one head asleep. Hrimfang is `FROST` blue with a paler belly.
3. Hero levels: level 2 adds a `WOAD` cloak, level 3 a gold helm (huscarl) or gold-trimmed hood (hunter). Make them by palette or small grid edits of the level-1 grid.
4. Gallery: all sprites at 1× and 4× with frames animating, a size line-up (folk, hero, wolf, raider, ettin, each terror) on meadow green and on snow.

## Tests
A test that every id above is defined with the stated size and frame count.

## Acceptance criteria
- [ ] Every listed id exists at the listed size and frame count
- [ ] Each foe is identifiable at 1× on both meadow and snow backgrounds in the gallery
- [ ] Each lair differs clearly from its `_cleared` form
- [ ] build, test, lint pass; committed

## Out of scope
Any movement or behaviour (T10, T13, T14, T18).

## Contracts touched
None (art only).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
