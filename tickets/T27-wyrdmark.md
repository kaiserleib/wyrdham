# T27 — The Wyrdmark generator
Status: done
Wave: 5 · Depends on: T00b · Blocks: T29, T30

## Goal
`generateWyrdmark(seed, depth)` makes a good, varied, playable shire from a six-digit seed, the same one every time on every device, harder with depth.

## Owns
`src/wyrd/**`, `src/content/wyrd.ts`, a gallery or tools page section that shows a grid of generated maps for a range of seeds (`tools/sections/wyrd.ts` and its one-line registration).

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "The Wyrdmark" (the spec) and "Levels / content roster"; `src/content/shires.ts` and `shireParts.ts` (what a `ShireDef` is, and the map legend); `src/engine/rng.ts` (use `createRng` with a string made from the seed; never `Math.random`).

## Requirements
1. Pure and deterministic: same `(seed, depth)` → deep-equal `ShireDef`; depth never changes the land, terror or charter kinds, only numbers. Its own rng from the seed (`createRng('wyrdmark:' + seedText(seed))`), separate from the reign's.
2. Land per the design: value noise (two octaves is plenty) thresholded into meadow, forest, rock, water; optional sea along one edge with one or two landings (`L`); the hall's 2×2 near the middle on meadow; at least 40 meadow plots and 10 within 3 plots of the hall; at least 3 forest and 2 water plots that touch meadow; lairs (1–3 of den, barrow, cave) at least 4 plots from the hall on fitting terrain. Re-roll from the same rng on a failed check (cap the attempts; the last resort is a safe fallback layout, still seeded).
3. Threats from what is present (the ordinary rules in `shireParts.ts`; raiders only with landings), at least two kinds; depth scaling per `WYRD` and the design. Terror by the seed among the five (Skarde only with landings; Hrimfang always possible); `terrorMul` from depth.
4. Charter: three goals from the design's pool, numbers × depth factor, texts ≤ 24 characters. `years` = `WYRD.years`. `buildings` all. No errands. `goldRenown` = `WYRD.goldBase + WYRD.goldPerDepth × (depth − 1)` (T30 calibrates the two numbers).
5. Name from Old English parts (≥ 20 first parts × ≥ 15 endings, ≤ 12 characters), blurb ≤ 34 characters naming its trouble.
6. Export `generateWyrdmark`, `seedText`, `wyrdRunSeed`, `randomSeed(rng-free: takes a number 0..1 from the caller)`, `parseSeed(text): number | null`.
7. Tools: a page section drawing 24 seeds' maps as thumbnails with name, terror and charter, and a box to type a seed.

