# T10 — Town view: buildings, walkers, foes and heroes on the map
Status: done
Wave: 2 · Depends on: T01, T02, T03 · Blocks: T16, T17

## Goal
Everything standing or moving on the map is drawn: buildings with their overlays, lairs, decorative folk, heroes, foes and boats, depth-sorted, with snow roofs in step with the land's winter sweep. Replaces the stub in `src/game/townview/`.

## Owns
- `src/game/townview/**`
- `tools/sections/townview.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/art-direction.md` → Rules 5, 6, 8; Buildings, Lairs, Folk/heroes/foes tables; Motion and juice (fire rule)
- `docs/design.md` → Playfield, Foes, Terrors (Hrimfang's flight)
- `src/game/land/` (exports `seasonShown`), `src/game/view.ts`

## Requirements
1. `export const townviewModule: GameModule`, presentation only (reads the world, never writes it). Layers: `town` z 40 and `sky` z 65.
2. **Depth sort.** One pass per frame builds a draw list of buildings, lairs, walkers, heroes, ground foes and boats keyed by feet `y` (a building's feet are its plot's bottom edge; the hall's, its lower row) and draws back to front. Use a preallocated array and an insertion sort; no per-frame allocation.
3. **Buildings**: sprite `BUILDINGS[kind].sprite` (+ `_2`/`_3` by house level; + `_snow` when `seasonShown` says the building's row is in winter; `bld_farm` frame = season). Under construction: `bld_site`. Flash white for 2 frames on `buildingDamaged` (per-world state via events). Overlays: `fx_fire` ×1 below 60% hp, ×2 below 30%; `fx_haunt` while `hauntT > 0`; `fx_zzz` over a finished building with `workers > 0` and `staff === 0` (not during the fyrd); `fx_smoke` puffs rising from every house in winter and from the hall always; a thin hp bar under any building below full hp. `bld_rubble` for 10 s where a building was destroyed (`buildingDestroyed`).
4. **Preview rings.** When `view.preview` is set, ring (1 px `GOLDLEAF.hot` frame around the plot) every existing building the previewed kind would affect from `view.selected`: for well/alehouse/minster/market → houses within its range; for a cot → every well, alehouse, minster and market whose range covers the plot.
5. **Lairs**: `LAIRS[kind].sprite` or `_cleared`; a hp bar when hurt; a small gold coin marker with the silver amount above any lair or foe that has a bounty (`w.bounties`).
6. **Decorative folk.** `min(12, ceil(town.folk / 3))` walkers (`folk_*`, a few monks only if a minster stands) wander between random finished buildings at 14 px/s, pausing 1–3 s at each, using a presentation rng (`createRng(seed + "#folk")`). During the fyrd they all stand still at the hall. On `folkArrived` one walks in from the nearest map edge; on `folkLeft` one walks out. They are never part of the sim and never tapped.
7. **Heroes and foes**: draw each active pool entry at `lerp(prev, cur, alpha)` with its sprite (hero level suffix; `_hit` variant while `attackT` was reset in the last 0.2 s: track per id), `flipX` by `facing`, flash while `flashT > 0`, 2-frame walk from `t`. Hero name in the small font above heroes of level ≥ 2. A thin hp bar above any hero or foe below full hp; terrors get a 60 px bar with their name centred at the top of the map instead. `foe_boat` bobbing on each landing plot while any raider or Skarde's crew that came from it is alive (derive from foes with `lairId === 0` and kind raider/skarde: one boat per landing in use; ask the foes ticket's notes for how the landing is recorded, else show boats on all landings while raiders are ashore). `fx_eyes` blinking on forest plots next to the den during the last 3 days of autumn if the den is not cleared.
8. **Hrimfang** (`sky` layer, z 65): in state `air` draw `foe_hrimfang` 30 px above its `y` with `fx_shadow` at its feet position; perched: `foe_hrimfang_perch` in the sorted list.
9. Export `pickAt(w, x, y): { type: "foe" | "hero"; id: number } | null` (nearest active foe or hero within 10 px of a playfield point, foes first) for the play UI.

## Tests
Unit tests: the sort order for a small scene; sprite id selection (level, snow, site, farm season); overlay rules by hp; `pickAt`. Gallery section: a staged Meadowham with one of every building in summer and winter, damaged and haunted examples, each foe and hero walking, a boat, Hrimfang in the air and perched.

## Acceptance criteria
- [x] In `npm run dev` (port 5110, `?mute`), a town built by hand through the console (`issue`) draws correctly and sorts correctly as walkers pass behind and in front of buildings (17 buildings raised by `issue` on Meadowham, judged from screenshots; the sort itself is pinned by unit tests. Foes and heroes were only seen staged in the gallery: nothing spawns them in the game until T13/T14)
- [x] Snow roofs follow the sweep line (screenshot mid-sweep, and a unit test)
- [x] No per-frame allocations (30 s of play with `?perf`: heap after a forced GC grew 88 KB for the whole game, in headless Chromium at ~10 fps; the town view alone, 20 000 updates and draws of a busy staged scene with no GC between: 0.05 to 0.66 MB, i.e. 2 to 33 bytes a frame, which is noise rather than a per-frame object. Not measured on a phone)
- [x] build, test, lint pass; committed (`npm run e2e` on port 5160 passes too)

## Out of scope
Particles, popups, banners (T16). The cursor and reach square (T01, done). Top and bottom bars (T11).

## Contracts touched
Reads the world; listens to `buildingDamaged`, `buildingDestroyed`, `folkArrived`, `folkLeft`.

## Contract changes
None to the contract files. Three things the docs don't say yet (docs are outside this ticket's paths, so they are for the coordinator):
- `townviewModule` has a **system** as well as layers. It runs last in the tick (the module is after the sim in `MODULES`), touches only the module's own per-world state, and is not in `SIM_MODULES`, so headless runs and the determinism hash never see it.
- Its layers are `town` z 40 and `sky` z 65, as this ticket asks. `docs/tech-stack.md` still says "townview (…, z 40–50)" and lists "walkers 50": walkers are in the one sorted pass at z 40, and nothing draws at 50.
- It also listens to `buildingFinished` (the 2 px pop, see Notes) and `foeSpawned` (which landing a boat lies at), beyond the four events listed under "Contracts touched".

## Notes

**API for later tickets** (all from `src/game/townview`):
- `pickAt(w, x, y): { type: 'foe' | 'hero'; id } | null` for T17. The distance is measured to the middle of the body, not the feet: `(x, y - r)`. The radius is `PICK_RADIUS` (10) plus `r - 5` for big foes (ettin 13, Grum-and-Grim 16, Hrimfang 17). Hrimfang in the air is picked where it is drawn, `AIR_LIFT` (30) px up. Foes win over heroes. It allocates its result, so call it on a tap, not every frame.
- `previewTouches(w, kind, b, tx, ty)`: would a `kind` raised on that plot touch building `b`. It is what the rings use; T11 can use it for a card line ("3 houses in reach").
- `buildDrawList(w)`, `buildingSprite`, `buildingFrame`, `heroSprite`, `foeSprite`, `lairSprite`, `fireCount`, `showsZzz`, `showsSmoke`, `folkWanted`, `walkerCount(w)`: pure pieces, exported mainly for tests and tools.

**What the sim tickets need to know**
- **T13 / T14: a blow is seen through `attackT`.** The `_hit` pose shows for `HIT_SECONDS` (0.2) after `attackT` jumps up by more than 0.05 in one tick, so reset it to `attackEvery` when the blow lands and count it down. A raised arm (frame 0 of `_hit`) shows in the last 0.15 s before a blow, but only while the walker is standing still and has a target (a foe in `fight` or `act`; a hero with `targetFoe` or `targetLair` set).
- **T13 / T14: set `prevX/prevY` every tick, and `t` and `facing`.** A walker whose position did not change this tick stands on frame 0; wolves, wights and the other foes with no `_hit` sprite keep animating while still.
- **T13 / T18: boats.** `partyLanding` did not exist when this was built, so the view works it out itself: on `foeSpawned` for a `raider` or `skarde` it remembers the landing nearest the spawn point, and a boat lies at that landing while any of them with `lairId === 0` is alive. A sea-wolf that was never announced by `foeSpawned` puts a boat at every landing. So: spawn the party at (or near) its landing plot and emit `foeSpawned`; no call into the town view is needed. If raiders ever come from a lair id, they get no boat.
- **T18: Hrimfang.** In state `air` it is drawn `AIR_LIFT` (30) px above its `y` with the shadow at `y` (sky layer, over everything). In any other state it is `foe_hrimfang_perch` in the sorted list, jaws working while the state is `act`. Put its `x, y` at the **feet of the building it sits on** (plot centre, plot bottom edge) and `targetTile` on that building's plot: the view then lifts it `PERCH_LIFT` (10) px onto the roof. With no building under `targetTile` it sits on the ground at `y`.
- **T18: the terror bar** (name and a 60 px bar at the top of the map, sky layer) is drawn for the first active foe whose def has `terror: true`; terrors get no small bar over their heads.
- **T16:** the "pop" of a finished building (2 px up for 3 ticks) is done here on `buildingFinished`, since only this module draws buildings: T16 adds the sparkles and the sound. The white flash on `buildingDamaged` (2 ticks) and the rubble (10 s, `bld_rubble`, gone at once if something is raised on the plot) are here too. The folk who walk in and out on `folkArrived` / `folkLeft` are here: T16 should not add its own.
- **T11:** bars, zzz, bounty marks, names and the preview rings are drawn after everything standing (still z 40), so a roof in front never hides them. The rings are under the land's reach square (z 60), which tints them a little.

**Calls made while the user was away**
- **The decorative folk find their way.** The ticket says "wander between random finished buildings"; in a straight line they waded the river and climbed crags, which looked wrong. They step plot to plot over meadow (a flood fill, redone at each plot, on preallocated arrays), stand on a building's threshold (the plot's bottom edge, so they are in front of it), and each keeps its own lane so two don't overlap. Where there is no way by land (a house across the river on Meadowham) they still go straight there, through the water.
- **The fyrd.** "They all stand still at the hall": they run there at three times a stroll and then stand, rather than jumping. On Meadowham a full street is at the hall within 12 s of a 20 s fyrd (a unit test holds it to that).
- **Arrivals and departures.** One walker per `folkArrived` comes in from the edge plot nearest the hall on foot; one per `folkLeft` walks to the edge nearest itself (not for `cause: 'slain'`: the street just thins). At most 4 of each wait their turn. When the street already shows its full crowd the newcomer still walks in, and whoever next reaches a door goes indoors. Walkers who step over the top or bottom edge are hidden by the bars once T11 draws them; until then they can be seen for a few pixels in the chronicle strip.
- **Monks** are 1 walker in 5, and only for walkers who appear while a finished minster stands. They are not removed if the minster falls.
- **Fires on the hall** sit on its roof at fixed spots; on other buildings at 60% and 75% of the sprite's height.
- **The haunt wisp and the zzz sit on the building's own roof**, not above it: 4 px higher (where T02 suggested) they covered the door of the house behind and read as belonging to it.
- **The hp bar** is 16 px (hall 32) across the building's foot, 1 px of colour in a 3 px ink bed: green, gold below 60%, madder below 30%. Walkers' bars are 10 px (14 for the big ones) above the head.
- **The bounty mark** is a 5 px coin drawn with rects plus the silver in the small font, not the 9 px `icon_silver` (not tried: the small coin was chosen so the mark stays narrower than a wolf).
- **The hall's door and the smithy's forge** flicker on two sine waves, so they look like firelight and not a blinker. The smithy only glows while it is working.
- **The eyes** are one pair per forest plot beside an uncleared den, each blinking on its own beat, from day 12 of autumn (`EYES_DAYS` = 3).
- Sprite heights come from the sprite registry, not the baked sheets, so the layers can be drawn by a fake renderer in Vitest (that is how the overlay, flash, sweep and sky tests work).

**Not verified / weak spots**
- Foes, heroes, boats, bounties, the terror bar and Hrimfang were only seen in the gallery's staged scenes and in unit tests with hand-made pool entries. Their timing against real T13/T14/T18 behaviour (does `attackT` reset the way the hit pose expects; where T18 puts a perched Hrimfang) is unproven until those merge.
- Not seen on a phone. Heap flatness was measured in headless desktop Chromium only.
- A walker at a door is hidden when a tall building stands on the plot below it: that is the sort being right (the roof overlaps), but it means folk are easiest to see on open ground.
- Forest crowns are still drawn by the land layer, so a walker passing a tree is always in front of its crown.
- `tickets/README.md` still lists T10 as `todo` (outside this ticket's paths).
