# T21 — PWA, icons, README and Pages readiness
Status: done
Wave: 4 · Depends on: T20 · Blocks: —

## Goal
The web build is ready to go public: app icons and manifest from the game's own art, an accurate README, the privacy page, store listing drafts, and a clean production build that works offline under a sub-path.

## Owns
- `tools/pwa/**`, `public/**`, `index.html`, `game.config.json`, `capacitor.config.ts` (theme colour only), `README.md`, `store/**`, `tests/pwa.test.ts`, `.github/workflows/pages.yml`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE4-NOTES.md`
- `docs/art-direction.md` → App icon, Palette (theme colour `#382818`)
- `docs/brief.md` (for the README and listing text)
- `tools/pwa/*`, `tests/pwa.test.ts`, `public/privacy.html`, `store/` as stamped
- `~/git/game-factory/pipeline/5-ship-web.md` (what the coordinator will check)

## Requirements
1. **Icon**: compose per art-direction → App icon in `tools/pwa/icons.ts` (`renderScene()`): the hall's gable over a round madder shield on meadow green; 64×64 art pixels; maskable variant inside the 80% safe zone. Remove any leftover placeholder art or TODO(T-ship) markers in `tools/pwa`, `tools/release/feature-graphic.mjs` and `tools/ads/stills.mjs` by using real sprites.
2. **Theme colour** `#382818` everywhere the identity test checks (`game.config.json`, `index.html`, manifest, `capacitor.config.ts`). Manifest: name "Wyrdham", short description, portrait, standalone.
3. **README.md**: what the game is (two paragraphs from the brief), how to play (tap a plot, pick, RAISE; the three bar buttons; bounties), the five shires, how to run and test it, the dev flags and moments, and a line that all art and sound are generated in code. No private data.
4. **Privacy page**: says what is true: no accounts, no ads, no tracking, the save lives on the device. Keep the contact address already in the file.
5. **Store drafts** in `store/` (follow the stamped files' format): title, subtitle (≤ 30), short description (≤ 80), full description, keywords. Honest, in the house voice. Nothing is submitted.
6. **Production build**: `npm run build` then serve `dist/` under a sub-path (e.g. `npx vite preview --base /wyrdham/ --port 5121`, or any static server at a sub-directory) and check in a browser: loads, title shows, a reign starts, the service worker registers and a reload with the network offline still boots, `/privacy.html` is served, no console errors, no absolute URLs. Check `git ls-files | grep -i -E "env|key|secret|jks|p8"` shows nothing sensitive.
7. The Pages workflow runs lint, test and build; make sure `test` there does not include the long `test:sim` unless it finishes in under 3 minutes.

## Tests
`tests/pwa.test.ts` updated and passing: manifest fields, icon sizes, theme colour consistency, service worker precache list matches `dist`.

## Acceptance criteria
- [x] The icon reads as "a mead hall" at 48 px (looked at 512, 192, 64, 48 and 32 px, square and in a circle mask, in the gallery's new "App icon" section)
- [x] The production build boots offline from a sub-path (`vite preview --base /wyrdham/`, headless Chromium: see Notes)
- [x] README and privacy page are accurate
- [x] No TODO(T-ship) markers remain
- [x] build, test, lint pass; committed

## Out of scope
Creating the GitHub repo, pushing, turning on Pages (the coordinator, stage 5). Native builds and store submission (stage 7).

## Contracts touched
None.

## Contract changes
No contract in `src/` changed. Outside my Owns paths, each the smallest change that did the job:
- `src/art/icons.sprites.ts`: seven `icon_bld_*` grids redrawn (the coordinator handed me this file). Ids and sizes are unchanged.
- `tools/ads/stills.mjs`, `tools/release/feature-graphic.mjs`: named in requirement 1. Both now take the logo from `logoCanvas()`.
- `tools/ads/edit.mjs`: the last `TODO(T-ship)`. Its cut lists named the scaffold's clips (`late`, `early`), which no longer exist, so it could not run.
- `tools/sections/appicon.ts` (new): the gallery section for the icon.
- `docs/art-direction.md` → App icon: one paragraph, to say what was built.
- `tickets/README.md`: T21's status.

## Notes

### What exists now
- **App icon** (`tools/pwa/icons.ts`): `renderScene(margin)` draws `bld_hall` (frame 1, hearth lit) in front of a round madder shield on meadow green, with grass tufts out to the edge. `ICON_BG` is now `MEADOW.base` (also the Android adaptive background); the new `SPLASH_BG` is `game.themeColor` and is what the splash is filled with. `renderIcon`, `renderNativeAsset` and the plugin are unchanged.
- **Theme colour** `#382818` in `game.config.json`, `index.html` (meta and the page background behind the canvas), the manifest and `capacitor.config.ts`. `tests/pwa.test.ts` fails if any of them drifts or if the scaffold's `#0d0221` comes back.
- **Manifest**: real description, `display: standalone` with `display_override: [fullscreen, standalone]`, so a browser that offers fullscreen still uses it.
- **Tests** (`tests/pwa.test.ts`, 15): icon composition, splash colour, theme colour everywhere, manifest fields, `entryFiles` on a made-up bundle, and "matches dist/": after a build it reads `dist/sw.js` and checks every precached file exists, every script `dist/index.html` loads is precached, no URL is absolute and no tool page is precached. That one is skipped when there is no `dist/` (CI tests before it builds).
- **Pages workflow**: lint, `npm run test`, build, deploy. Node is `22` with `check-latest` (the newest 22.x, which satisfies the `>= 22.12` in `package.json`). The whole of `npm run test`, sim tests included, takes 6 s here (1,066 tests), so `test:sim` stays in. The browser e2e is not in the workflow.
- **Gallery → App icon**: the icon at every size, and each `icon_bld_*` beside its building.

### Drawer icons against the buildings
Compared all 13 side by side at 8× and at true size. Kept: cot, woodcutter, well, market, hide, rune stone. Redrawn:
| Icon | Was | Now, as the building |
|---|---|---|
| farm | hut on the right | hut on the left of the field |
| fisher | a hut on stilts | hut, drying rack with two fish, water |
| alehouse | barrel on the left | ale-stake (green bush) at the roof, barrel on the right |
| minster | brown hipped roof | stone gable edged in thatch, round window |
| smithy | brown shed with a fire | thatch, stone chimney, forge fire, anvil |
| tower | a solid tapered tower | open legs with rungs, a platform with the red shield, the brazier |
| lodge | timber-framed gable | thatch over a log wall, crossed axes, two blue shields |

### Production build, checked in headless Chromium at `/wyrdham/`
Title → PLAY → Meadowham → BEGIN THE REIGN → tap a plot → the build drawer, by touch at 240×427. Every request stayed under `/wyrdham/` (5 requests; no absolute URL). The service worker activated with scope `/wyrdham/` and 12 cached files. With the network off, a reload booted to the title and PLAY opened the shire map. `privacy.html` and `tools/gallery.html` returned 200. No console errors or warnings, no failed requests. The dev hooks are absent in the build, as intended. `git ls-files | grep -i -E "env|key|secret|jks|p8"` lists only the three keyboard source files.

### Ad and store tools, run once each against the dev server
All five game clips, `title` and `bed` captured (`capture.mjs`, about 2 s each). `stills.mjs` wrote 20 stills; I looked at two. `edit.mjs` wrote both cuts in every format (the full cut is 19.5 s); I looked at two frames. `screenshots.mjs` ran for Android, and `feature-graphic.mjs` from those. Outputs are gitignored.

### Decisions I made (the user was away)
1. **The icon's shield is drawn in code, not blitted from `ui_shield`.** The sprite is 52 px and the hall 48, so the hall hid all but a gold sliver. The icon draws the same design at 60 px behind the hall. Art-direction is updated.
2. **The icon sits on meadow green, not on the theme colour.** Art-direction asks for green; the scaffold's test wanted the icon's edge to equal `themeColor`. The splash and browser chrome carry the theme colour instead.
3. **`LOGO_Y` is gone rather than corrected.** The logo is 207×115 now, taller than the band the stills cropped it into, so no row number could be right. Banded stills show the name alone on vellum; the landscape still shows the whole logo (its game panel went from 210 to 180 px wide to make room).
4. **The pitch lines no longer say "IPHONE + ANDROID"**: the game is on neither store. They say "A FIVE-MINUTE REIGN".
5. **Store listing**: free, with no purchases in 1.0; category Strategy / Simulation; age rating mild for fantasy violence, alcohol references (alehouse, mead hall) and fear themes (wights).
6. **Privacy page**: new effective date (14 December 2026), names what is saved, says the web version caches its own files, and says the game sells nothing today. Restyled to vellum and ink. The contact address is unchanged.

### Open follow-ups
- **`tools/release/asc-listing.mjs` still sends Action / Casual and every age-rating answer as NONE.** It must match `store/listing.md` before anyone runs it (stage 7; not my file).
- **Shot frames for the stills are first guesses.** `raid` frame 420 catches a hit-flash (a white silhouette), and the landscape `wyrm` still crops the wyrm out. Pick frames by eye before using any of them.
- The ad cuts' captions sit on top of the chronicle strip. Cut starts and captions are first guesses too.
- `privacy.html` is not precached, so Settings → PRIVACY POLICY needs a connection (it opens the hosted URL anyway).
- Still open from T20, untouched here: a lodge or hide past the hero pool brings no hero and says nothing; song changes are hard cuts; `stickOpacity` / `stickRadiusScale` in the save schema.

### Not verified
- **No real phone**: not installed to a home screen, so the maskable crop, the splash and fullscreen were seen only as renders. Offline was tested in headless Chromium only, not Safari.
- **Nobody has heard the audio**: every run was `?mute`, and the ad videos' sound was not listened to.
- **The Pages workflow has never run.** The action versions (`checkout@v7`, `setup-node@v7`, `upload-pages-artifact@v5`, `deploy-pages@v5`) are the scaffold's; I did not check them against GitHub.
- The native icon and splash files (`CAP_ASSETS=1`): there is no `ios/` or `android/` folder yet, so only the renderer was looked at.
- iOS and iPad screenshots were not retaken. `npm run e2e` was not run (T22's).
