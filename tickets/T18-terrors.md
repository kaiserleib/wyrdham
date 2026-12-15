# T18 — The five terrors
Status: done
Wave: 3 · Depends on: T13, T14 · Blocks: T20

## Goal
Each shire's named terror arrives in the last winter and behaves as designed: Greyback, the Barrow-King, Skarde Redsail, Grum-and-Grim and Hrimfang.

## Owns
- `src/game/terrors/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE3-NOTES.md` (the APIs waves 1–2 actually landed)
- `docs/design.md` → Terrors (the table is the spec), The run
- `src/content/foes.ts` (`FOES`, `TERROR_RULES`), `src/content/shires.ts` (`terror`)
- `src/game/foes` exports (`spawnFoe`, `nearestBuilding`, how ordinary foes fight heroes: terrors fight back the same way), `src/sim/combat.ts`

## Requirements
1. `terrorsModule`, system after `foes`. On `dayPassed` in the last year's winter at day `TERROR_RULES.day`: spawn the shire's terror with `spawnFoe` at its entry point (design table), set `w.terror.foeId`, `arrived = true`, emit `terrorArrived { id, kind }`. Under `?t=` jumps past that moment (run.time already beyond it at the first tick and not arrived), spawn it at once.
2. Drive every active foe of a terror kind each tick (the foes module skips them): movement, `prevX/prevY`, `facing`, `t`, timers. Terrors never flee. They fight heroes like ordinary foes (hit the hero they are fighting every `attackEvery` within reach) but keep moving toward their goal when no hero is within `aggroPx`.
3. **Greyback**: spawns with `pack` wolves around him (ordinary wolves; the foes module runs them — in the last winter they do not leave). Path: nearest building, then the next nearest toward the hall, then the hall. Beside a building (within 14 px of its plot centre) he stays `folkEvery` seconds, then takes one of the folk (`town.folk--` not below 0, emit `folkLeft { count: 1, cause: "slain" }`, `addFear`), then moves on. At the hall he attacks it with `damageBuilding` every `attackEvery`.
4. **The Barrow-King**: walks to the hall and attacks it. Every `summonEvery` s spawns a `wight` beside him. Wards don't affect him; his summoned wights obey wards as usual.
5. **Skarde Redsail**: lands at a landing with boat 1 (`perBoat` raiders + Skarde), boats 2 and 3 arrive 4 s and 8 s later at landings (reuse them if there are fewer than three). Mark his crew so the foes module's leave rules and the geld don't apply: coordinate through an exported set or a flag documented in the foes notes (if there is none, add an optional `crew?: boolean`-style field to `Foe` as an additive contract change and have your module re-target any crew raider that enters `flee` back to `approach`). Skarde walks to the hall and attacks it.
6. **Grum-and-Grim**: from the cave straight to the hall; when the plot he is entering holds a building, he stops and smashes it (`damageBuilding`) until it falls, then continues. At the hall, the same.
7. **Hrimfang**: states `air` ↔ `act` (perched) per the design: fly at `speed` from off-map (start 40 px above the map's top edge at a random x) to above the target building; land; for `perchSeconds` breathe `breathPerSec × dt` damage into it and emit a `shot { kind: "frost" }` every 0.3 s from his head to the building; then `air` for `airSeconds` circling to the next target (the costliest standing building; the hall every third perch, or if nothing else stands). If the perch building falls, take off early. In `air` only hunters and towers hurt him (the heroes module already refuses melee on `air`).
8. On the terror's `foeDied`: `w.terror.slain = true`, emit `terrorSlain { kind, byHero }`, a chronicle line. Its minions carry on.
9. Export `terrorOf(w): Foe | null`.

## Tests
Headless per terror, in its shire, jumping `run.time` to just before arrival with a small prepared town: arrives on the right day with `terrorArrived`; reaches and damages the hall if unopposed (the hall falls within the winter for Grum-and-Grim; survives Greyback with fewer folk); Greyback takes folk; the Barrow-King summons; Skarde's three boats land and his crew ignore the geld; Grum-and-Grim smashes what is in his way; Hrimfang alternates perch and air, can't be hit by a huscarl in the air, and can be killed by enough arrows; `terrorSlain` on death; under `world.god` the hall survives all five.

## Acceptance criteria
- [x] Each terror has a passing behaviour test
- [x] An unopposed terror never crashes the sim or overflows a pool over the whole last winter (whole headless game, all five shires, with and without `god`; `droppedSpawns` stays 0)
- [x] `terror.arrived`/`slain`/`foeId` are right at the end of each test
- [x] build, test, lint pass; committed

Not verified as the ticket's Tests section words it: "the hall falls within the winter for Grum-and-Grim". With the content numbers it cannot (see Notes → "The window is 13 seconds"). The test shows he smashes what is in his way and then brings the hall down when the clock is not stopped at Yule.

## Out of scope
The banner, song and horn (T16). Drawing (T10). Balance (T20).

## Contracts touched
Writes `terror`, the `foes` pool, `town.folk` (Greyback); emits `terrorArrived`, `terrorSlain`, `folkLeft`, `shot`, `chronicle`.

## Contract changes
- `src/content/foes.ts` → `TERROR_RULES` (additive): `skarde.boatGap` (4), `hrimfang.puffEvery` (0.3), `hrimfang.entryPx` (40), `hrimfang.circlePx` (20). The ticket gave these as bare numbers; tunables live in content.
- No change to `sim/types.ts`, `world.ts`, the events or the foes module. Skarde's crew, Greyback's pack and the Barrow-King's wights are marked with the foes module's `setRelentless`, as the wave 3 notes say (no `crew` field on `Foe`).

## Notes

### API
- `terrorsModule` (system `terrors`, after `foes`) and `terrorOf(w): Foe | null` (the living terror; null before it comes and after it dies). Nothing else is exported.
- `w.terror`: `arrived` and `foeId` are set on arrival; `foeId` keeps the dead terror's id after `slain`.
- Events: `terrorArrived { id, kind }` once, after the terror's `foeSpawned` (and its pack's or first boat's); `terrorSlain { kind, byHero }` from the terror's `foeDied` (`byHero` 0 = a tower); `folkLeft { count: 1, cause: 'slain' }` (Greyback); `shot { kind: 'frost' }` (Hrimfang); `foeStruck { kind: 'grumgrim', what: 'smash' }` when Grum-and-Grim flattens a building that is not the hall; sfx `wolf` once when Greyback arrives and `wight` at each summoning.
- **No chronicle lines and no horn** (wave 3 notes; the ticket's requirement 8 and "Contracts touched" still say `chronicle`: that is T17's).

### How it works (`src/game/terrors/`)
- `index.ts`: arrival and the per-tick loop. Arrival is checked every tick (`cal.year ≥ CAL.years`, winter, `cal.day ≥ TERROR_RULES.day`), not on `dayPassed`, so a `?t=` jump past the day brings the terror on the first tick. If the foes pool is full it waits a tick rather than dropping a spawn.
- `moves.ts`: walking, `fightHeroes`, `strike`, `siege` (walk to the hall and hit it). `behaviour.ts`: one function per terror. `state.ts`: the module's own per-foe record.
- Entry points: the lair if it is not cleared (and `lairId` is that lair); else a random edge plot of forest (Greyback) or rock (Grum-and-Grim), or a random point on the top edge (the Barrow-King, and anyone with no such plot). Skarde: the landing nearest the hall. Hrimfang: `entryPx` above the top edge at a random x.
- Every spawn asks `foes.count < capacity` first, so `droppedSpawns` stays 0 even with the Barrow-King raising wights for minutes.

### Calls I made (the user was away)
- **Heroes.** A grounded terror turns on the nearest hero within `aggroPx` (14) and trades blows like a foe, but never follows one: a hero further off than that is let be and the terror goes back to its business. So arrows never pull a terror off its target, and one huscarl standing in its way does hold it until he dies or goes to rest. Hrimfang, perched, goes on breathing and also bites a hero within `meleePx` every `attackEvery`; in the air he fights nobody.
- **Where they stand.** One px below the building's plot (hall: below its lower row), so the town view, which sorts by feet, draws the terror in front of the building. Ordinary foes stand inside the plot (T13's `aim`) and are hidden behind the sprite: seen in the browser with Greyback's pack at a farm. Worth a look in T20.
- **Greyback** takes folk every `folkEvery` s spent beside any building, the hall included (the design's sentence), while also biting the hall. The ticket could be read as "at the hall he only attacks". Under `world.god` he takes nobody. After the first building he only picks ones nearer the hall than he is. His pack are ordinary relentless wolves with the den as their lair.
- **Hrimfang's breath** lands as one puff of `breathPerSec × puffEvery` (3.6) every `puffEvery` s with the `shot`, not as damage every tick: `buildingDamaged` makes the fx shake and spark, and 60 of those a second would be noise. A perch is 20 puffs = 72 hp. Between perches he circles the next roof for `airSeconds` and then drops onto it (the air phase lasts `airSeconds` plus the last few px, under 1 s). Every third perch is the hall; ties on cost go to the nearer building (no rng).
- **Grum-and-Grim** looks 6 px ahead on his straight line; a plot there with a building (not the hall) stops him and he smashes it. The hall he walks up to like the others and smashes from its door.
- **Skarde's boats**: boat 1 at the landing nearest the hall, then the other landings in turn (Saltmere's two: near, far, near). The crew stand inside the landing plot so `partyLanding` and the town view's boats work. They are in no party, so deaths never send them home.
- **Fear**: `FOES[kind].fear` when a terror brings a building down, and each time Greyback takes one of the folk.

