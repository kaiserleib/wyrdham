# T19 — Menus and flow: title, shire map, heirlooms, records, judgement
Status: done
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
- [x] Title → PLAY → Meadowham → reign → (use `?t=295`) judgement → RULE AGAIN works by touch at 390×844 and by keyboard
- [x] A fresh save shows four locked shires; `?save=all` shows five gold torcs and five heirlooms
- [x] Every button is ≥ 28 logical px tall (menu buttons are 30, settings rows 28, banners 56)
- [x] `E2E_PORT=5169 npm run e2e -- --trace off` passes (6 of 6)
- [x] build, test, lint pass; committed

## Out of scope
In-reign sheets (T17). Store screenshots and icons (T21).

## Contracts touched
Adds `shire` to flags (additive).

## Contract changes
No contract file's existing shape changed. Additive, and edits outside the Owns paths (each the smallest that does the job):
- `src/debug/flags.ts` (+ its test): `shire: ShireId | null` from `?shire=<id>` (dev builds only; an unknown id is null).
- Dev hooks: `__scene.name()` can now also return `'ShireScene'`, `'HeirloomsScene'`, `'RecordsScene'` (`docs/tech-stack.md` → Dev hooks lists them). `flow` gained `shires()`, `heirlooms()`, `records()`. `flow.results` now takes `{ launch, summary, result }` (`ReignSummary`, `ReignResult`) instead of the scaffold's `{ launch, result: RunResult }`; only `GameScene` called it.
- `src/audio/index.ts`: removed `events.on('runOver', () => music.stop(0.6))` (the edit WAVE3-NOTES allows), so fx's `theme` request at the end of a reign is heard under the judgement.
- `src/meta/index.ts` (+ its test): deleted the deprecated `recordRun`, `RunResult` and `legacyBest`, as T08's notes asked once nothing imported them.
- `src/ui/draw.ts`: `DIM` is `kit.INK_SOFT` now (T04's follow-up; nothing draws it through `r.text` any more).
- `src/ui/settings.ts`: `SLIDERS` and `SliderKey` lost `stickOpacity`. The `Settings` schema still carries the two stick fields (T08's file; harmless).
- `e2e/smoke.spec.ts`: the shire step after PLAY.

## Notes

### What exists
- **Scenes** (`src/scenes`): `TitleScene`, `ShireScene`, `HeirloomsScene`, `RecordsScene` (full-screen, on the vellum page), `PauseOverlay`, `SettingsOverlay`, `ResultsOverlay` (over the frozen reign). The four full-screen ones take an optional save in the constructor (`new ShireScene(debugSave('all'))`): the gallery uses that to show two saves side by side; the game passes nothing and they read the live save.
- **Models** (`src/scenes/models.ts`, pure, tested): `shireRows(save)`, `heirloomList(save)`, `recordsPage(records, page, perPage = 8)`. `src/ui/results.ts`: `judgement(reign, result, pick)` → every string the judgement screen writes, plus `HEADLINES`, `TORC_NAMES`.
- **`GameScene`**: owned heirlooms go into `createGame({ heirlooms })`; on `runOver` it calls `summary(w)` and `recordReign(reignReport(summary, reignRecords(w)))` once, at once, and opens the judgement `OVER_DELAY` (1 s) later. `reignReport` is exported and drops fyrd records.
- **Dev-hook ids**: title `play`, `heirlooms`, `records`, `settings`; shire map `meadowham` … `wyrmfell`, `back`; heirlooms `back`; records `prev`, `next` (only with more than one page), `back`; pause `resume`, `restart`, `settings`, `shires`; judgement `retry`, `menu`; settings `musicVolume`, `sfxVolume`, `haptics`, `privacy`, `reset`, `done` (confirming: `cancel`, `wipe`).
- **Gallery** → Menus: every full-screen menu with `save=all` and `save=fresh`, records with three pages, pause, settings, and five judgements (hall burned, folk gone, bronze opening a shire, silver with nothing new, gold with two heirlooms and a shire).

### Calls made while the user was away
- **Seeds.** A reign with no seed given used to be `DEFAULT_SEED` every time. Now `GameScene` resolves `data.seed ?? ?seed= ?? a fresh random seed` on entry. The shire map launches with a fresh seed; RESTART (pause) replays the same seed; RULE AGAIN takes a new one unless `?seed=` pins it. Anything that wants a repeatable reign must pass `?seed=` or `flow.launch({ seed })` (e2e already does).
- **`?shire=`** is the default shire whenever a launch names none, and `BootScene` passes it with `?t=` / `?sandbox`. `?shire=` alone still boots to the title.
- **Pause → SHIRES and judgement → SHIRES** go to the shire map, not the title (the ticket's wording). The map's BACK goes to the title.
- **A locked banner** can be focused and tapped; it plays `ui_back` and its "Earn a torc in …" line turns madder for a moment. It never launches.
- **NEW BEST** shows for a better torc than the shire had *or* more renown than it had. Otherwise the line reads `BEST <the shire's best renown>`.
- **The torc is shown after the 0.8 s count**, with the empty torc in its place until then.
- **The king's line** is picked by the reign's renown (`variant(lines, renown)`), so a reign always hears the same one. `KING_WRAP` is 38 so all fifteen lines fit one row; a test holds that.
- **No `·` in the font**, so a record reads as two lines: the name with its kills right-aligned, then "Huscarl of Saltmere, year 4". Eight records to a page (four pages for a full hall of 30).
- **The blurb** sits on one line under the name (`BLURB_WRAP` 36; blurbs are at most 34). Thumbnails: 3 px per plot, hall plots in gold leaf, lairs and landings drawn as their terrain.
- **RESET PROGRESS** wording: "Torcs, renown, records and hints will be erased." It calls `resetProgress()`.
- **Music.** Title, shire map and judgement all `playSong('theme')` (a no-op when it is already playing).
- **No animated backdrop** on the title: the page backdrop T04 drew is kept. The optional land-layer backdrop was not built.
- **Layout on tall screens.** Every menu is composed for 400 px and centred in the buffer (`pageTop`), so nothing essential is in the bands. The 216 px banners run over the page's side rules; that is the design's width.

### Verified
- `npm run build`, `npm run test` (978 pass), `npm run lint`, `E2E_PORT=5169 npm run e2e -- --trace off` (6 pass).
- By eye from Playwright screenshots at 390×844 with touch: title, shire map, heirlooms, records and settings with `save=fresh` and `save=all`; the reset question and the title after a reset; pause; the judgement from `?t=295` (Meadowham and `?shire=saltmere`); every gallery card.
- By touch in Chromium: title → PLAY → Meadowham → reign → pause → settings → done → SHIRES; `?t=295` → judgement → RULE AGAIN (a new seed, time back near 0) and → SHIRES.
- By keyboard: arrows, Enter and Esc through every menu, a locked shire refusing, pause → SHIRES, judgement → RULE AGAIN, and `?seed=abc` kept by RULE AGAIN.

### Not verified
- No real phone. Nothing was heard: every run used `?mute`, so the theme under the judgement is by reading the code (fx requests it on `runOver`; nothing stops it now).
- A reign that actually earns a torc, an heirloom or a shire was not played end to end in the browser: with `?t=295` the town is empty, so the live judgement showed bronze with no goals met. Silver, gold and the unlock rows were seen only in the gallery with made-up results, and `recordReign` → shire map only in a unit test.
- T17's Charter sheet opening at the start of a reign is not in this branch, so RULE AGAIN was not seen together with it.
- Records' PREV / NEXT were not tapped in the browser (three pages are drawn in the gallery; paging is unit-tested).

### Follow-ups
- T20: `?t=` with the bot should hand over a town worth judging; check the judgement then. `tools/release/screenshots.mjs`, `tools/ads/*` and `tools/autopilot.mjs` were not run here. From reading them, they wait for `TitleScene` and use `?t=` with a seed, which still works; but `tools/ads/stills.mjs` assumes the title's logo starts 16% down the buffer, and it now starts at `pageTop(h) + 22` (T21).
- T08 / whoever owns `src/meta/schema.ts`: `stickOpacity` and `stickRadiusScale` are dead settings.
- `docs/tech-stack.md` still describes `flow` and results in scaffold terms beyond the one line fixed here.
