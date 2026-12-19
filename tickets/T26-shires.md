# T26 — Five new shires
Status: done
Wave: 5 · Depends on: T00b · Blocks: T30

## Goal
Shires 6 to 10, Fenwick, Holloway, Twyford, Grimsdyke and Kingsburh, each a hand-made map with its own problem, charter, threats, errands and a stronger form of an earlier terror, playable to the end.

## Owns
`src/content/shires2.ts`, `src/game/terrors/**` (support for `terrorName` and `terrorMul`), `src/game/director/**` (several lairs of one kind), the terror banner and chronicle names wherever they are built (if that is `content/lines.ts`, a minimal edit reading `w.shire.terrorName`), `src/content/content.test.ts` checks for the new shires.

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "Ten shires" (the spec), "Levels / content roster", "Foes", "Terrors", "Difficulty targets"; `src/content/shires.ts` (the first five, and the comment above each map about its problem); `src/content/shireParts.ts`; `src/game/terrors/`; `src/game/director/index.ts`; `tickets/T20-BALANCE.md`.

## Requirements
1. Five `ShireDef`s replacing the stand-ins, map legend as in `ShireDef.map`'s comment. Each map sets one clear problem in a comment above it, like the first five. Land per the design table; check every map has enough meadow near the hall for a town of 50+ folk, at least one forest plot touching meadow and one water plot touching meadow (or say why not), and that landings are water on the edge where boats can come.
2. Threat rules built from `shireParts.ts` with numbers turned. Kingsburh has everything from year 1. Party sizes and intervals start from the first five and lean harder; T30 balances.
3. Charters of three goals each, of the kinds a last fight doesn't take away. `goldRenown` a first estimate (T30 sets it from the expert bot).
4. `years` 6, 7, 7, 7, 8. `buildings`: all. `start` stores comparable to Wyrmfell's.
5. Terror variants: `terrorName` and `terrorMul` (`hp`, `dmg`, `boats`) applied by the terrors module at arrival (hp and max hp, every damage it deals including breath and summons' own stats unchanged, Skarde's boat count). Banner and chronicle use `w.shire.terrorName ?? <usual name>`.
6. Several lairs of one kind (two dens in Holloway, two caves in Grimsdyke): the director sends each party from the next uncleared lair of that kind in turn, and nothing once all of them are cleared. A shire with one lair behaves exactly as before (compare `HASHES` for the first five shires before and after: unchanged).
7. Errand chains (four to seven each) written inline in `shires2.ts` using the `Errand` type, aimed at that shire's problem ("Raise a tower where the fords meet").
8. Shire blurbs ≤ 34 characters, names ≤ 12.

