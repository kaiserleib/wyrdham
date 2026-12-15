# T13 — Foes and the director: wolves, wights, raiders, ettins, lairs
Status: done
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
- [x] A headless Meadowham winter shows wolves arriving every 8 s from the den and food dropping
- [x] Each of the four foes completes its full loop (arrive, harm, leave) in a test
- [x] The foes pool never overflows in a 300 s Wyrmfell run (droppedSpawns 0)
- [x] build, test, lint pass; committed

## Out of scope
Terrors (T18). Hero behaviour, towers, bounties (T14). Drawing (T10).

## Contracts touched
Writes the `foes` pool, `Building.scaredT`/`hauntT`, `town.food`/`silver`; emits `foeSpawned`, `foeFled`, `foeStruck`, sfx.

## Contract changes
- None to `sim/types.ts`, `sim/world.ts`, `engine/events.ts`, `gfx/renderer.ts` or `game/module.ts`.
- `src/content/foes.ts` (outside Owns, additive): `FOE_RULES.wight.fadeSeconds` (10), `FOE_RULES.raider.lootSeconds` (6), `FOE_RULES.meleePx` (12), `FOE_RULES.leashPx` (48), `FOE_RULES.fleeMul` (1.3). The first three numbers are the design's and the ticket's; they were added so no tunable sits in system code. `leashPx` is new (see Notes).

## Notes

### API (`src/game/foes`)
- `spawnFoe(w, kind, x, y, lairId): Foe | null`: fills every field, `state = 'approach'`, emits `foeSpawned`. `(x, y)` is also where the foe walks back to when it leaves. A `raider` spawned on a landing plot remembers it. Null when the pool is full (the pool counts it in `droppedSpawns`).
- `partyLanding(w, foeId): number`: that landing plot, or -1 (not a raider, not spawned on a landing, or gone).
- `nearestBuilding(w, x, y, filter?): Building | null`: distance to the building's centre (the hall's is the middle of its four plots). Dead heats are broken with `w.rng`, so don't call it from drawing code; pass a hoisted filter.
- `newParty(w): number` and `joinParty(w, foe, party)`: raiders in a party all go home once half of it is dead. The director uses them; a foe spawned without a party just never triggers that rule.
- `setRelentless(w, foe, on = true)`: **for T18.** A relentless foe ignores winter's end, the time ashore, a broken party and the geld, and after its harm it picks a new target instead of going home. Use it on Skarde's crew and Greyback's pack (and the Barrow-King's wights if they should haunt house after house). A minster still turns a relentless wight.
- `src/game/director` exports `partySize(rule, year)`.

### How the foes behave (what the design leaves open)
- This system drives only `wolf`, `wight`, `raider`, `ettin`; it skips every `FOES[kind].terror` foe completely (it does not even set their `prevX/prevY`), and returns early when `w.phase !== 'play'`.
- A foe stands at its own spot on the target's plot (a few px off centre, below it; in front of the hall's lower plots), so a party does not stack on one pixel. `targetTile` is the building's `tx, ty` plot.
- **Wolf**: steals and sets `scaredT` when the 5 s are up, not when it arrives. A scared building is not "working", so the wolf moves on to the next by itself. With nothing working it waits where it stands (at the den, if it never found anything) and looks again every 0.5 s. Stolen food is `foe.loot` and is reported by `foeFled`. Wolves go home when a season begins that is not in the shire's wolf rule.
- **Wight**: prefers an unwarded house that is not already haunted. If the house is razed or a ward comes up over it, it picks again. A wight whose own plot is warded (in any state) flees with `sfx bell`; a minster whose ward covers the barrow therefore turns every wight the moment it rises (one `bell` each). The 10 s fade emits `foeFled` with loot 0.
- **Raider**: the raider that lands the last blow takes the loot; the others at that building pick the nearest building again. At the hall or a market it hits the building for 6 s and then takes the loot. Loot is whole silver, at most what the hoard holds. The 25 s ashore is counted from the spawn. **A raider killed while carrying loot gives the silver back to the hoard** (my call; the design is silent). The foes module does that on `foeDied` and zeroes `foe.loot`, so T14 must not refund it as well.
- **Ettin**: costliest = `BUILDINGS[kind].wood + silver`, the nearer of equals, so a house counts the same at every level. Construction sites count as buildings for ettins and raiders.
- **Fighting**: a foe that is not fleeing turns on the nearest active hero within `aggroPx`. "Hit by a hero in melee" is detected without a contract change: the foe's hp dropped since its last tick and a hero's `targetFoe` is this foe; it counts as melee when `HEROES[kind].reach <= meleePx`, and a wolf also turns on a hunter. **T14: keep `hero.targetFoe` set while a hero attacks a foe**, or wolves won't chase hunters. The first blow comes half an `attackEvery` after the fight starts. The fight ends when the hero is dead or released, or is more than `leashPx` away and no longer has this foe as `targetFoe`; the foe then starts its business again from `approach` (a harrying or haunting begins anew). A fleeing foe never stops to fight.
- **Director**: the season's timer is derived from `run.time`, so a petition's freeze costs nothing. A reign joined mid-season (`?t=`) skips the parties already due instead of sending them all at once. A party due while `terror.arrived` is dropped, not saved up. A shire with no lair of a rule's kind gets the party at a random edge plot (forest for wolves, if there is any); a raider rule in a shire with no landing sends nothing. Party members appear a few px apart around the spawn point.
- `foeSpawned` fires once per foe, all of a party on the same tick. Nothing here emits `chronicle`, `songRequested`, `hit`, `smash` or `burn`: the chronicle, music and juice tickets react to `foeSpawned`, `foeStruck`, `foeFled`, `buildingDamaged`, `buildingDestroyed`.

### For the balance pass (T20)
- **An idle reeve loses the hall before the terror on three shires**, which the design's difficulty targets say must not happen: Ettinmoor at about 109 s (the year-2 ettin: with nothing else standing it goes for the hall, as the design says, and 15 damage per 1.5 s beats 200 hp in 20 s), Saltmere and Wyrmfell at about 269 s (year-5 summer raiders: each hits the hall for 6 s before looting, and 5 of them outpace the 1 hp/s repair). Meadowham and Barrowdown run to Yule. I kept the rules as written; the cheapest fixes are in content (ettin `dmg`, hall hp) or a rule that an ettin with only the hall to smash goes home.
- A wolf party all goes to the same nearest working building and each wolf steals 5, so a year-5 party takes up to 25 food in one visit.
- Peak foes on the map in an idle 300 s reign: 12 (Wyrmfell, Barrowdown) of 32.

### Not verified
- Nothing was looked at in a browser: no ticket in this wave has drawn foes yet (T10), so there is nothing to see. `npm run e2e` (port 5163) passes with the modules live.
- The pool test covers the ordinary threats only; terrors and their followings (T18) add to the count.
- Fights were tested against heroes placed by hand, not against T14's hero behaviour.
