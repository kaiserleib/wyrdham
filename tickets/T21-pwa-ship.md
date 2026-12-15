# T21 — PWA, icons, README and Pages readiness
Status: todo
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
- [ ] The icon reads as "a mead hall" at 48 px
- [ ] The production build boots offline from a sub-path
- [ ] README and privacy page are accurate
- [ ] No TODO(T-ship) markers remain
- [ ] build, test, lint pass; committed

## Out of scope
Creating the GitHub repo, pushing, turning on Pages (the coordinator, stage 5). Native builds and store submission (stage 7).

## Contracts touched
None.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
