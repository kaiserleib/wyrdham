# T10 — Town view: buildings, walkers, foes and heroes on the map
Status: todo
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
- [ ] In `npm run dev` (port 5110, `?mute`), a town built by hand through the console (`issue`) draws correctly and sorts correctly as walkers pass behind and in front of buildings
- [ ] Snow roofs follow the sweep line
- [ ] No per-frame allocations (check with `?perf` that the heap is flat over 30 s)
- [ ] build, test, lint pass; committed

## Out of scope
Particles, popups, banners (T16). The cursor and reach square (T01, done). Top and bottom bars (T11).

## Contracts touched
Reads the world; listens to `buildingDamaged`, `buildingDestroyed`, `folkArrived`, `folkLeft`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
