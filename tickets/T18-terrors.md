# T18 — The five terrors
Status: todo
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
- [ ] Each terror has a passing behaviour test
- [ ] An unopposed terror never crashes the sim or overflows a pool over the whole last winter
- [ ] `terror.arrived`/`slain`/`foeId` are right at the end of each test
- [ ] build, test, lint pass; committed

## Out of scope
The banner, song and horn (T16). Drawing (T10). Balance (T20).

## Contracts touched
Writes `terror`, the `foes` pool, `town.folk` (Greyback); emits `terrorArrived`, `terrorSlain`, `folkLeft`, `shot`, `chronicle`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
