# T09 — Content: the five shires, eighteen petitions, names and lines
Status: todo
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
- [ ] Five maps load with `createWorld` and pass the map rules
- [ ] 18 petitions in the house voice; none is a real historical person or text
- [ ] Every line table the design names exists and fits its width
- [ ] build, test, lint pass; committed

## Out of scope
Balance tuning by bots (T20). Showing any of it (T17, T19).

## Contracts touched
Adds optional `needsBuilding` to `PetitionDef` (content type, additive).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
