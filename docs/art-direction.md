# Art Direction — Wyrdham

A cartoon burh on a page of vellum. The map is a bright top-down patchwork; buildings are drawn front-on and a little too tall, with fat thatch and crooked timber; people are tiny with big heads. Around it the interface is an illuminated manuscript: cream vellum, ink, gold leaf, madder red, interlace knots. What must always read at a glance: **which plot is selected, what is on fire, where the foes are.** Everything is drawn in code at 240×400 logical px: string-grid pixel maps compiled by `src/gfx/sprite.ts`. **No image files.**

## Rules
1. **15-bit color.** Every palette color is representable in SNES BGR555 (each channel a multiple of 8). `gfx/palette.ts` provides `snes()` to quantize, and a test asserts every palette entry is quantized.
2. **Ramps, not colors.** Each material is a ramp (`outline → dark → base → light → hot`), shaded with the **light from the top-left**. Re-skin a sprite by swapping its ramp (`rampPal()` in `src/art/grid.ts`): that is how winter roofs and the three house levels are made.
3. **Outlines.** 1 px, the darkest step of the sprite's own ramp, never pure black. Buildings and walkers are fully outlined; terrain tiles are not outlined at all.
4. **No anti-aliasing, no sub-pixel drawing.** Integer coordinates only.
5. **Hit flash.** Foes, heroes and buildings flash all-white for 2 frames when hit (`{ flash: true }`).
6. **Readability hierarchy** (most to least contrast): selection cursor and fire > foes > heroes > buildings > folk > terrain. Terrain stays low-contrast and mid-value so that everything standing on it pops; this game is bright, so the scaffold's "backgrounds ≤ 35% value" rule does not apply. Terrain value stays between 45% and 65%.
7. **Chunky and wonky.** Roof lines sag by a pixel, doors lean, chimneys smoke. Nothing is ruler-straight except the UI frames.
8. **Anchors.** Buildings and walkers are drawn with their feet on the plot: anchor bottom-centre. A building sprite is 24 wide and up to 32 tall, so its roof overlaps the plot behind. Draw order is by `y` of the feet (back to front).

## Palette

Defined in `src/gfx/palette.ts` as ramps (five steps each unless noted). Hex values are pre-quantize.

| Ramp | Base | For |
|---|---|---|
| `MEADOW` | `#6cb040` | grass, with a lighter fleck and a darker tuft |
| `FOREST` | `#2c7838` | tree crowns; trunk uses `OAK` |
| `WATER` | `#3890d0` | river and sea, 2-frame shimmer |
| `ROCK` | `#8c8478` | crags, the cave |
| `THATCH` | `#e0b040` | roofs |
| `OAK` | `#885028` | timber, trunks, boats |
| `WATTLE` | `#d8c8a0` | daubed walls |
| `MADDER` | `#c03828` | red cloth, shields, raiders' sails, bad news |
| `WOAD` | `#3858a8` | blue cloth, heroes' cloaks |
| `IRON` | `#98a0b0` | helmets, axes, the smithy |
| `GOLDLEAF` | `#f0c030` | coins, torcs, halos, good news, UI gilding |
| `VELLUM` | `#f0e4c0` | UI panels (steps: edge `#a08858`, shade `#d8c898`, base, light `#f8f0d8`) |
| `INK` | `#382818` | UI text and frames (never pure black) |
| `SNOW` | `#e8f0f8` | winter ground and roofs (shade `#b0c8e0`) |
| `WIGHT` | `#70e0b0` | barrow-light: wights, haunting, the Barrow-King |
| `FROST` | `#a0e0f8` | Hrimfang, frost breath |
| `FLAME` | `#f87820` | fire (with `GOLDLEAF.hot` cores) |
| `SKIN` | `#f0b890` | faces and hands (3 steps) |

Background base and `themeColor` (in `game.config.json`, `index.html`, the manifest, `capacitor.config.ts`): `#382818` (ink). The letterbox around the canvas is ink.

**Seasons** recolour the land, not the sprites: spring is the base meadow with flower flecks (white, madder); summer is the base with a warmer light step; autumn swaps `MEADOW` for an ochre ramp (base `#c8a040`) and gives forest crowns a rust ramp (base `#c06828`); winter swaps the ground for `SNOW`, puts snow caps on crowns and roofs (`_snow` variants), and freezes the water's shimmer to a pale still tile.

