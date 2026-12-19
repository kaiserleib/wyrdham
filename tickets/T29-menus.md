# T29 — Menus for 1.1: ten shires, the Wyrdmark screen, the loadout, the judgement
Status: done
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
- [x] Ten shires reachable; the Wyrdmark screen works by touch and keys and launches a reign that replays
- [x] Heirloom loadout with slots; title shown
- [x] Judgement shows oaths, errands and the seed
- [x] Skipped models tests restored; e2e updated and passing
- [x] build, test, lint, e2e pass; committed

## Out of scope
Generation (T27), save logic (T28), balance (T30).

## Contracts touched
Reads `generateWyrdmark`, `seedText`, `wyrdRunSeed`, `parseSeed`, meta's 1.1 API.

## Contract changes
All additive.
- `src/debug/flags.ts`: `DebugFlags.wyrd: number | null` and `.depth: number | null` (`?wyrd=<seed>&depth=<n>`, dev builds only). `docs/tech-stack.md` → Dev URL flags has the row.
- `GameSceneData` (now in `src/scenes/launch.ts`, re-exported by `GameScene.ts`): `shire` widened to `RealmId`; new `wyrdSeed?: number` and `depth?: number`.
- `src/ui/results.ts`: `JudgedReign` gains optional `parts`, `seed`, `depth`; `JudgedResult` gains optional `unlockedDepth`; `Judgement` gains `parts` and `seedLine`.
- Dev hooks: `window.__scene.items()` on the shire map now lists only the current page's five banners, then `wyrdmark`, `prev`, `next`, `back`. A tool that taps a shire by id on a save where the map opens on page II must tap `prev` first (`?save=all` opens on page II; `?save=fresh` on page I). Nothing in `tools/` taps the shire map today.
- `e2e/helpers.ts`: `heirloomRows` rows gain `taken`; new `reignLand`, `wyrdName`, `lastWyrdSeed`.

## Notes

### What is where
- `src/scenes/models.ts` (pure, tested): `shirePage(save, page)`, `newestShire`, `newestShirePage`, `wyrdBanner(save)`; `heirloomList` rows now carry `taken` and a three-way `status`, the list `slots`, `taken`, `takenText`; the Wyrdmark dial `WyrdDial { seed, depth }` with `wyrdDialStart`, `wyrdType`, `wyrdBackspace`, `wyrdRoll`, `wyrdDeeper`, `wyrdLoad`, and `wyrdView(save, dial)` (everything the screen writes).
- `src/scenes/launch.ts` (pure, tested): `GameSceneData`, `resolveLaunch(data, flags)`, `reignReport(summary, heroes, seed?, depth?)`, `freshSeed`, `MOMENT_SEED`. `GameScene.ts` and `common.ts` re-export what they used to define.
- `src/scenes/thumb.ts`: `mapColors(map, locked)`, `drawThumb`, `thumbSize`, shared by the shire map and the Wyrdmark screen.
- `src/scenes/WyrdScene.ts`, `flow.wyrd()`. Item ids: `k0`–`k9`, `del`, `roll`, `shallower`, `deeper`, `r0`–`r3`, `back`, `rule`.
- Gallery (`tools/sections/menus.ts`): both shire pages, the Wyrdmark screen (with history and on a first visit), the loadout full and with a slot to spare, a mid-game title, the locked Wyrdmark banner, and three new judgements (every renown term with three unlocks, a Wyrdmark silver that opens a depth, a Wyrdmark defeat).

### How a Wyrdmark reign is launched
`flow.launch({ shire: 'wyrdmark', wyrdSeed, depth })`. `resolveLaunch` turns that into the world seed `wyrdRunSeed(wyrdSeed, depth)` whatever `seed` or `?seed=` say, and `GameScene` generates the def with `generateWyrdmark`. `relaunch` (RESTART) and `again` (RULE AGAIN) both carry `wyrdSeed` and `depth`, and `recordReign` now gets them, so the ladder records the real seed and depth. `?wyrd=` applies only when a launch names no shire (boot), and wins over `?shire=`; `BootScene` boots into a reign for `?wyrd=` as it does for `?t=`.

### Calls made (the user was away)
- **The font has no ◀, ⌫, · or die glyph**, and `src/gfx/font.ts` is not mine. Page and depth buttons use `←` `→`, backspace is `←`, the die is drawn with rects, and the judgement reads "SEED 004217, WYRD 3" with a comma.
- **Shire map at 240 × 400.** Five 56 px banners, a heading, a Wyrdmark banner and a full-width BACK do not fit above the page's bottom rule. So the page buttons sit either side of the heading ("SHIRES I" / "SHIRES II"), and BACK shares the last row with a slim WYRDMARK banner. When locked that banner drops its thumbnail so "Earn a torc in Kingsburh" fits. Left/right keys turn the page.
- **The map opens with the newest open shire in focus**, so Enter on a fresh save still rules Meadowham (the keys-only e2e relies on it).
- **Loadout on one page**: ten 27 px rows rather than two pages, so the whole loadout and the counter are seen at once. Rows are narrower than 44 CSS px on phones about 390 CSS px wide or narrower; the menu's hit test grows each to the minimum and gives a tap to the nearest centre.
- **Four recent seeds, not eight.** Rows the height of a pad key fit four beside the pad. The save still keeps eight. `docs/design.md` → "The Wyrdmark" still says eight are listed; that section is not mine, so it is unchanged, and "Menus and flow" says four.
- **Typing**: the seed is always six digits; a digit shifts in on the right and the oldest falls off the left, so typing six digits replaces whatever was there. After any pad key the focus returns to RULE, so Enter always rules unless the arrows moved the focus.
- **Judgement**: the renown terms take two columns, and RULE AGAIN and SHIRES moved side by side to make the room. The worst case (twelve terms, three goals, three unlocks) is 337 px tall.
- **Title**: the buttons moved down 6 px to make room for the title under the logo.
- **`oathJudged`** is still unheard: the judgement gets oath renown from `summary().parts`, so `tests/ids.test.ts` is untouched.
- **`?wyrd=` depth is not clamped to the save**, but `recordReign` clamps what it records to the deepest opened. A dev moment deeper than Wyrd 1 should add `?save=all` (Wyrd 4), or the ladder files it under a shallower depth.

### Checked
`npm run build`, `npm run test` (1392 passed, 8 skipped, none of them mine), `npm run lint`, and `E2E_PORT=5179 npm run e2e` (24 passed on iPhone 13 and Pixel 7; perf and whole-reign specs skip as before). The two failing smoke tests are fixed and three were added: the Wyrdmark by touch with RESTART, by keys with a recent row, and `?wyrd=4217&depth=2&t=416` through the judgement and RULE AGAIN. Screens were read from headless Chromium screenshots at 390 × 844 and 320 × 568 and from the gallery's 240 × 400 canvases.

### Not verified
- No real phone, no iOS Safari or Android WebView: only Chromium with phone emulation.
- The refused-tap red flash on the loadout counter and on locked banners was not captured in a screenshot (the e2e checks only that the save does not change).
- `tools/release/screenshots.mjs`, `tools/ads/capture.mjs` and `tools/autopilot.mjs` were not run.
- The petition sheet's "an oath" without its +60 renown (wave 6 notes) is in `src/game/sheets`, outside this ticket: not done.

### Seen, for T30
`?wyrd=4217&depth=2&t=416` with `?save=all`: the expert bot's reign ended on 4,558 renown (Folk 1,250, Hoard 1,468) against a gold bar near 1,950.
