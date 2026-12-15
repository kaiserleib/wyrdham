# Wave 4 notes

Read `tickets/WAVE2-NOTES.md` and `tickets/WAVE3-NOTES.md` first (machine setup, APIs). Waves 1–3 are merged; build, 1049 tests, lint and e2e pass. The whole game exists; it has never been played start to finish, and it is not balanced.

## Machine
`export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;` before every command. Screenshot scripts in `.shots/`. Stop your dev server before `npm run e2e` and when you finish (Vite allows one per checkout).

## What wave 3 added
- **Sheets (T17)**: a reign started at t = 0 opens the Charter sheet with a `begin` button and **the scene does not step until it is closed** (`playUi.closeSheet(world)` or tap `begin`). Anything that drives the browser from the start of a reign must do that. Sheet buttons have ids for the dev hook: `feast` / `fyrd` / `geld` / `tithe`, `yes` / `no`, `post`, `begin`, `raise`, and the building kinds.
- **Terrors (T18)**: `terrorOf(w)`. Arrival is checked every tick. Followings are `setRelentless`.
- **Menus (T19)**: `ShireScene`, `HeirloomsScene`, `RecordsScene`; `?shire=` flag; a reign with no seed gets a random one (pass a seed for anything repeatable); `flow.results({ launch, summary, result })`; the reign is saved through `recordReign` on `runOver`.

## Design decisions the coordinator has already made for T20
These override `docs/design.md`; update the doc to match.
1. **The terror gets a real fight.** At day 2 of the last winter it has 13 seconds, which is nothing: Grum-and-Grim does not even reach the hall. Move the arrival to the **last autumn** (add a `season` to `TERROR_RULES`, start around day 5 of autumn, about 40 s before Yule) and tune from there so that an undefended hall falls to every terror, a town with two heroes, a tower or two and a smithy usually holds, and a well-defended town can kill it. Ordinary parties still stop once the terror is out. The petition of the last autumn must still happen (raise it before the terror, or move the terror after day 3).
2. **An idle player must not lose the hall before the terror** (design → Difficulty targets). Today an idle Ettinmoor loses it at about 109 s to the first ettin, and idle Saltmere and Wyrmfell to year-5 raiders. Preferred fixes, in content or small rules: an ordinary ettin never targets the hall: with nothing else standing it wanders off (the hall is the terror's to take); raiders who reach the hall loot it for silver but deal it reduced damage, or the hall mends faster. Keep the hall losable to the terror and to a town that neglects defence badly in year 4–5 on the later shires.
3. **A wolf pack spreads out**: each wolf of a party picks a different work building where there are enough, so one visit does not take 25 food from one farm.
4. **Foes stand in front of what they attack** (1 px below the plot, as the terrors do), so they are not hidden behind the building's sprite.
5. **Finish pop**: call fx's `buildingLift` / `buildingFlash` from the town view (or remove them if the town view's own pop is enough; one implementation, not two).
6. **Toasts** use the vellum look if they are still the scaffold's dark banner.
7. Rename the doom mood mods so they read well on the Charter sheet ("Feast", "Double tithe").

## Known loose ends (from ticket Notes; all T20's unless marked)
- `tests/ids.test.ts` has two `it.todo`s to restore (every event has an emitter and a listener; every sfx preset is used).
- `docs/tech-stack.md` drift: the town view has a system; z list (town 40, sky 65, strip 105; sheets are drawn by the play UI's host at z 100); `flow` and results text; `HOUSES.wellRange/aleRange/minsterRange` are unused (ranges come from `rangeOf`).
- `docs/art-direction.md` rows for `ui_knot` (2 frames), `ui_shield` (3 frames), `icon_pause` (9×9).
- `icon_bld_*` were drawn before the buildings existed: compare them side by side and fix any that no longer match.
- A ninth lodge or hide brings no hero (pool cap): either refuse it in `canBuild` with a reason or say so on the card.
- A disabled doom row gives no feedback on tap.
- `stickOpacity` / `stickRadiusScale` are dead settings in the save schema (harmless; leave or remove).
- Song changes are hard cuts; a fade is a one-line change in `attachAudio`.
- T21: `tools/ads/stills.mjs` assumes the title logo's old position (`LOGO_Y`).
- Nobody has heard the audio. Nobody has used a real phone. Say so in the final notes; don't claim otherwise.
