# T06 — Folk: eating, mood, arrivals, houses and tithe
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T11, T12, T15

## Goal
The half of the economy that is about people: they eat, burn wood in winter, feel a mood, arrive and leave, better their own houses, and pay tithe. Includes the two silent helps.

## Owns
- `src/game/folk/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/design.md` → "The economy" (Eating and hearths, Tithe, Mood, Folk), "Houses"
- `src/content/economy.ts` (`ECON`, `HOUSES`, `FOLK`, `FAVOR`), `src/content/heirlooms.ts`
- `src/sim/queries.ts` (`covered`, `isWorking`, `countHouses`, `rangeOf`)

## Requirements
1. `export const folkModule: GameModule`, system `folk` after `works`. Every tick: count down `hauntT` on houses. Everything else happens on `dayPassed` and `seasonChanged`, in this order each day: beds → eating → hearths (winter) → alms check → houses → mood → arrivals and departures.
2. **Beds**: `town.beds = HOUSES.hallBeds + Σ HOUSES.beds[level-1]` over finished houses.
3. **Eating / hearths / alms** exactly as designed; set `town.hungry` and `town.cold` each day. Alms: emit `almsArrived { food }` and `chronicle { text: "A cart of grain from the abbey. No note.", tone: "good" }`.
4. **Houses**: per design → Houses. Level names and beds from `HOUSES`. On a change set `maxHp` to `HOUSES.hp[level-1]`, heal to full on the way up, clamp hp on the way down, reset both counters, emit `houseChanged { id, tx, ty, from, to }` and `sfx house_up` / `house_down`. Export `houseNeeds(w, b, level): { fed: boolean; well: boolean; ale: boolean; minster: boolean }` for the building card and `houseStatus(w, b): string` (≤ 34 chars: e.g. "Croft. Wants ale and a minster.", "Haunted!").
5. **Mood**: compute `moodTarget` from every part in the design formula (constants in `FOLK`), then step `mood`. Fade `fear`. Export `moodParts(w): { label: string; amount: number }[]` (the non-zero parts, for the Charter sheet). At each `seasonChanged`, count down `town.mods[].seasonsLeft` and drop the finished ones.
6. **Arrivals and departures** as designed, with day counters in per-world state; emit `folkArrived { count: 1 }` / `folkLeft { count: 1, cause }` and `sfx folk_arrive` / `folk_leave`. The floor (`FOLK.floor`) holds while the hall stands. Under `world.god` nobody leaves. If the hall is gone do nothing (the rules module ends the reign).
7. **Tithe** on each `seasonChanged` except the very first of the reign: per design (level, market cover ×2, haunted pay nothing, monks' boon, the Writ); add to silver, emit `tithePaid { silver }` (rounded down, total) and `sfx coins` if > 0. Export `titheNow(w): number` (what one ordinary tithe would pay right now) for the Double Tithe doom and the UI.
8. No `Math.random`. Per-world state in a `WeakMap`.

## Tests
Through `createHeadlessGame()` with buildings placed by `placeBuilding` (finished) and `staff` set by hand where `works` is still a stub: folk eat 0.1 a day; hunger sets the flag and drops the mood target by 40 versus fed; a cot by a well becomes a croft after exactly 5 fed days and slides back 8 days after the well goes; longhouse needs both ale and minster; a haunted house fails; arrivals stop at beds and at mood < 50; departures at mood < 25 and never below 2; alms once only and only in winters of years 1–2; tithe amounts by level, market and haunting; mods expire.

## Acceptance criteria
- [ ] Every part of the mood formula is covered by a test
- [ ] House up and down transitions emit `houseChanged` with the right levels
- [ ] The two silent helps work and are not labelled as help anywhere
- [ ] build, test, lint pass; committed

## Out of scope
Production and staffing (T05). Favor changes, mods being added (T12). Fear being added (T13, T18).

## Contracts touched
Reads `Building`, `Town`; emits `houseChanged`, `folkArrived`, `folkLeft`, `tithePaid`, `almsArrived`, `chronicle`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