## Sprite list (ids are a contract)

Prefixes: `tile_` land, `bld_` buildings, `lair_`, `folk_`, `hero_`, `foe_`, `fx_`, `icon_`, `ui_`. Sizes are width × height. "×4 seasons" means ids suffixed `_spring`, `_summer`, `_autumn`, `_winter`.

### Land (T01) — 24×24, no outline
| Id | Frames | Notes |
|---|---|---|
| `tile_meadow_<season>` | 2 variants (frame = (tx*7+ty*13) % 2) | grass with flecks |
| `tile_forest_<season>` | 2 variants | drawn 24×30, anchor bottom: three round crowns overlapping the plot above |
| `tile_water_<season>` | 2 (shimmer, 1.5 fps) | winter: 1 still frame |
| `tile_rock_<season>` | 2 variants | crags; snow caps in winter |
| `tile_shore` | 4 (N, E, S, W edge strips, 24×4 or 4×24 drawn over water where it meets land) | a pale sand lip |
| `fx_cursor` | 2 (bounce) | 26×26 gold corner brackets around the selected plot |
| `fx_reach` | 1 | not a sprite: reach squares are drawn as 35%-alpha `GOLDLEAF` rects with a 1 px border |

### Buildings (T02) — 24 wide, anchor bottom-centre; each also as `<id>_snow`
| Id | Size | Frames | Notes |
|---|---|---|---|
| `bld_hall` | 48×54 | 2 (door glow) | long mead hall, crossed gable horns, dragon-head finials, round shields along the wall |
| `bld_cot` | 24×24 | 1 | one-room hut, thatch to the ground |
| `bld_cot_2` | 24×28 | 1 | croft: daubed walls, a fenced patch |
| `bld_cot_3` | 24×32 | 1 | longhouse: tall gable, carved posts, a shield over the door |
| `bld_farm` | 24×24 | 4 (one per season: green shoots, tall gold wheat, stooks, bare furrows) | a field with a tiny byre |
| `bld_fisher` | 24×26 | 1 | hut on stilts with a drying rack of fish |
| `bld_woodcutter` | 24×26 | 1 | open shed, log pile, axe in a stump |
| `bld_well` | 24×24 | 1 | stone ring, little roof, bucket |
| `bld_alehouse` | 24×30 | 1 | barrel by the door, a bush on a pole |
| `bld_market` | 24×26 | 1 | striped awning (madder and vellum), baskets |
| `bld_minster` | 24×34 | 1 | tiny stone church, wooden bell-cote, a cross |
| `bld_smithy` | 24×28 | 2 (forge glow) | open forge, anvil |
| `bld_tower` | 24×40 | 1 | timber watchtower with a brazier |
| `bld_lodge` | 24×30 | 1 | stout hall, crossed axes over the door |
| `bld_hide` | 24×26 | 1 | low turf-roofed hut, antlers, a bow rack |
| `bld_runestone` | 24×30 | 1 | tall grey stone, a red serpent band of runes |
| `bld_site` | 24×24 | 2 | construction: posts, a ladder |
| `bld_rubble` | 24×24 | 1 | charred posts (shown 10 s where a building was destroyed) |
| `fx_fire` | 12×14 | 3 | flames, drawn on a building below 60% hp (two below 30%) |
| `fx_smoke` | 6×6 | 3 | hearth smoke puff; rises from every house in winter |
| `fx_haunt` | 16×16 | 2 | a pale green wisp over a haunted house |
| `fx_zzz` | 9×7 | 2 | over a building with no workers |

### Lairs (T03) — 24 wide, anchor bottom-centre
| Id | Size | Notes |
|---|---|---|
| `lair_den` | 24×24 | a dark hole under roots, bones; `lair_den_cleared`: boarded over |
| `lair_barrow` | 24×24 | a green mound with a stone doorway glowing `WIGHT`; `_cleared`: dark, a cross planted on top |
| `lair_cave` | 24×26 | a cave mouth in rock, a huge footprint; `_cleared`: rocks piled in the mouth |

