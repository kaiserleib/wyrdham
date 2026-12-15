# T17 — Sheets: dooms, charter, petition, bounty and hero cards, chronicle and counsel
Status: todo
Wave: 3 · Depends on: T10, T11, T12, T14, T15 · Blocks: T20

## Goal
The rest of the in-reign interface: the three faction-and-decree sheets, tapping lairs, foes and heroes, the chronicle strip that narrates the reign, and old Wuffa's hints.

## Owns
- `src/game/sheets/**`
- `tools/sections/sheets.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE3-NOTES.md` (the APIs waves 1–2 actually landed)
- `docs/design.md` → Menus and flow (sheets list, Counsel, Chronicle), The moot, Heroes (Bounties), Controls
- `docs/art-direction.md` → UI
- `src/game/playui` (`playUi.openSheet`, `registerBarAction`, `registerPlotHandler`, `host`), `src/ui/sheet.ts`, `src/ui/kit.ts`
- `src/content/lines.ts`, `src/content/moot.ts`; exports of `src/game/moot` (`promiseText`, `favorState`), `src/game/heroes` (`heroStatus`, `bountyOn`), `src/game/rules` (`summary`), `src/game/folk` (`moodParts`), `src/game/townview` (`pickAt`), `src/meta` (`hintSeen`, `markHint`)

## Requirements
1. `sheetsModule`: `init` registers with the play UI; one layer `chronicle` at z 105 for the strip.
2. **Dooms sheet** (bar action `dooms`): four 216×40 rows per the design: icon `icon_doom_<id>`, name, cost (food / silver via `doomSilver`), the two `desc` lines, and when cooling down "READY IN N SEASONS" with the row disabled; rows that fail `canDoom` for cost are disabled. Tap = issue `{ type: "doom", id }` and close.
3. **Charter sheet** (bar action `charter`; also opened automatically once at the start of a reign, before the clock runs): the shire name, each goal with `icon_tick`/`icon_cross`, renown so far and the torc it would earn now, three favor bars with the faction badge and a mark at boon/bane (label "BOON"/"BANE" when active), the non-zero `moodParts`, and outstanding promises via `promiseText`. Height ≤ 210; if promises overflow show the first two and "+N more".
4. **Petition sheet**: on `petitionRaised` open a `modal` sheet (no ✕, outside taps ignored): the speaker, the faction badge, the text lines, and the two option buttons (100×40; option 0 primary) with a one-line summary of what each does built from its `Effect` (e.g. "−20 food, ceorls +10"). Tap = issue `{ type: "petition", choice }` and close. If another sheet is open when it is raised, replace it.
5. **Bounty card**: a plot handler for lair plots, and a tap on a foe (`pickAt`), open a card: name, hp bar, "SILVER ON IT: N", the going rate of your cheapest idle hero (`heroPrice`) as a hint ("Hild wants 20"), and the primary **POST 20 SILVER** button (disabled with < 20 silver, on a cleared lair, or at the 4-target cap) which issues the command and stays open so it can be tapped again. A cleared lair shows "Cleared." only.
6. **Hero card**: a tap on a hero opens: name, kind, level, kills, hp bar, `heroStatus`. No buttons but ✕.
7. To catch taps on foes and heroes before plots, register a plot handler that first calls `pickAt` with the tap point (extend `registerPlotHandler`'s callback to receive the playfield x, y if it doesn't: an additive change to the play UI, list it).
8. **Chronicle** (`src/game/sheets/chronicle.ts`): listens to the events the design names and turns them into `chronicle` events using `src/content/lines.ts` (season changes, threat arrivals: one line per party not per foe, `foeStruck`, hero deeds, house changes, tithe, folk leaving, promises, dooms, lairs, goals). Modules that already emit their own `chronicle` lines (alms, promises, heroes, rules) must not be doubled: check `tickets/WAVE3-NOTES.md` for which do. The strip (y 318..334) shows the latest line with its tone diamond, fading after 6 s; lines arriving within 1.5 s of each other queue (max 3, oldest dropped). Chronicle generation is presentation: use its own rng for variants.
9. **Counsel**: the six hints in the design, each with its condition, shown on the strip in ink italics-free plain text prefixed "WUFFA:" only in Meadowham, only when no sheet is open, each once ever (`hintSeen`/`markHint`). A hint holds the strip for 6 s.
10. Gallery: each sheet with sample data; the strip cycling lines.

## Tests
Unit tests with a headless world and synthetic pointers: each sheet's buttons issue the right command; disabled states; the petition sheet can't be dismissed and freezes until answered; effect summaries; the bounty card on a lair, a foe and a cleared lair; chronicle queueing and party-level dedup; each hint's condition fires once.

## Acceptance criteria
- [ ] In `npm run dev` (port 5117, `?mute`, 390×844 touch emulation): proclaim a feast, answer a petition (jump with `__game.world.run.time = 150` if needed), post a bounty on the den and see a hero go
- [ ] The charter sheet opens once at the start and the clock is stopped until it closes
- [ ] No line overflows the strip or a sheet at 240 px
- [ ] build, test, lint pass; committed

## Out of scope
The top/bottom bars and build drawer (T11). Particles and banners (T16).

## Contracts touched
May extend the play UI's plot handler signature (additive).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