### The window is 13 seconds (for T20)
A day is 1 s, so day 2 of the last winter is `run.time` 287 and Yule is 300. Measured in the whole headless game, nobody defending, an empty town (seed `terrors`):

| Shire | At Yule |
|---|---|
| Meadowham | hall 120 / 200, one of the folk taken |
| Barrowdown | hall 170 / 200 (the Barrow-King arrives with about 3 s left; two wights) |
| Saltmere | **hall burned at 297.3**: Skarde and his 12 relentless sea-wolves all go for the nearest building, which in an empty town is the hall |
| Ettinmoor | hall untouched: Grum-and-Grim (12 px/s, 171 px to walk) is still on the way at Yule |
| Wyrmfell | hall 128 / 200: Hrimfang gets one perch (6 s to fly in, 6 s perched) |

So "the hall falls within the winter for Grum-and-Grim" does not hold, Greyback reaches at most two buildings, and Hrimfang never shows his air/perch cycle to the player. The behaviours are right when given time (the tests without the rules module run past Yule to show it). Fixes are balance, so T20's: an earlier `TERROR_RULES.day` (or the autumn), faster terrors, or a later Yule.

### Tests
`src/game/terrors/terrors.test.ts` (34). Most build a game from the calendar, foes and terrors modules only; with no rules module nothing ends the reign, so several run past `run.time` 300 on purpose (the calendar holds the date at the last day). Hero tests add the heroes module and use real lodge / hide heroes. Two whole-game tests per shire: under `god` the hall is unhurt and the reign ends in victory; unopposed, it plays out with nothing overflowing.

### Seen in the browser
Each terror watched once through its last winter (Playwright, `?mute&god`, launched per shire through `__scene.flow.launch`): all five are drawn, named on the terror bar, and move as described; the banner shows; Skarde's boats appear at both landings; Hrimfang's shadow follows him in the air and he sits on the roof breathing frost. Under `god` only, and at 1× speed only. Sound was muted, so the `wolf` and `wight` sfx were not heard.
