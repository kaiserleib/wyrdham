# T14 — Heroes, bounties, the fyrd and watchtowers
Status: done
Wave: 2 · Depends on: T05, T06, T09 · Blocks: T17, T18, T20

## Goal
The Majesty layer: lodges and hides bring named heroes who defend, level up, rest and chase bounties on their own; the fyrd doom raises militia; watchtowers shoot.

## Owns
- `src/game/heroes/**`, `src/game/towers/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/design.md` → Heroes (all of it), Towers, Dooms (fyrd)
- `src/content/heroes.ts`, `src/content/names.ts`, `src/content/economy.ts` (`FAVOR`), `src/content/heirlooms.ts`
- `src/sim/combat.ts`, `src/sim/queries.ts` (`smithyMul`, `heroPrice`, `isWorking`), `src/sim/grid.ts`

## Requirements
1. `heroesModule` (system after `terrors`) and `towersModule` (after `heroes`).
2. **Arrivals.** Each finished `lodge`/`hide` with `heroId === 0` counts `heroT` up; at `arriveSeconds` (first time) or `replaceSeconds` (after a death) spawn its hero at the building: name from `HERO_NAMES[kind]` not used this reign (fall back to name + " II"), level 1 (level 2 with full xp for it if `perks.oldsword` and this is the first hero of the reign), stats from `HEROES`; set `Building.heroId`; emit `heroArrived` and a `chronicle` line. If a lodge/hide is razed or destroyed, its hero is released without a death event.
3. **Levels.** On `foeDied` with `byHero` set: that hero gets `xp` and `kills++`; at `levelXp` thresholds raise the level: max hp × (1 + `levelMul` × (level − 1)) of base, heal to full, emit `heroLeveled`, `sfx level_up`, a chronicle line; at level 3 append a byname from `BYNAMES` (by `world.rng`). Export `heroDamage(w, h): number` = base × level multiplier × `smithyMul(w)` × thegns' boon.
4. **Behaviour** per the design's four states, evaluated every tick with cheap checks (re-target at most every 0.3 s per hero): rest takes priority below `retreatAt`; else defend (nearest foe within `defendPlots` of any building: precompute a per-day bounding set or just test distance to the nearest building); else bounty (the richest bounty with silver ≥ `heroPrice(w, level)`); else idle. Movement straight-line at `speed` (idle: half). Huscarl and fyrd: close to `reach` and `damageFoe(w, foe, dmg, hero.id)` every `attackEvery`. Hunter: stop at 80% of `reach`, emit `shot { kind: "arrow" }` + `sfx arrow` and damage instantly; back away if a foe is within 14 px. A foe in state `air` can only be targeted by hunters. Lair targets: `damageLair(w, lair, dmg, hero.id)` from `reach`. Set `prevX/prevY`, `facing`, `t`, `flashT`, `attackT`.
5. **Bounties.** Command handler **bounty**: the target must be an active foe or an uncleared lair, there must be `bountyStep` silver, and at most `maxBounties` distinct targets → else `commandRejected` (`noTarget` / `cost`). Move the silver into the bounty (create or add); emit `bountyPosted`, `sfx coins`. On `foeDied`/`lairCleared` of a bountied target with `byHero` set: remove the bounty, emit `bountyPaid { heroId, name, silver }` and a chronicle line. If the target dies to a tower, flees, or otherwise vanishes: return the silver to the hoard and remove the bounty.
6. **Fyrd.** On `doomProclaimed { id: "fyrd" }` spawn `min(fyrdMax, floor(folk / fyrdPerFolk))` `fyrd` heroes around the hall (named "Fyrdman"), `lifeT = fyrdSeconds`; they only defend (never bounty, never rest) and are released silently when `lifeT` runs out. They earn no xp records.
7. **Towers.** Each working `tower` with its own timer: every `TOWER.every` s hit the nearest active foe within its range (plot distance from the tower's plot to the foe's plot ≤ `rangeOf`), `damageFoe(w, foe, TOWER.dmg × smithyMul(w), 0)`, emit `shot` from the tower top (plot centre, 30 px up) and `sfx arrow`.
8. Export for the UI and T18/T19: `heroStatus(h): string` (≤ 34 chars), `bountyOn(w, target, id): number`, `reignRecords(w): { name, kind, kills, year }[]` (heroes that reached level 3 this reign, living or dead: track on `heroLeveled`).

