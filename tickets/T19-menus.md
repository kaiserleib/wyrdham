# T19 — Menus and flow: title, shire map, heirlooms, records, judgement
Status: todo
Wave: 3 · Depends on: T04, T08, T11, T15 · Blocks: T20, T21

## Goal
Everything outside the reign: the title with the logo, the shire map, the heirlooms and records screens, and the king's judgement, wired to the save.

## Owns
- `src/scenes/**`
- `src/ui/results.ts`, `src/ui/settings.ts` (only if RESET wording changes)
- `tools/sections/menus.ts` (shared with T04 in wave 1: now yours)

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE3-NOTES.md` (the APIs waves 1–2 actually landed)
- `docs/design.md` → Menus and flow, Scoring, Meta progression, Dev moments
- `docs/art-direction.md` → UI, Icons (`icon_torc_*`, `icon_heirloom_*`, `ui_banner`)
- `src/scenes/*`, `src/ui/menuScene.ts`, `src/ui/menu.ts`, `src/meta` (T08's API), `src/game/rules` (`summary`), `src/game/heroes` (`reignRecords`), `src/content/lines.ts` (king's lines), `src/content/shires.ts`, `src/content/heirlooms.ts`

## Requirements
1. **Title**: the logo, then PLAY, HEIRLOOMS, RECORDS, SETTINGS as big buttons (each ≥ 28 px tall, full-width minus margins). A slow decorative backdrop is welcome (e.g. the land layer of Meadowham drawn dim behind a vellum panel) if cheap. Requests the `theme` song.
2. **Shire map** (`ShireScene`, class name exactly that): five 216×56 banners in a column per the design: name, blurb, a 30×36 thumbnail drawn from the shire's map (3 px per plot, terrain colours), best torc icon, best renown; locked ones dimmed with `icon_lock` and "Earn a torc in <previous>". Tapping an open one → `flow.launch({ shire })`. BACK returns to the title. The five banners must fit 400 px of height with the header (use the bands on tall screens for nothing essential).
3. **Heirlooms** (`HeirloomsScene`) and **Records** (`RecordsScene`): list screens. Heirlooms: five rows with icon, name, gift text, owned or "AT N TORCS", and the player's torc points at the top. Records: up to 30 heroes ("Hild the Bold · huscarl · 7 kills · Saltmere"), scrolling by PREV/NEXT page buttons (no drag), or "No names yet. Level a hero to three." Both have BACK.
4. **GameScene**: read owned heirlooms from the save (`heirloomsOwned`) into `createGame({ heirlooms })`; honour `?shire=` (add the flag in `src/debug/flags.ts`: one small additive edit) and the shire in `GameSceneData`; on `runOver` build `recordReign(...)` from `summary(w)` and `reignRecords(w)`, saved at once. Keep `playUi` routing as T11 left it.
5. **Judgement** (`ResultsOverlay`, keep the class name): per the design: shire name; "THE HALL STANDS" / "THE HALL BURNED" / "THE FOLK ARE GONE"; each charter goal with a tick or cross; renown counting up over 0.8 s; the torc earned (big `icon_torc_n`) with "NEW BEST" when it is; one of the king's lines for the outcome; any heirloom just unlocked and any shire just opened; buttons RULE AGAIN (same shire, new seed unless `?seed` is set) and SHIRES. Ids for the dev hook: `retry`, `menu`.
6. **Pause overlay**: RESUME, RESTART, SETTINGS, SHIRES (was MENU). **Settings**: remove the stick sliders (there is no stick); keep volumes, haptics, RESET PROGRESS (two taps) using T08's reset.
7. Update `flow` with `shires()`, `heirlooms()`, `records()`; keep `launch`, `title`, `pause`, `settings`, `results`, `closeOverlay`. Update `__scene.name()` consumers: the e2e helpers expect `TitleScene`, `GameScene`, `PauseOverlay`, `SettingsOverlay`, `ResultsOverlay`; fix `e2e/smoke.spec.ts` for the extra shire step (title `play` → `ShireScene` item `meadowham` → `GameScene`); this small e2e edit is allowed.
8. Gallery `menus`: every screen with `?save=all` and `?save=fresh` data.

## Tests
Unit tests for the menu models: shire locking by save; heirloom rows by torc points; records paging; judgement content for defeat, bronze, silver, gold, with and without unlocks; RESET keeps settings. e2e passes with the new flow.

## Acceptance criteria
- [ ] Title → PLAY → Meadowham → reign → (use `?t=295`) judgement → RULE AGAIN works by touch at 390×844 and by keyboard
- [ ] A fresh save shows four locked shires; `?save=all` shows five gold torcs and five heirlooms
- [ ] Every button is ≥ 28 logical px tall
- [ ] `E2E_PORT=5169 npm run e2e -- --trace off` passes
- [ ] build, test, lint pass; committed

## Out of scope
In-reign sheets (T17). Store screenshots and icons (T21).

## Contracts touched
Adds `shire` to flags (additive).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
