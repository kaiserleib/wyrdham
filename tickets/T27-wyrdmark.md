# T27 — The Wyrdmark generator
Status: todo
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
- [ ] Deterministic, valid, varied generation with depth scaling
- [ ] Tools page shows a grid of lands
- [ ] build, test, lint pass; committed

## Out of scope
The Wyrdmark screen, the keypad, saving seeds (T29, T28). Balance (T30).

## Contracts touched
Produces `ShireDef` (`depth`, `terrorMul`, `years`).

## Contract changes

## Notes