## Tests
Headless, spawning foes by hand into `w.foes` (fill every field): a lodge brings a hero after 4 s and a replacement 30 s after a death; names don't repeat; a huscarl kills a wolf near a farm and gains xp; three kills → level 2 with more hp; a hunter shoots from range and backs off; a hurt hero goes home and heals; a hero ignores a bounty below its price and takes one at or above it; clearing a lair pays out; a bounty refunds if a tower gets the kill; fyrd count from folk and vanishing after 20 s; tower range and rate; the Old Sword perk; smithy and thegn multipliers in `heroDamage`.

## Acceptance criteria
- [x] A headless test town with a lodge, a hide and a tower beats a party of 4 wolves without losing a hero
- [x] Bounty silver is conserved: posted = paid + refunded in every test
- [x] The heroes pool never overflows (fyrd 8 + heroes ≤ 16)
- [x] build, test, lint pass; committed

## Out of scope
Foe behaviour (T13), terrors (T18), drawing and cards (T10, T17).

## Contracts touched
Writes the `heroes` pool, `bounties`, `Building.heroId/heroT`, `town.silver`; emits `heroArrived`, `heroLeveled`, `bountyPosted`, `bountyPaid`, `shot`, `chronicle`, `commandRejected`.

## Contract changes
None. No contract file, content table or doc outside `src/game/heroes/**` and `src/game/towers/**` was touched.

One reading of a contract worth knowing: `Building.heroT` is kept as `sim/types.ts` documents it, **seconds until the next hero arrives** (it counts down from `arriveSeconds` or `replaceSeconds` to 0), not counted up as requirement 2 words it. A card can show it directly. It stays at 0 while a hero is waiting for room (see the cap below).

## Notes

