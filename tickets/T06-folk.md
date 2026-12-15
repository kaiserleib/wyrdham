# T06 — Folk: eating, mood, arrivals, houses and tithe
Status: done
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
- [x] Every part of the mood formula is covered by a test
- [x] House up and down transitions emit `houseChanged` with the right levels
- [x] The two silent helps work and are not labelled as help anywhere
- [x] build, test, lint pass; committed

## Out of scope
Production and staffing (T05). Favor changes, mods being added (T12). Fear being added (T13, T18).

## Contracts touched
Reads `Building`, `Town`; emits `houseChanged`, `folkArrived`, `folkLeft`, `tithePaid`, `almsArrived`, `chronicle`.

## Contract changes
No contract file changed. One edit outside **Owns**:
- `tests/ids.test.ts`: added `UNMADE_SFX` (`coins`, `folk_arrive`, `folk_leave`, `house_up`, `house_down`) and let the sfx audit accept those ids. Rule 7 says to emit design-listed ids before their presets exist, but the audit failed on any emitted id without a preset. T07 should delete the list when its presets land. Other wave-1 tickets that emit sfx will hit the same failure and may have made a similar edit: expect a small merge conflict here.

## Notes

### API (`src/game/folk/index.ts`)
- `folkModule`: system `folk`; listens to `dayPassed` and `seasonChanged`.
- `houseNeeds(w, b, level): HouseNeeds` → `{ fed, well, ale, minster }`. A need that `level` does not ask for is `true`, so the house qualifies for `level` when all four are true. A haunted house gets `false` for everything a level asks (a cot, level 1, asks nothing). Allocates a small object: fine for a card, not for a per-tick loop.
- `houseStatus(w, b): string`, at most 34 characters (tested over every combination), `''` for non-houses. Forms: `Being raised.` / `Haunted!` / `Croft. Lacks a well.` (its own level's needs are failing, so it is sliding) / `Croft. Wants ale and a minster.` (what the next level needs) / `Cot. A croft in 3 days.` (bettering itself) / `Longhouse. Content.`. When the full list of needs would not fit, it names as many as do.
- `moodParts(w): MoodPart[]` → `{ label, amount }`, non-zero parts in formula order: `The burh` (the base 50), `Fed` or `Hungry`, `No bed`, `Ale`, `Minster`, `Rune stones`, `Cold`, `Fear`, one per mod, `Favor`. Their sum, clamped 0..100, is `town.moodTarget`. It reads the live town, so between days it can run a little ahead of the stored `moodTarget`. Amounts can be fractions: round when drawing. Allocates.
- `titheNow(w): number`: whole silver one ordinary tithe pays right now.
- Events emitted: `houseChanged`, `folkArrived`, `folkLeft` (`mood` / `hunger`), `tithePaid`, `almsArrived`, `chronicle` (the abbey line only). Sfx: `house_up`, `house_down` (with `x`), `folk_arrive`, `folk_leave`, `coins`.

### Decisions
- **The day is lived in the system, not in the listener.** The listeners only count the calendar's announcements; `folk`'s `update` does the work. So eating always follows the day's harvest whether T05 produces in its `dayPassed` listener or in its system. If a petition freezes the clock on the same tick a day begins, that day's folk rules run on the first tick after the answer.
- **A season turn is handled before that season's first day**: tithe, then mods count down, then the day.
- **The first `seasonChanged` a world sees is skipped** (no tithe, no mod countdown). With `?t=N` that is the season the skip lands in, not spring of year 1.
- **`tithePaid` and `coins` are emitted only when the tithe is above 0**, so a town of no houses gets no "+0" popup. The monks' boon and the Writ multiply the total, which is then rounded down once.
- **Mod labels** come from `MoodMod.id`: underscores to spaces, first letter capitalised (`double_tithe` → `Double tithe`). T12: pick ids that read well, or tell me the labels you want.
- **Ranges** come from `covered()` / `rangeOf()` (the `BUILDINGS` ranges, with the Bell), not from `HOUSES.wellRange / aleRange / minsterRange`. The numbers are the same today; `covered` is what the play UI draws, so the two can't disagree. The `HOUSES` range fields are now unused: a balance pass must change `BUILDINGS[kind].range`.
- **Alms feed the folk the day they arrive.** If the folk were hungry that day, they eat from the cart and `town.hungry` is cleared, so the help does not also reset every house's progress. The cart also comes on a winter day the store reaches exactly 0 without anyone going hungry.
- **Departures**: the mood and hunger counters run independently, so a hungry, miserable town can lose two in a day. When the floor or `world.god` blocks a leaver the counter still resets. Counters reset whenever their condition stops holding.
- **Arrivals use the beds counted at the start of the day**, so a house that betters itself fills from the next day.
- **With the hall gone** the hall's beds and hearth are not counted and nobody comes or goes; eating, houses and mood still run (the rules module has ended the reign by then anyway).
- **Stores** are sums of tenths, so "enough" allows 1e-9 of slack and a store that would end within 1e-9 of 0 is set to 0. That is what "food is 0" means for the alms.
- Downgrades go one level at a time; a longhouse that loses its well drops to croft after 8 days and to cot 8 days later.

### Tests
`src/game/folk/folk.test.ts`, 36 tests. Most run `createGame({ modules: [calendarModule, folkModule] })` rather than `createHeadlessGame()`, so they stay exact after T05 and the foes land (staffing would otherwise overwrite the hand-set `staff`, and production would move the stores). One test runs the whole headless game for two idle years.

### Not verified
- Nothing here draws, so there is no gallery section and I did not look at the running game beyond the e2e smoke (6 passed on port 5156).
- Behaviour next to the real `works`, `moot` and foes: only against the stubs. The whole-game test (alms exactly once in two idle years) may need loosening at integration if wolves or production change when food runs out.
- The balance of the numbers was not looked at.

### Follow-ups
- T07: delete `UNMADE_SFX` in `tests/ids.test.ts`.
- T11 / T17: use `houseStatus`, `houseNeeds`, `moodParts`, `titheNow` from `src/game/folk`.
- T12: Double Tithe pays `titheNow(w) * DOOMS.tithe.titheTimes`.
- T15 / T20: `abandoned` can't happen through this module (the floor holds while the hall stands); only a terror taking folk can reach 0.
- T20: `startRun`'s skip (`?t=`) leaves the town as at day 0; folk, houses and stores are not fast-forwarded.
