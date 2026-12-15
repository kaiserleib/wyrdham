# T13 — Foes and the director: wolves, wights, raiders, ettins, lairs
Status: todo
Wave: 2 · Depends on: T05, T06, T09 · Blocks: T18, T20

## Goal
The four ordinary threats arrive on the shire's schedule and do their particular harm, and lairs stop sending them once cleared.

## Owns
- `src/game/director/**`, `src/game/foes/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/design.md` → Foes (the table, lairs, the director), Dooms (the geld)
- `src/content/foes.ts` (`FOES`, `FOE_RULES`, `LAIRS`), `src/content/shires.ts` (`ThreatRule`)
- `src/sim/combat.ts` (all harm goes through it), `src/sim/grid.ts`, `src/sim/queries.ts`

## Requirements
1. **Director** (`directorModule`, system after `moot`): for each `ThreatRule` of the shire keep a per-world timer; while its year and season apply send a party every `every` seconds, the first `every / 2` into the season; size `min(max, floor(party + perYear × (year − fromYear)))`. Nothing is sent while `w.terror.arrived`. A rule whose lair kind exists on the map but is cleared sends nothing. Spawn through the foes module's exported `spawnFoe(w, kind, x, y, lairId): Foe | null` (the terrors ticket uses it too) which fills every field of the pooled object, sets `state = "approach"`, and emits `foeSpawned`. Spawn points: wolves and wights and ettins at their lair's plot centre (wolves with no den on the map: a random forest plot on the map edge); raiders at a random landing plot (the whole party at the same one, each offset a few px), with `sfx horn` once per party; wolves `sfx wolf` once per party. A pool-full spawn returns null and is skipped.
2. **Foes** (`foesModule`, system after `director`). Per tick for each active ordinary foe (`wolf`, `wight`, `raider`, `ettin`; skip terror kinds — T18 drives those): set `prevX/prevY`, advance `t`, count down `flashT` and `attackT`, then act by `state`. Movement is a straight line at `FOES[kind].speed` toward the target plot's centre; set `facing`. Choose targets with `world.rng` only for ties.
3. **Wolf / wight / raider / ettin behaviour** exactly as the design table: targets, `act` durations and effects (`FOE_RULES`), leaving conditions. Details: a wolf steals `min(steal, town.food)` and sets the building's `scaredT`; a wight sets the house's `hauntT = hauntedFor` when its haunting completes and plays `sfx wight` when it begins; if a working minster's ward (range `wardRange`, +1 with the Bell perk; ignored at the monks' bane) covers the plot it is heading for, it picks again, and a wight standing inside a ward is pushed to `flee` with `sfx bell`. A raider attacks buildings with `damageBuilding` every `attackEvery`; loot comes out of `town.silver` (as much as there is) into `foe.loot`. An ettin targets the costliest building. Each completed harm calls `addFear(w, FOES[kind].fear)` and emits `foeStruck`.
4. **Fighting heroes.** If an active hero comes within `FOE_RULES.aggroPx`, or the foe was last damaged by a hero in melee, the foe enters `fight`: faces it, and hits it with `damageHero(w, hero, dmg)` every `attackEvery` while within 12 px, following it at its own speed otherwise; when the hero is gone or dead it returns to `approach`. Wolves prefer fighting a hunter that shoots them (close the distance). Read heroes from `w.heroes` directly (contract types), not from the heroes module.
5. **Leaving.** `flee` walks to where it came from (lair plot, landing plot) at 1.3× speed; on arrival release it and emit `foeFled { id, kind, loot }` (the loot is gone). Wolves flee when winter ends; raiders per `ashoreSeconds` or half the party dead (track party ids per world). On `doomProclaimed { id: "geld" }` every ordinary `raider` flees and its loot goes back to the hoard.
6. **Lairs** only need to exist and be damageable (they are, through `damageLair`); cleared lairs spawn nothing and any of their foes still out carry on.
7. Export for T18 and T10: `spawnFoe`, `partyLanding(w, foeId): number` (the landing plot a raider came from, or -1), and `nearestBuilding(w, x, y, filter?)`.
8. No allocation per foe per tick. No `Math.random`.

## Tests
Headless, with buildings placed by `placeBuilding` and heroes spawned by hand into `w.heroes`: director timing and party growth by year; no spawns from a cleared lair or after the terror; a wolf steals 5 food and scares workers then leaves at spring; a wight haunts an unwarded house and is turned by a minster; raiders wreck a cot, take 15 silver and return to the landing; geld sends them away without loot; an ettin wrecks the costliest building and leaves; a foe fights a hero placed beside it and returns to its business when the hero dies; determinism (same seed → same foe positions after 60 s).

## Acceptance criteria
- [ ] A headless Meadowham winter shows wolves arriving every 8 s from the den and food dropping
- [ ] Each of the four foes completes its full loop (arrive, harm, leave) in a test
- [ ] The foes pool never overflows in a 300 s Wyrmfell run (droppedSpawns 0)
- [ ] build, test, lint pass; committed

## Out of scope
Terrors (T18). Hero behaviour, towers, bounties (T14). Drawing (T10).

## Contracts touched
Writes the `foes` pool, `Building.scaredT`/`hauntT`, `town.food`/`silver`; emits `foeSpawned`, `foeFled`, `foeStruck`, sfx.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