## Tests
Content: maps valid (the existing per-shire `content.test.ts` checks run over all ten), lair and landing placement, charters fit, errands fit (the same checks T25 adds; if T25's checks aren't merged yet, write yours so they don't collide: one `describe` per shire file). Terrors: `terrorMul` applied, the name used, extra boats land. Director: alternation across two dens, none after both cleared. A headless reign of each new shire with the typical bot reaches the end without an error (balance not yet asserted).

## Acceptance criteria
- [x] Five new playable shires with maps, charters, threats, terrors and errands
- [x] Terror name and multipliers work; several lairs of a kind work
- [x] First five shires' bot hashes unchanged by the director and terrors changes
- [x] `docs/design.md` roster table extended to ten rows
- [x] build, test, lint pass; committed

## Out of scope
Balance and difficulty targets (T30). The shire map screen with ten banners (T29). New art: none needed (the maps use existing terrain; terrors keep their sprites).

## Contracts touched
`ShireDef.years/errands/terrorName/terrorMul`, `Errand`.

## Contract changes
None to the contract files. Additive, outside the contracts:
- `src/content/shires2.ts` exports `terrorLines(def)`, `terrorTitle(def)` and `VARIANT_TERROR_LINES` beside `NEW_SHIRES`.
- Small edits outside `terrors/` and `director/`, each the "banner and chronicle names wherever they are built" the ticket owns: `src/game/sheets/chronicle.ts` (two lines: `terrorLines(w.shire)` instead of `TERROR_LINES[e.kind]`), `src/gfx/fx/fxSystem.ts` (`onTerror` asks `terrorLines` first), `src/game/townview/index.ts` (the hp bar's name), and one test each in `chronicle.test.ts` and `reactions.test.ts`. `content/lines.ts` is untouched.
- `src/content/content.test.ts`: one line in the shared per-shire check (Holloway's ettin needs no cave) and one new `describe('the five new shires (shires2.ts)')`.
- New test file `tests/sim/shires2.test.ts` (a whole reign of each new shire by the typical bot).
- `docs/design.md`: roster table to ten rows; the director paragraph (several lairs, edge parties, the 15 s season arithmetic); the terrors paragraph (`terrorMul`, `terrorName`); Fenwick's raiders "from year 2" in the 1.1 table.

## Notes

### What is here
- **`NEW_SHIRES`** (`content/shires2.ts`): Fenwick, Holloway, Twyford, Grimsdyke, Kingsburh, each with a comment above its map stating its problem, a charter of three goals, threats from `shireParts.ts`, `years` 6/7/7/7/8, every building, and an inline errand chain of seven steps.
- **`terrorLines(def): TerrorLines | undefined`**: the banner title and subtitle and the chronicle's arrived/slain lines for the terror of the shire in play. The five new shires have their own (`VARIANT_TERROR_LINES`); a def with only a `terrorName` (the Wyrdmark may set one) gets lines made from the name, cached per def in a `WeakMap`; otherwise `TERROR_LINES[def.terror]`. `terrorTitle(def)` is the title alone. Anyone who shows the terror's name (T29's shire map, the judgement) should call these, not `FOES[kind].name`.
- **`terrorMul`** (terrors module): `hp` sets `hp` and `maxHp` to `round(FOES.hp × mul)` at arrival; `dmg` multiplies `bite`, `strike` (so the siege, Greyback, Grum-and-Grim) and Hrimfang's breath through `dmgMul(w)` in `terrors/moves.ts`; `boats` is added to `TERROR_RULES.skarde.boats` (the third boat lands back at the first landing). Packs, wights and crews keep their own stats.
- **Several lairs of a kind** (director): per rule it remembers the index in `w.lairs` its last party came from and takes the next uncleared lair of that kind after it, wrapping. One lair: always that lair, and no rng call was added, so the first five shires' 200 bot hashes are byte-identical before and after (`HASHES=… HASH_SHIRES=meadowham,barrowdown,saltmere,ettinmoor,wyrmfell`, compared with `cmp`). The rotation carries over from season to season and year to year. The terror still rises from the first uncleared lair of its kind.

### Calls made (the user was away)
- **Clearing one of two lairs does not lessen the trouble**, it only moves it: that is what "each party from the next uncleared lair in turn, and nothing once all are cleared" says. The map comments and Wuffa's lines say so ("Clear one den and the other still hunts").
- **A season is 15 s**, and a rule's first party comes `every / 2` in. So `ETTINS`' stock `every: 30` sends nothing at all (Ettinmoor uses 28): Holloway and Kingsburh use 26, and Grimsdyke uses 9 to fit two ettins into an autumn, one from each cave. A content test checks every new rule can fire.
- **Fenwick's raiders start in year 2**, not year 1 ("each summer" in the design table): year-1 boats arrive at 67 s, before a tower can be afforded. Design table amended. Its landings are one row in from the edge on channels that run to the edge ("inside the fen" as far as the 4-plot rule from the hall allows); a test floods each landing's water to the map's edge.
- **Holloway has no cave**: its ettin comes over the edge (the director already does this for a kind with no lair on the map). The shared content check that every trouble has its lair skips that one rule.
- **Twyford's fords** are meadow gaps in the river. Nothing in the game pathfinds, so they are land to build on, not a rule; the shire's real problem is that the wood and the den are on the far bank and a landing sits on each flank. Skarde keeps his name there (no `terrorName`) but has his own subtitle ("Three ships this time").
- **Grimsdyke and Kingsburh** keep their terrors' names (the design gives none) with their own banner subtitle and arrival line.
- **Staged buildings**: each chain holds back two or three kinds (Fenwick tower, minster; Holloway hide, lodge; Twyford tower, smithy; Grimsdyke lodge, minster; Kingsburh hide, tower, minster), always behind cheap early errands so a stuck reeve is never locked out for long, and never cot, farm, fisher, woodcutter or well. No errand uses `hold`.
- **Errand needs** use `bounties` (Holloway, Grimsdyke) and `heroLevel` (Kingsburh), which `needMet` learns in T25.

### Not verified / for later tickets
- **Until T25's errands module is merged, held-back kinds are never offered** in these five shires (the stub never starts an errand), so on this branch alone Fenwick's "A minster" and Holloway's "Both dens cleared" cannot be met. After the merge, check one chain end to end in the browser. The errand chains themselves were only checked statically (content tests), not played.
- **Balance is T30's.** A probe with errands switched off (everything offered), 10 seeds, as of this commit:

| Shire | Typical: hall / charter | Expert: hall / charter / gold | Expert median renown | `goldRenown` set |
|---|---|---|---|---|
| Fenwick | 8 / 1 | 10 / 9 / 7 | 1782 | 1800 |
| Holloway | 10 / 8 | 10 / 10 / 10 | 2991 | 2900 |
| Twyford | 4 / 1 | 6 / 3 / 1 | 1445 | 1700 |
| Grimsdyke | 0 / 1 | 5 / 10 / 4 | 1862 | 1900 |
| Kingsburh | 0 / 0 | 4 / 4 / 1 | 1814 | 2000 |

  (Gold counts were taken against the earlier estimates, so they are a guide only.) Holloway is too kind for slot 7 and Grimsdyke and Kingsburh too hard for the typical bot: every typical loss there is to the terror (Grum-and-Grim's damage is the knife edge T20 found; × 1.15 is the design's number). Twyford's bots lose about 20 buildings a reign to raiders. The first threat numbers were much harsher (Twyford two boats a summer, Kingsburh Wyrmfell's rules from year 1: no bot held either) and were turned down to these.
- `tests/sim/table.ts` → `playReign` still runs `REIGN_SECONDS + 120` s, too short for 7- and 8-year reigns (T30 owns it); `tests/sim/shires2.test.ts` calls `runSim` with the shire's own length.
- Seen in the browser (`?shire=…&t=…`): all five maps, the Fen-King's and Greyback's Dam's names on the hp bar and the chronicle line. The banner text was checked by test, not by eye. Not checked on a phone. `npm run e2e`: 14 passed, 4 failed (two tests on both devices: the shire map's "one open, four locked" and `?save=all`'s "five heirlooms"), both asserting the five-shire, five-heirloom menus that wave 0 already outgrew and T29 rewrites; not re-run on `main` to prove they fail there too.

### T26b (after the wave merge)
T25's chain rules (`content.test.ts` → `errands`) landed after these chains were written and eight of them failed on `main`. Fixed in `shires2.ts` only: every errand now has a `say` from Wuffa, and the staged kinds arrive as in Barrowdown and Saltmere, one errand before the errand that asks for them, the last by the third errand. Fenwick: the tower comes with "Raise 2 fishers", the minster with the tower errand. Twyford: the tower with "Raise 2 fishers", the smithy with the west-tower errand. Kingsburh: the hide with "Have 4 cots" (so from the first day, with its chronicle line), the tower and the minster together with the hide errand, because every trouble there starts in year 1 and the bots need the full 60 days for four cots. Holloway and Grimsdyke already passed that rule and keep their order (hide then lodge; lodge then minster, each with the errand that asks for it); they only gained lines. No errand was added, dropped, reordered or reworded, no number moved, and `UNLOCK_LINES` already had a line for all five staged kinds, so `errands.ts` is untouched. `tests/sim/shires2.test.ts` now also checks, in a typical bot's whole reign in each shire, that every staged kind is unlocked once, the whole drawer is there before the end of year 2 (day 61 to 72 in play) and the chain runs to its last errand; and with the expert bot over three seeds, that Fenwick's minster goal is met after the mason comes and Holloway's "Both dens cleared" is met by heroes who came after the hide. Seen in those runs and left for T30: the bots let most of these errands lie (they do not read them), the typical bot never raises a lodge in Grimsdyke, and both bots are slow to four cots in Kingsburh. Not verified: the chains were not played by hand or looked at in the browser.