### Folk, heroes, foes (T03) — anchor bottom-centre, face right (flip for left)
| Id | Size | Frames | Notes |
|---|---|---|---|
| `folk_man`, `folk_woman`, `folk_monk` | 6×8 | 2 walk | big head, tunic in a muted colour; 3 tunic ramps via `rampPal` (`_a`, `_b`, `_c` suffix on man and woman) |
| `hero_huscarl` | 10×12 | 2 walk + 2 strike (`_hit`) | iron helm, round madder shield, axe; level 2 and 3 as `hero_huscarl_2`, `_3` (woad cloak, then gold helm) |
| `hero_hunter` | 10×12 | 2 walk + 2 shoot (`_hit`) | green hood, long bow; `_2`, `_3` likewise |
| `hero_fyrd` | 8×10 | 2 walk + 2 strike | a farmer with a spear and a pot lid |
| `foe_wolf` | 12×8 | 2 run | grey, yellow eye |
| `foe_wight` | 10×12 | 2 drift | pale green, hollow eyes, trailing rags, no feet |
| `foe_raider` | 10×12 | 2 walk + 2 strike | horned helm (it's a cartoon), madder-and-white shield |
| `foe_ettin` | 16×20 | 2 walk + 2 smash | two heads arguing, a tree for a club |
| `foe_boat` | 24×16 | 2 (bob) | dragon prow, striped madder sail; drawn on a landing plot while a party is ashore |
| `foe_greyback` | 20×14 | 2 run | huge, white-maned, scarred |
| `foe_barrowking` | 14×18 | 2 drift | crowned wight, rusted sword, `WIGHT` glow |
| `foe_skarde` | 14×16 | 2 walk + 2 strike | red beard, red cloak, two axes |
| `foe_grumgrim` | 22×26 | 2 walk + 2 smash | bigger ettin, one head asleep |
| `foe_hrimfang` | 40×24 | 2 flap (air) + `foe_hrimfang_perch` 32×24, 2 frames (breath) | ice-blue wyrm; `fx_shadow` 28×8 ellipse under it in the air |
| `fx_arrow` | 6×2 | 1 (16 rotations) | drawn along the shot line for 0.12 s, turned to it |
| `fx_frost` | 8×8 | 3 | frost breath puffs |
| `fx_eyes` | 5×2 | 2 (blink) | yellow eyes at the forest edge before wolves come |

### Icons and UI (T04)
| Id | Size | Notes |
|---|---|---|
| `icon_food` (loaf), `icon_wood` (log), `icon_silver` (coin), `icon_folk` (head) | 9×9 | top bar |
| `icon_mood_good`, `icon_mood_ok`, `icon_mood_bad` | 9×9 | faces: ≥ 60, 30..59, < 30 |
| `icon_season_spring|summer|autumn|winter` | 9×9 | flower, sun, leaf, snowflake |
| `icon_ceorls` (sheaf), `icon_thegns` (helm), `icon_monks` (cross) | 11×11 | faction badges |
| `icon_torc_0..3` | 15×11 | empty, bronze, silver, gold torc |
| `icon_doom_feast|fyrd|geld|tithe` | 13×13 | horn, spear, purse, chest |
| `icon_heirloom_<id>` | 15×15 | five heirlooms |
| `icon_bld_<kind>` | 13×13 | one per buildable kind, for drawer buttons (a reduced version of the building) |
| `icon_pause`, `icon_speed_1`, `icon_speed_2`, `icon_close`, `icon_lock`, `icon_tick`, `icon_cross` | 9×9 | controls |
| `ui_knot` | 9×9, 2 frames | interlace corner knot for panels (drawn at 4 corners with flips by `kit.panel`) |
| `ui_shield` | 52×52, 3 frames (madder, woad, green: DOOMS, SPEED, CHARTER) | round shield boss used as the backdrop of the three bottom-bar buttons (the bar buttons are 74×52: shield centred, label under) |
| `ui_cursor` | 7×7 | menu arrow (in the scaffold; recolour to ink) |
| `ui_logo_helm` | 48×44 | a Sutton-Hoo-style helmet for the title |
| `ui_banner` | 216×56 | not a sprite: shire banners are panels with the torc icon and a 40×40 thumbnail of the shire's map drawn from its terrain (2 px per plot would be 20×24; use 3 px: 30×36) |

## Sprite sizes
| Thing | Size (px) | Notes |
|---|---|---|
| Plot | 24×24 | |
| Building | 24 × 24..40 | feet on the plot's bottom edge, 0 px side margin |
| Hall | 48×54 | 2×2 plots |
| Folk | 6×8 | purely decorative; never tapped |
| Hero, ordinary foe | 10×12 | tap radius 10 px |
| Ettin / terrors | 16×20 … 40×24 | |

## Backgrounds
The land layer draws, in order: the ground tile of every plot for the current season; shore lips; then forests and rocks back to front (so crowns overlap the plot behind). **The winter sweep:** on a season change the land layer cross-fades by a moving edge: a horizontal line travels from the top of the map to the bottom in 1.2 s; plots above it draw the new season, plots below the old. Snow (winter) and petals (spring) fall as particles over the map during the sweep and, for snow, lightly all winter. All presentation randomness comes from a presentation rng (`createRng(seed + '#fx')`), never `world.rng`.

## Motion and juice (the fx ticket)
| Event | Reaction |
|---|---|
| `buildingPlaced` | dust puff at the plot; `build_place` |
| `buildingFinished` | the sprite pops (scale-free: drawn 2 px higher for 3 frames, then settles), 6 gold sparkles; `build_done` |
| `houseChanged` up | white flash, 10 sparkles rising, popup "CROFT!" / "LONGHOUSE!"; down: grey puff, popup "…" |
| `tithePaid` | coin popups "+N" float up from the hall; `coins` |
| production | no popups (too frequent); the top bar number ticks |
| `folkArrived` / `folkLeft` | a walker enters from / exits to the nearest map edge |
| `hit` | 3 sparks; damage popup only for hits ≥ 8 |
| `shot` | arrow sprite along the line for 0.12 s; frost: puffs along the line |
| `buildingDamaged` | shake 1 px 0.1 s, flash, embers; fire per the fire rule |
| `buildingDestroyed` | shake 3 px 0.3 s, hitstop 0.08 s, 16 embers and smoke, rubble for 10 s; `burn` |
| `foeDied` | a puff in the foe's colour; terror: shake 3 px 0.5 s, hitstop 0.12 s, 30 sparkles |
| `heroLeveled` | gold ring expanding from the hero, popup "LEVEL 2" |
| `terrorArrived` | a 2 s banner across the map: the terror's name in big letters on madder |
| `seasonChanged` | the sweep; the top bar's season icon flips |
| `charterGoalMet` | toast "CHARTER: 20 FOLK ✓" in gold; `goal` |
Shake is capped at 3 px (`SHAKE_MAX`); hitstop at 0.12 s.

## Typography
An **8 px bitmap font** (`'ui'`) and a **small HUD font** (`'small'`), both glyph grids in code (`src/gfx/font.ts`): uppercase, digits, punctuation. On vellum, text is `INK` with **no drop shadow**; over the map (popups, banners) it is light with the 1 px shadow. The logo is hand-drawn uncial-style capitals as a sprite or big-text routine, separate from the UI font. Do not change the UI font's shapes.

## UI
- **Panels** (`ui/kit`): a `VELLUM.base` fill, a 1 px `INK` frame, a 1 px `VELLUM.edge` inner line, and `ui_knot` at the four corners. Sheets are panels 240 wide whose top edge has a small gold tab.
- **Buttons**: vellum-light fill, ink frame, 2 px `VELLUM.edge` bottom lip; pressed = lip gone and 1 px down; disabled = 50% blend to `VELLUM.shade`, ink at 40%; primary (RAISE, POST, petition yes) = `GOLDLEAF` fill; danger (RAZE confirm) = `MADDER` fill with light text. The keyboard highlight is a 1 px `MADDER` frame outside the button.
- **Top bar**: vellum strip with an ink bottom rule; numbers in ink; a number flashes madder for 0.5 s when a `cost` rejection names it.
- **Chronicle strip**: ink-on-vellum single line, tone-coloured first character (a small diamond).
- **Tap targets**: every button is at least 28 logical px in its smaller dimension (≈ 44 CSS px on a 390 px wide phone); plots are 24 px and only ever select.

## App icon
The mead hall's gable with its crossed horns over a round madder shield, on meadow green. Composed in code (`tools/pwa/icons.ts` → `renderScene()`): `bld_hall` with its hearth lit, in front of a 60 px shield drawn to `ui_shield`'s design (the 52 px sprite would be hidden behind the 48 px hall). 64×64 art pixels, with a maskable variant inside the 80% safe zone. The field is meadow green; the splash and the browser chrome use the theme colour `#382818`.