## Tests
Determinism; every check in 2 holds for 2,000 consecutive seeds (fast: no sim); depth changes numbers only; texts fit and are drawable (use `content.test.ts`'s `drawable`); `createWorld({ shire: 'wyrdmark', shireDef })` loads 200 seeds without throwing; a headless typical-bot reign on 5 seeds reaches the end. Spread: across 2,000 seeds each terror appears ≥ 10% (Skarde within the sea seeds), each lair kind appears, sea appears in 25–60%.

## Acceptance criteria
- [x] Deterministic, valid, varied generation with depth scaling
- [x] Tools page shows a grid of lands
- [x] build, test, lint pass; committed

## Out of scope
The Wyrdmark screen, the keypad, saving seeds (T29, T28). Balance (T30).

## Contracts touched
Produces `ShireDef` (`depth`, `terrorMul`, `years`).

## Contract changes
None. `src/content/wyrd.ts` (owned) gained fields on `WYRD` (`everyMin`, `partyDepths`, `capBonus`, `start`) and the tables `WYRD_LAND`, `WYRD_CHARTER`, `WYRD_NAMES`, `WYRD_BLURB`; nothing was removed or renamed. No file outside Owns was edited (the gallery picks `tools/sections/wyrd.ts` up by glob, so there is no registration line).

## Notes

**API (`src/wyrd/index.ts`)**
- `generateWyrdmark(seed, depth): ShireDef`. Pure. A depth below 1 or not a whole number is floored to at least 1; a seed out of range is clamped as `seedText` clamps it. Always sets `years`, `depth` and `terrorMul: { hp, dmg }` (both 1 at depth 1). No `errands`, no `terrorName`.
- `planWyrdmark(seed): WyrdPlan`: the seed's part before depth (land plan, map, `attempts` (0 = the fallback layout was used), name, base threats, terror, charter kinds and base numbers). The tools page uses it; T29 need not.
- `seedText(seed)`, `wyrdRunSeed(seed, depth)` (unchanged), `randomSeed(u)` (u in 0..1 from the caller, e.g. `Math.random()` in a scene), `parseSeed(text): number | null` (one to six digits, spaces around allowed).
- `landFault(grid, plan)`: the generator's own checks, exported for tests.
- Starting a reign: `createWorld({ seed: wyrdRunSeed(seed, depth), shire: 'wyrdmark', shireDef: generateWyrdmark(seed, depth) })`.

**How it works**
- The rng is `createRng('wyrdmark:' + seedText(seed))`, forked into `plan`, `land`, `threats`, `charter` and `name`, so tuning one part does not move the others. Depth is applied after every draw, so it cannot change the land or the kinds.
- The plan (sea or not and on which edge, one or two landings, which lairs) is drawn first, and every re-draw of the land keeps to it. So the spread of seas, lairs and terrors is exact and not bent by which lands fail their checks. A plan with one lair and no sea gets a second lair (two kinds of trouble at least).
- Land: two noise fields (height, damp), two octaves each. Lowest heights are water, highest rock, the dampest of the rest forest; the shares are drawn per draw (`WYRD_LAND`, squared so most lands are mild and a few are fens, moors or wealds). Sea: a strip one or two plots deep along the planned edge. Hall: a random one of the nine middle spots (top-left at columns 3..5, rows 4..6) whose four plots are meadow.
- Checks are a little stricter than the design's (44 meadow, 14 near the hall, and the scripted shires' "3 meadow plots beside water, 2 with three forest neighbours"), all in `WYRD_LAND`. Lairs and landings also keep 3 plots from each other. Over 2,000 seeds: 69% pass on the first draw, the worst took 9 of the 60 allowed, the fallback was never used; mean meadow 73, least 47. The fallback (open meadow, a wood, a crag, a pond, the plan's lairs and sea at fixed plots, mirrored by the rng) is tested for every kind of plan.
- A second landing is asked for half the time but placed only if the shore has room 3 plots from the first.
- Threats: `WOLVES`, `WIGHTS`, `RAIDERS`, `ETTINS` for den, barrow, landings, cave, always in that order, each `every` turned ±1 s (ettins ±2) by the seed. Depth: party + floor((depth − 1) / 2), cap + the same but at most + 2, `every` × max(0.6, 0.95^(depth − 1)) rounded to 0.1 s and never under 5 s.
- Terror: an even pick among Hrimfang, the terror of each lair present, and Skarde if there are landings. Over 2,000 seeds: Hrimfang 30%, Greyback 20%, Grum-and-Grim 20%, the Barrow-King 19%, Skarde 27% of the sea lands; sea 41%.
- Charter: three of the six kinds, shown in the pool's order, base numbers from `WYRD_CHARTER`, × (1 + 0.1 × (depth − 1)), silver rounded to 5.
- Blurb: two kinds "Wolves and wights. A dead king."; three "All but raiders. Then frost."; four "Every trouble. Two heads." Longest is 33 characters.

**Calls made (the user was away)**
- Charter numbers have caps (`WYRD_CHARTER.cap`: 90 folk, 24 crofts, 8 longhouses, 500 silver, 4 rune stones, lairs cleared never more than the lairs on the map) so a deep Wyrd cannot ask for what the 10 × 12 map cannot hold. The design gives no cap; T30 should set them.
- A terror tied to a lair (Greyback, the Barrow-King, Grum-and-Grim) is only picked when that lair is on the map, as the scripted shires are held to. The ticket only demands this of Skarde.
- Landings keep 4 plots from the hall like lairs (the scripted shires' test asks it).
- `terrorMul` is produced but nothing reads it on this branch (the terrors module is not mine); depth's terror scaling takes effect once that lands.
- `tests/sim/harness.ts` `runSim` takes only a `ShireId`, so the bot-reign test drives `createHeadlessGame` itself. T30 will want `SimOptions.shireDef`.
- Not added to `tickets/README.md`'s status table (shared file; left to the merge).

**Balance seen, not tuned (T30)**: at depth 1 over ten seeds the typical bot ended with the hall standing in 7, met all three goals in 2, renown 91 to 2,347; the expert bot kept the hall in 10, met all goals in 9, renown 1,415 to 2,960 against `goldBase` 1800. Seed 004217 starved the typical bot (9 folk, 91 renown) though the expert made 2,360 there.

**Not verified**: `npm run e2e` was not run (nothing in the app reaches the generator yet). The tools section was checked in headless Chromium at 1400 px wide (24 cards, typing a seed, a bad seed, the Random button, no console errors), not on a phone.
