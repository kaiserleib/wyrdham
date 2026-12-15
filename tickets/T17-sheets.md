# T17 — Sheets: dooms, charter, petition, bounty and hero cards, chronicle and counsel
Status: done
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
- [x] In `npm run dev` (port 5117, `?mute`, 390×844 touch emulation): proclaim a feast, answer a petition (jump with `__game.world.run.time = 150` if needed), post a bounty on the den and see a hero go
- [x] The charter sheet opens once at the start and the clock is stopped until it closes
- [x] No line overflows the strip or a sheet at 240 px
- [x] build, test, lint pass; committed

## Out of scope
The top/bottom bars and build drawer (T11). Particles and banners (T16).

## Contracts touched
May extend the play UI's plot handler signature (additive).

## Contract changes
- None to the contracts or the play UI (T11 had already given `registerPlotHandler` the tapped `x, y`).
- `e2e/smoke.spec.ts` (not mine: one added line): the "title to play" test taps the Charter sheet's `begin` item before it expects the clock to run. Without it the smoke test fails, because the charter now holds the clock at the start of a reign. T19 edits the same file for the shire step: keep both.
- The bounty card calls `drainCommands(w)` (`sim/commands.ts`) right after it issues a bounty. See Notes → "Bounty card".

## Notes
Everything is in `src/game/sheets/`; `index.ts` re-exports what other code may want.

**API**
- `sheetsModule`: `init` plugs into the play UI once for all worlds (`registerBarAction('dooms' | 'charter')`, one `registerPlotHandler`), a system `sheets` (strip clock, party lines, counsel) and the layer `chronicle` at z 105.
- `sheetsOf(w)` → `{ dooms, charter, petition, bounty, hero }` (each has `.sheet` plus `refresh()` / `refresh(begin)` / `show(def)` / `showLair(lair)` / `showFoe(foe)` / `show(hero)`; open with `playUi.openSheet(w, x.sheet)`). `stripOf(w)` → the `Strip`. Both are for tests, the gallery and screenshots.
- Sheet ids (`playUi.host(w).current.id`): `dooms`, `charter`, `petition`, `bounty`, `hero`. Button ids for `__scene.items()` and e2e: the four doom ids; `begin` (charter, first opening only); `yes` / `no` (petition); `post` (bounty); `close` on all but the petition.
- `effectSummary(effect, promise?)` → `"-20 food, ceorls +10"`; `effectParts`, `effectLines` (wrapped between parts).
- Strip: `createStrip`, `pushLine(strip, text, tone, hint?)`, `tickStrip(strip, dt)`, `drawStrip(r, strip)`; `SHOW_SECONDS` 6, `MIN_SECONDS` 1.5, `HINT_SECONDS` 6, `QUEUE_MAX` 3.

