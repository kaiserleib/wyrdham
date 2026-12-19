# T26 — Five new shires
Status: todo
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
- [ ] Five new playable shires with maps, charters, threats, terrors and errands
- [ ] Terror name and multipliers work; several lairs of a kind work
- [ ] First five shires' bot hashes unchanged by the director and terrors changes
- [ ] `docs/design.md` roster table extended to ten rows
- [ ] build, test, lint pass; committed

## Out of scope
Balance and difficulty targets (T30). The shire map screen with ten banners (T29). New art: none needed (the maps use existing terrain; terrors keep their sprites).

## Contracts touched
`ShireDef.years/errands/terrorName/terrorMul`, `Errand`.

## Contract changes

## Notes
