# T14 — Heroes, bounties, the fyrd and watchtowers
Status: todo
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
- [ ] A headless test town with a lodge, a hide and a tower beats a party of 4 wolves without losing a hero
- [ ] Bounty silver is conserved: posted = paid + refunded in every test
- [ ] The heroes pool never overflows (fyrd 8 + heroes ≤ 16)
- [ ] build, test, lint pass; committed

## Out of scope
Foe behaviour (T13), terrors (T18), drawing and cards (T10, T17).

## Contracts touched
Writes the `heroes` pool, `bounties`, `Building.heroId/heroT`, `town.silver`; emits `heroArrived`, `heroLeveled`, `bountyPosted`, `bountyPaid`, `shot`, `chronicle`, `commandRejected`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