### API (`src/game/heroes/index.ts`)
- `heroesModule`, and from `src/game/towers`: `towersModule`.
- `heroDamage(w, h)`: base × (1 + 0.3 × (level − 1)) × `smithyMul(w)` × the thegns' boon. It is exactly the `dmg` of the `hit` event a blow or arrow produces.
- `heroStatus(h)`: one line ≤ `HERO_STATUS_MAX` (34). "Hurt. Resting at home." / "Defending the burh." / "Out after a bounty." / "Out to clear a lair, for silver." / "Loafing between home and hall." / "Standing ready at the hall." (fyrd).
- `bountyOn(w, target, id)`: silver posted on that foe or lair, 0 if none.
- `reignRecords(w)`: `readonly ReignRecord[]`, `{ id, name, kind, kills, year }` for every hero that reached level 3 this reign, living or dead, in the order they did. `name` has the byname; `kills` keeps counting while the hero lives; `year` is the year level 3 was reached. `id` is extra (the hero's entity id, stale after its death). T19 can map these straight into `recordReign`.
- `shortName(h)`: the name without the byname, for `{name}` in `lines.ts`.

### What it emits
- `heroArrived` + a `chronicle` line (`HERO_LINES.arrived`, good). No sfx: the design lists none for an arrival.
- `heroLeveled` + `sfx level_up` + a `chronicle` line (`leveled` at level 2, `named` at level 3). At level 3 `Hero.name` and the event's `name` already carry the byname.
- `bountyPosted { silver }` carries the **total** now on that target, + `sfx coins`.
- `bountyPaid` + `sfx coins` + a `chronicle` line (`HERO_LINES.paid`, plain).
- `shot` + `sfx arrow` for every hunter arrow (at foes and at lairs) and every tower arrow. Melee blows emit only what `damageFoe` emits (`hit`); the fx module plays the `hit` sound.
- `commandRejected` + `sfx reject` for a refused bounty, with `tx, ty` = −1.
- **Not emitted here** (T17's chronicle should make them from the events): `HERO_LINES.slew` on `foeDied`, `HERO_LINES.died` on `heroDied`, `LAIR_LINES` on `lairCleared`. So the modules-that-speak-for-themselves list for heroes is: arrived, leveled, named, paid.
- Chronicle variants are chosen from the hero's id, not `world.rng`, so narration never shifts the sim's random stream. `world.rng` is used only for names and bynames.

### Decisions made while the user was away
- **Hero cap.** Lodges and hides together house at most `MAX_HEROES − DOOM_RULES.fyrdMax` = 8 heroes; a ninth building waits with `heroT` 0 until there is room. That is what guarantees "fyrd 8 + heroes ≤ 16". Nothing tells the player; if the build drawer should refuse a ninth lodge, that is T11/T20.
- **A fifth bounty target** is rejected with `noTarget` ("Nothing there to hunt"), the nearer of the two reasons the ticket allows. A dedicated reason would be a contract change.
- **Names.** When all 12 names of a kind are used, a random one returns with " II" (then " III"…). Bynames don't repeat until all eight are used.
- **The Old Sword** hero arrives at level 2 without a `heroLeveled` event (it never levelled here). Renown counts levels from the pool, so it still scores.
- **The fyrd** musters in two ranks at the hall doors, `homeTile` = the hall's top-left plot. They get no xp, kills or levels, never rest and never take bounties, but a fyrdman who lands the last blow on a bountied foe is paid (the design pays whoever struck last). They leave with no event when `lifeT` runs out; a fyrdman killed sooner gets the usual `heroDied` from `damageHero`. Folk are not reduced when one dies.
- **Defend zone**: a foe counts when its plot is within `defendPlots` (Chebyshev) of any building's plot, sites included, and of any of the hall's four. Note the Meadowham den (1, 1) is inside the hall's zone, so wolves are fair game the moment they leave it.
- **Rethinking**: every 18 ticks per hero, staggered by id, and at once when the target is gone. Dropping below `retreatAt` is checked every tick. A resting hero ignores everything until `rested`.
- **Reach**: a blade reaches `reach` + (the foe's `r` − 5) px, so big foes can be hit from their edge; lairs from `reach` + 8 px of the plot centre. Melee heroes stop at 80% of that. Hunters stand at 80% of `reach` and step straight back from any grounded foe within 14 px, still shooting.
- **Idle** heroes swap between their door and the hall doors every 8 s at half speed. Positions are spread a few px by id so two heroes don't stand on one pixel.
- **A hero whose lodge or hide is gone** is released on the next heroes tick (it checks `map.building[homeTile].heroId`), so razing, wrecking and rebuilding on the same plot all work without events.
- **Bounty on a lair** with no hero willing: the silver just waits. Cleared with `byHero` 0 (nothing does that today) it would be refunded.
- **Towers** reload even while unmanned and shoot the instant a foe enters range; they can hit a foe in the `air` state (arrows). The timer is a `WeakMap` on the building, so nothing is added to `Building`.

### For T13 (foes), built at the same time
Heroes never set `Foe.targetHero` or `Foe.state`; they only call `damageFoe`. A hunter retreats at 32 px/s, a wolf runs 36, so wolves do catch hunters. Heroes don't leave the map rectangle when backing off.

### Not verified
- Against real foe behaviour: T13 is not in this branch. The acceptance fight uses wolves that stand at the farm and bite any hero within 12 px every `attackEvery`, written in the test. Whether a lodge, a hide and a tower beat four wolves that move, pick targets and gang up needs checking once T13 merges (T20).
- Nothing was run in a browser: this ticket draws nothing, and townview (T10) is not merged, so heroes are invisible on this branch. Port 5114 and the e2e port were not used.
- No profiling of the hot path; it was written allocation-free by inspection (scratch `Uint8Array`, no closures per tick).
