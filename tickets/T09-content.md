# T09 — Content: the five shires, eighteen petitions, names and lines
Status: done
Wave: 1 · Depends on: T00 · Blocks: T12, T13, T17, T20

## Goal
The written and drawn content: five hand-made shire maps with charters and threat rules, the full set of moot petitions, hero names, and every line of text the chronicle, the king and old Wuffa say.

## Owns
- `src/content/shires.ts`, `src/content/moot.ts` (only the `PETITIONS` array), `src/content/names.ts`, `src/content/lines.ts` (new; export it from `src/content/index.ts`), `src/content/content.test.ts`
- `tools/sections/shires.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/brief.md` (the voice: dry, warm, cartoon; Old English as flavour, never homework)
- `docs/design.md` → Levels / content roster (the table is the spec for each shire), The moot, Foes, Menus and flow (Counsel, Chronicle), Scoring
- `src/content/shires.ts` (the `ShireDef` shape, the map legend, Meadowham as the example), `src/content/moot.ts` (the `PetitionDef` shape and three examples), `src/sim/types.ts` (`Need`, `Effect`)

## Requirements
1. **Shires.** Write all five `SHIRES` entries per the design table. Each map is 12 strings of 10 characters using the legend in `shires.ts`. Rules for every map: exactly one 2×2 `H` block, at least 2 plots from every edge; at least 55 meadow plots; the lairs and landings the shire's trouble needs (den for wolves, barrow for wights, cave for ettins, `L` on a water plot touching land for raiders), each at least 4 plots (Chebyshev) from the hall; water or forest laid out so that good farm, fisher and woodcutter spots exist but compete for the same meadow. Barrowdown has only a 2–3 plot pond; Ettinmoor has ≤ 6 forest plots; Saltmere has sea along the south edge with two landings; Wyrmfell has a den, a barrow and one landing. Meadowham may be retouched but keeps its character.
2. **Buildings on offer** per the table (each shire's list includes everything from the shire before). **Charter**: the goals in the table as `CharterGoal`s (text ≤ 24 chars). **Threat rules** (`ThreatRule`): start from: wolves `every 8, party 2, perYear 1, max 5` in winter; wights `every 12, party 1, perYear 0.5 (round down at use), max 3` in autumn and winter from year 2; raiders `every 14, party 2, perYear 1, max 6` in summer from year 2; ettins `every 30, party 1, perYear 0, max 1` in spring and autumn from year 2. Later shires get the same or slightly harsher numbers. **Start stores**: Meadowham 40/40/30 and 6 folk; later shires vary by ±10 to make their problem bite (Ettinmoor starts with 60 wood because there is little forest). **goldRenown**: your best estimate of a strong finish (Meadowham ≈ 700, Wyrmfell ≈ 1400); T20 tunes these.
3. **Petitions.** Eighteen `PetitionDef`s, six per faction, ids `<faction>_<slug>`, keeping the three examples (edit freely). Each: a named speaker (a small recurring cast: Abbot Cuthwin and Sister Hildeburg for the monks, Thegn Osric and Lady Aethelswith for the thegns, Old Wuffa and Goody Tate for the ceorls), up to four lines of ≤ 34 characters, option 0 = yes and option 1 = no with labels ≤ 14 characters. Mix the kinds: about a third are promises (`promise` with a `Need`, 3–5 seasons, `kept` and `broken` effects; breaking costs more than refusing), a third are pay-now trades (stores for favor/mood), a third are dilemmas that please one faction and annoy another. Typical sizes: favor ±5..15, mood ±5..10 for 2–4 seasons, stores 15..40. A promise must be achievable in any shire where it can be asked: if it needs a building not on offer in Meadowham, set `fromYear` and note it; add an optional `needsBuilding?: BuildingKind` field to `PetitionDef` (additive) that the moot uses to skip petitions whose building the shire doesn't offer.
4. **Names.** At least 12 huscarl and 12 hunter names (Old English, a mix of men's and women's, short enough for 10 characters), and 8 bynames.
5. **Lines** (`src/content/lines.ts`), all ≤ 38 characters so they fit the chronicle strip, as typed tables with `{placeholders}`: season lines per season; threat arrivals per foe kind and per terror (the terror also gets a ≤ 16-char banner title and a ≤ 34-char subtitle); foe deeds (`foeStruck` kinds); hero deeds (arrived, slew {foe}, leveled, died, paid bounty); house up/down; tithe; folk left by cause; promise kept/broken per faction; doom proclaimed per doom; lair cleared per kind; charter goal met; the six counsel hints from the design with ids (`hint_tap`, `hint_cot`, `hint_river`, `hint_winter`, `hint_well`, `hint_bounty`); the king's judgement lines: three per outcome (defeat by hall burned, defeat abandoned, bronze, silver, gold); reject reasons as short phrases ("Needs water beside it"). Give 2–3 variants where a line will repeat often. Export a tiny `fill(line, vars)` helper.
6. Gallery section `shires`: each map drawn as coloured plots with its legend, charter and threat rules listed.

## Tests
`content.test.ts`: every map obeys the rules in requirement 1 (sizes, one hall block, distances, minimum meadow, lairs and landings present for every threat kind listed, landing touches land); every charter text ≤ 24 chars; 18 petitions, 6 per faction, unique ids, text and label lengths, option effects in the typical ranges, every promise has a set `Need`; every line ≤ 38 chars; `createWorld({ shire })` succeeds for all five.

## Acceptance criteria
- [x] Five maps load with `createWorld` and pass the map rules
- [x] 18 petitions in the house voice; none is a real historical person or text
- [x] Every line table the design names exists and fits its width
- [x] build, test, lint pass; committed

## Out of scope
Balance tuning by bots (T20). Showing any of it (T17, T19).

## Contracts touched
Adds optional `needsBuilding` to `PetitionDef` (content type, additive).

## Contract changes
- `PetitionDef.needsBuilding?: BuildingKind` (`src/content/moot.ts`, additive, as the ticket asked). **T12 must skip a petition whose `needsBuilding` is not in `SHIRES[shire].buildings`.** Only `monks_minster` sets it today.
- New `src/content/lines.ts`, exported from `src/content/index.ts`. Nothing else outside the Owns paths was touched.

## Notes

### Shires (`SHIRES`)
- All five maps are written; `tools/gallery.html` → "Shires" draws them with charter, trouble (with the party size per year), start stores and land counts. Open meadow: Meadowham 82, Barrowdown 81, Saltmere 68, Ettinmoor 73, Wyrmfell 73.
- Meadowham's map is unchanged.
- "Meadow" in the 55-plot rule is counted as open `.` plots only (not the hall or a barrow).
- A landing "touches land" when an orthogonal neighbour is not water. All three landings touch meadow.
- Threat numbers: the ticket's starting values, with Ettinmoor (ettins every 28, wights every 11) and Wyrmfell (wolves every 7 and max 6, wights every 11, raiders every 13) turned slightly harsher. Saltmere's wolves and raiders are the base values.
- **For T13 (director):** the wight rule has `perYear: 0.5`. Use `Math.floor(party + perYear * (year - fromYear))` before the `max` clamp, or the party is fractional.
- Start stores: Barrowdown 50/40/40 (little water, and a minster to pay for), Saltmere 40/40/20 (silver is the charter's problem), Ettinmoor 40/60/30, Wyrmfell 40/30/40. Six folk everywhere.
- `goldRenown` 700 / 900 / 1050 / 1200 / 1400 are guesses for T20 to tune.
- Barrowdown's barrow is 4 plots from the hall and 2 from the pond on purpose: the watered farmland is where the wights walk.

### Petitions (`PETITIONS`)
- Eighteen, six per faction; per faction two promises, two pay-now trades, two dilemmas. Option 0 always raises the asking faction's favor and option 1 always lowers it; only option 0 ever carries a promise.
- Promises and why each can be kept anywhere it is asked: `monks_minster` (minster, 5 seasons; `needsBuilding: 'minster'`, so not in Meadowham), `monks_granary` (60 food, 3 seasons), `thegns_champions` (2 heroes, 4 seasons, `fromYear: 3`; two hides do it and every shire has the hide), `thegns_hoard` (80 silver, 4 seasons), `ceorls_wells` (2 wells, 3 seasons), `ceorls_crofts` (4 crofts, 4 seasons).
- The petition texts name when the promise falls due ("by midsummer" = 3 seasons, "by next autumn" = 4, "before next Yule" = 5), assuming T12 counts `seasonsLeft` down at each season change after an autumn petition. If T12 judges differently, the wording wants a look.
- `monks_brawl` *pays* 15 silver on yes (a fine); every other store change is a cost.
- No petition quotes a historical text. The six speakers are the cast the ticket names; they are invented people with ordinary Old English names.

### Names
- 12 huscarl + 12 hunter names (no name in both lists, each ≤ 10 characters), 8 bynames (≤ 13 characters).

### Lines (`src/content/lines.ts`), the API for T10–T19
- `fill(line, vars)` replaces `{key}`; unknown keys are left. `variant(lines, n)` picks variant `n` (wrapping), so sim code can pass `world.rng` output or a day count and stay deterministic. Every table entry of type `Lines` is a list of variants.
- Tables: `SEASON_LINES[season]` (`{year}`), `THREAT_LINES[kind]`, `TERROR_LINES[kind]` (`title` ≤ 16, `subtitle` ≤ 34, `arrived`, `slain` with `{name}`), `FOE_DEED_LINES[what]`, `FOE_GONE_LINES[kind]`, `LAIR_LINES[kind]` (`{name}`), `HERO_LINES.{arrived,slew,leveled,named,died,paid}` (`{name}`, `{foe}`, `{level}`, `{byname}`, `{silver}`), `HOUSE_LINES.up[2|3]` / `.down[1|2]` (keyed by the new level), `TITHE_LINES` (`{silver}`), `FOLK_ARRIVED_LINES`, `FOLK_LEFT_LINES[cause]`, `ALMS_LINE`, `PROMISE_LINES[faction].kept/.broken`, `DOOM_LINES[id]`, `GOAL_LINES` (`{goal}` = the charter goal's text), `HINT_IDS` / `HINTS[id]` / `HINT_SPEAKER`, `JUDGEMENT_LINES[id]` (three each) with `judgementId(cause, torc)`, `REJECT_LINES[reason]` and `COST_LINES.{wood,silver,food}`.
- `FOE_WORDS[kind]` gives a foe mid-sentence ("an ettin", "the Barrow-King") for `{foe}`; `LAIR_WORDS[kind]` likewise. `WATCH_NAME` ("The watch") is the `{name}` for a kill by a tower.
- **Widths are tested with a hero's short name.** Pass the name without its byname to `{name}`; "Sunngifu the Unhurried" would overflow some lines. The byname gets its own line (`HERO_LINES.named`).
- The alms line is "A grain cart from the abbey. No note." The design's wording ("A cart of grain from the abbey. No note.") is 40 characters, over the 38 limit. `docs/design.md` still quotes the long one; I did not edit docs.
- `REJECT_LINES.cost` is generic ("Not enough in the stores") because `RejectReason` has only `cost`; a UI that knows which store is short should use `COST_LINES`.
- Extras beyond the ticket's list, added because a neighbour will want them: `FOE_GONE_LINES`, `FOLK_ARRIVED_LINES`, `HERO_LINES.named`, terror `slain` lines.
- The UI font is proportional, so the character limits are the ticket's rule of thumb, not a pixel guarantee. The widest chronicle line measures 178 px of the 240 px strip.

### Not verified
- Nothing here is played: no module reads the petitions, lines or the four new shires yet, and the threat numbers, start stores and `goldRenown` are untested guesses until T20's bots run.
- The gallery section was checked by eye in Chromium at 2× only. `npm run e2e` was not run (nothing in this ticket reaches the app's runtime path beyond `createWorld`, which the unit tests cover).
