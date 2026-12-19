# T29 — Menus for 1.1: ten shires, the Wyrdmark screen, the loadout, the judgement
Status: todo
Wave: 6 · Depends on: T24, T27, T28 (merged) · Blocks: T30 (no), integration

## Goal
Every new thing is reachable in two taps and readable on a phone: ten shires on the shire map, the Wyrdmark screen with a seed keypad, the heirloom loadout, the reeve's title, and a judgement screen that shows oaths, errands, the seed and what was unlocked.

## Owns
`src/scenes/**` (except the one-line loadout wiring T28 made), `src/ui/results.ts`, `src/ui/menu*.ts` if needed, `tools/sections/menus.ts`, `e2e/**` specs that drive the menus.

## Read first
`tickets/WAVE5-NOTES.md`, `tickets/WAVE6-NOTES.md`; `docs/design.md` → "Menus and flow", "The Wyrdmark" (the screen), "Meta progression, 1.1"; `src/scenes/ShireScene.ts`, `HeirloomsScene.ts`, `TitleScene.ts`, `ResultsOverlay.ts`, `GameScene.ts`, `flow.ts`, `common.ts`; `src/ui/kit.ts`.

## Requirements
1. **Shire map**: ten banners on two pages of five (the 216 × 56 banners, ◀ ▶ page buttons, or a swipe-free tap row "I · II"), opening on the page of the newest open shire. Below the list, once `wyrdUnlocked`, a WYRDMARK banner (generated thumbnail of the last seed played, or a rune-marked "?"), else greyed with "Earn a torc in Kingsburh". Fits 240 × 400 with the safe areas, as now.
2. **Wyrdmark screen** (`WyrdScene`): the seed in big digits (six, the scaffold font scaled, or a drawn digit set), a 3 × 4 keypad (1–9, ⌫, 0, 🎲) with ≥ 44 CSS px keys, depth ◀ Wyrd N ▶ (1..`wyrdDepth`), a thumbnail of the land (`generateWyrdmark`) with its name, terror and the three charter goals, the last few seeds from `wyrdRecent` as tappable rows (seed, depth, best renown), and RULE. Keys: digits, Backspace, R for random, Enter for RULE. A typed seed is live: the thumbnail updates as digits change (pad with leading zeros as typed digits shift in). RULE launches `GameScene` with `shire: 'wyrdmark'`, the generated `shireDef`, and the world seed `wyrdRunSeed(seed, depth)`.
3. **GameScene / flow**: carry `wyrdSeed` and `depth` through launch data so RULE AGAIN and RESTART replay the same land (and depth), and `recordReign` gets `seed`/`depth`. `?wyrd=<seed>&depth=<n>` dev flag jumps straight into a Wyrdmark reign (add to `debug/flags.ts` and `docs/tech-stack.md` → Dev URL flags).
4. **Heirlooms screen** becomes the loadout: ten rows (two pages if needed), each with icon, name, gift and status (OWNED / TAKEN / AT n TORCS), a "TAKEN 3/4" counter, tap an owned one to take or leave (`toggleHeirloom`), a refused tap flashes the counter red.
5. **Title**: the reeve's title (`reeveTitle`) under the logo.
6. **Judgement**: renown parts include Oaths and Errands (they come from `summary().parts`); for a Wyrdmark reign show the generated name, "SEED 004217 · WYRD 3", and "WYRD 4 OPENED" as an unlock when `unlockedDepth` is set; RULE AGAIN replays the same seed and depth.
7. Un-skip and rewrite the wave-0 skipped tests in `src/scenes/models.test.ts`. Update `e2e/smoke.spec.ts`'s `?save=all` test for ten shires and ten heirlooms, and add an e2e that types a seed on the Wyrdmark screen and starts a reign.

## Tests
Models for the paged shire list, the loadout rows, the Wyrdmark screen's state (typing, backspace, random, depth clamp, recent rows), the judgement for a Wyrdmark reign. Gallery entries for each new screen.

## Acceptance criteria
- [ ] Ten shires reachable; the Wyrdmark screen works by touch and keys and launches a reign that replays
- [ ] Heirloom loadout with slots; title shown
- [ ] Judgement shows oaths, errands and the seed
- [ ] Skipped models tests restored; e2e updated and passing
- [ ] build, test, lint, e2e pass; committed

## Out of scope
Generation (T27), save logic (T28), balance (T30).

## Contracts touched
Reads `generateWyrdmark`, `seedText`, `wyrdRunSeed`, `parseSeed`, meta's 1.1 API.

## Contract changes

## Notes