**Calls I made (the user was away)**
- **Charter at the start.** It opens on `runStarted` only when `time` is 0, with a primary **BEGIN THE REIGN** button (216×32) under it, because the ✕ alone is a poor one-thumb target for the first tap of a reign. A reign entered part-way (`?t=`) opens nothing, so store shots and ad capture are not blocked. **A bot or autopilot that starts at t = 0 in the browser must close it** (`playUi.closeSheet(world)`, or tap `begin`), or the scene never steps. From the bar the sheet has no BEGIN. D and C toggle their sheets.
- **"The torc it would earn now"** is `torcFor(true, …)`: what the reign is worth if the last Yule came now with the hall standing. So it reads BRONZE NOW from the first day. At silver it shows `GOLD AT <goldRenown>` instead, which is the number the player wants then.
- **Charter height** is fitted to its content (≤ 210): at most 8 mood parts (two to a row; the eighth cell becomes "+N more") and 2 promises then "+N more". With BEGIN showing, 4 and 1. Mood amounts are rounded; parts that round to 0 are left out.
- **Petition summaries** are words, not icons, wrapped between parts into the half of the sheet under each button (two lines at most with today's petitions). An option that swears a promise adds "an oath"; what is sworn is in the petition's own text. The sheet's height follows the text (3 or 4 lines).
- **Bounty card.** The reign is stopped while a card is open, so an issued bounty would wait in the queue until the card closed: the silver on the card and in the top bar would not move, and tapping again would give no sign. The card therefore calls `drainCommands(w)` straight after `issue()`. Nothing else can be queued or change while a sheet is open, so the result is the same as draining on the next tick. It is disabled under 20 silver ("Not enough silver.") and when four other targets hold bounties ("Four bounties is the limit."). A cleared lair is a short card with "Cleared." and no button. The hint line names the cheapest hero, idle ones first ("Hild wants 20." / "Hild will go for that." / "No hero in the burh to take it."), using `heroPrice`, so a thegns' bane shows the doubled price.
- **Taps on walkers.** One plot handler: `pickAt` first (foe → bounty card, hero → hero card), then a lair on the plot. The tapped plot stays selected, so the map slide and the cursor follow it.
- **Chronicle: what is held back.** One threat line per party: foes of one kind appearing within `PARTY_GAP` (4 s) of each other are one party, and the line is sent at the end of the tick, so a terror's pack or crew spawned in the same tick as `terrorArrived` is not also announced as ordinary wolves. After the terror has arrived no ordinary arrival or leaving is told. Repeats are throttled on the reign's clock (`REPEAT`): `foeStruck` 8 s per kind of harm, a party leaving 6 s per kind, kills 3 s per hero, house changes 4 s per level and direction, folk leaving 8 s per cause. Without this a wolf pack fills the strip.
- **Not told:** `folkArrived` (one every 2 to 3 seconds in a healthy town would drown everything else; `FOLK_ARRIVED_LINES` is unused). Kills by a tower are credited to "The watch", and the fyrd's to "A fyrdman" (the fyrd's hero name is the kind's name, which reads badly in "{name} slew…").
- **Strip clock.** It runs in the `sheets` system, so it stops with the reign (a sheet, the pause overlay), and it divides `dt` by `playUi.speed`, so a line lasts 6 real seconds at 2× as well. The strip is not drawn while a sheet covers it. Text wider than the strip falls back to the small font (nothing in `lines.ts` needs it today).
- **Counsel conditions** (checked twice a second, Meadowham only, no sheet open, one hint at a time, marked seen when given): `hint_tap` nothing built yet in year 1; `hint_cot` after `hint_tap` has been seen and no cot stands; `hint_river` a cot stands and no farm; `hint_winter` autumn of year 1; `hint_well` three finished cots and no well; `hint_bounty` a hero (not fyrd) has arrived this reign and the den is not cleared. A hint whose moment never comes in one reign stays unseen for the next.

**Follow-ups**
- T20: the ad capture and autopilot from t = 0 need to close the charter (above). `docs/tech-stack.md` says sheets draw at z 110; the only layer here is the strip at z 105, and the sheets themselves are drawn by the play UI's host at z 100.
- T20 / T22: the e2e could now tap a doom, a petition and a bounty by item id.
- A disabled doom row gives no reason on tap (a disabled `SheetButton` can't be pressed); the red cost or the "READY IN N SEASONS" text is the explanation.
- The top bar's silver does not flash when POST is disabled.

**Verified**
- `npm run build`, `npm run test` (994 pass), `npm run lint`, and `E2E_PORT=5167 npm run e2e` (6 pass, with the one-line edit above).
- By taps at 390×844 on the dev server (`.shots/play.cjs`): the charter opens and the tick stays 0 until BEGIN; a feast is proclaimed; a hide's hunter is sent to the den by a posted bounty; the hero card opens on a tap; the petition at `run.time = 150` ignores a tap outside and is answered. No console errors. Each gallery card was looked at.

**Not verified**
- Terror lines against the real terrors (T18 is being built alongside): tested with synthetic `terrorArrived` / `terrorSlain` events only.
- The keyboard paths (arrows and digits inside these sheets) beyond D and C: they are the sheet host's, and were not exercised here.
- A real phone.
