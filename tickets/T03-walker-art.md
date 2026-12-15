# T03 — Folk, heroes, foes, terrors and lairs sprites
Status: done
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
- [x] Every listed id exists at the listed size and frame count
- [x] Each foe is identifiable at 1× on both meadow and snow backgrounds in the gallery
- [x] Each lair differs clearly from its `_cleared` form
- [x] build, test, lint pass; committed

## Out of scope
Any movement or behaviour (T10, T13, T14, T18).

## Contracts touched
None (art only).

## Contract changes
None to the code contracts. One allowed edit outside Owns: `tests/ids.test.ts` → `UNDRAWN_PREFIXES` loses `folk`, `hero`, `foe`, `lair` (rule 6). `src/art/walkers.test.ts` is new (the ticket's test, beside the source).

## Notes
**Ids** (all anchored `bottom`, facing right; draw with `flipX` for left). Sizes and frame counts are pinned by `src/art/walkers.test.ts`.
- Folk, 6×8, 2 walk frames: `folk_man_a|b|c`, `folk_woman_a|b|c`, `folk_monk`. There is no bare `folk_man` / `folk_woman`: the art-direction table names the family, the ticket names the ids.
- Heroes: `hero_huscarl`, `hero_huscarl_2`, `hero_huscarl_3`, `hero_hunter`, `hero_hunter_2`, `hero_hunter_3` (10×12), `hero_fyrd` (8×10): 2 walk frames each. The sprite for a hero is `HEROES[kind].sprite + (level > 1 ? '_' + level : '')`; the fyrd has no levels.
- `<id>_hit` exists for every hero id above and for `foe_raider`, `foe_ettin`, `foe_skarde`, `foe_grumgrim`: frame 0 is the wind-up (axe or club raised, bow drawn), frame 1 the blow (or the loose). Same size as the walk sprite, so swapping ids does not move the feet. Wolves, wights, Greyback, the Barrow-King and Hrimfang have no `_hit`; their walk frames serve.
- `foe_boat` 24×16: frame 1 is frame 0 one pixel lower (the bob).
- `foe_hrimfang` 40×24: frame 0 wings up, frame 1 wings down. `foe_hrimfang_perch` 32×24: frame 0 jaws shut, frame 1 open (alternate them while it breathes).
- `fx_shadow` 28×8, `fx_arrow` 6×2, `fx_frost` 8×8 ×3 (small puff, big puff, scatter), `fx_eyes` 5×2 ×2 (open, blink): **centre-anchored**, unlike the walkers. `fx_shadow` is a checker of ink rather than a translucent ellipse, because a grid sprite has no alpha; draw it with `alpha` if you want it fainter.
- Lairs, 1 frame: `lair_den`, `lair_barrow` (24×24), `lair_cave` (24×26), each with `_cleared`.

**Calls made while the user was away**
- Outlines are added by `inked()` (exported from `walkers.sprites.ts`) *inside* the stated size, not by `defineSprite`'s `outline` option, which would grow every sprite by 2 px. So the coloured figure is 1 px smaller on each side than its box and the bottom row is ink: feet sit on the anchor line.
- Contrast order (rule 6) is carried by the ink: foes use the near-black `OUTLINE`, heroes a dark brown, folk plain `INK` with cloth mixed toward grey. Wights and the Barrow-King are outlined in `WIGHT.outline`.
- Hero levels are palette swaps of one grid: the cloak pixels (`7 8 9`) are plain cloth at level 1 and `WOAD` from level 2; the helm pixels (`1 2 3`) turn gold at level 3. On the hunter `1` is the hood's trim.
- Ettin hide is a sallow green (tan mixed with `FOREST`): in tan the two heads read as one teddy bear. The ettin's heads differ in hair (dark, fair) and take turns shouting between walk frames. Grum (left head) sleeps; Grim wears a gold torc; their tunic is madder so the terror is not mistaken for an ordinary ettin.
- Hrimfang's body is the middle of the `FROST` ramp (base and a base/dark mix) with a `FROST.hot` belly; with `FROST.light` on top it vanished on snow.
- Wolf fur is `STEEL` rather than the warm `ROCK` grey, so wolves do not blend with crags.
- The den shows a pair of eyes and bones; cleared it is boarded and both are gone. The cave's footprint is stamped after the outline (it is a mark on the ground) and is removed when cleared.

**Verified by eye** (Playwright screenshots of the gallery section "Walkers and lairs", both frames, on meadow and on snow, 1× and 4×). **Not verified:** the sprites in the running game (T10 draws them), the hit flash on each, and `npm run e2e` was not run (no game code changed).

**Weak spots, if someone has an hour:** the hunter's loosed arrow is 1 px and easy to miss; folk are about as much as 6×8 allows (a head, a blob of cloth, two legs); the cave footprint reads as a paw print rather than a foot at 1×; Hrimfang's wings-down frame is muddier than wings-up.
