# Wave 3 notes: what waves 1–2 landed

Read `tickets/WAVE2-NOTES.md` first (machine setup, wave 1 APIs); it still holds. Every ticket's **Notes** section documents its API in full. The game is playable now: `npm run dev`, PLAY, tap meadow, RAISE.

## Machine
- `export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;` before every command.
- Screenshot scripts go in your worktree's `.shots/` (gitignored, and ignored by eslint and prettier now). `require('playwright')` resolves there.
- Vite refuses to start a second dev server for the same checkout: stop yours before running `npm run e2e`, and stop it when you finish.
- Dev hooks: `window.__game.world` (push commands with `world.commands.push({...})`), `window.__scene.items()` (in a reign: the open sheet's buttons, else the bar buttons; each has `cssX, cssY`), `window.__scene.name()`.

## Play UI (T11) — `src/game/playui`
`playUi`: `onPointer`, `onUi`, `onKey`, `modal`, `speed`, `pausePoint`, `host(w)` (the `SheetHost`), `openSheet(w, sheet)`, `closeSheet(w)`, `registerBarAction('dooms' | 'charter', fn)`, `registerPlotHandler((w, tile, x, y) => boolean)` (returns an unregister function; `x, y` are the tapped playfield point; `tile` may be a non-meadow plot), `items(w)`, `update(w, dt)`, `plotPoint`, `flash(w, store)` (flash a store's number madder), `drawer`, `card`. Any sheet closing clears `view.selected` and `view.preview`; the map slide follows `view.selected` for your sheets too, so set it. A tap outside a sheet closes it and is swallowed. The chronicle strip (y 318..334) is painted blank vellum for T17. DOOMS and CHARTER toast "SOON" until actions are registered. The play UI's card text uses the main font (the small font is too small on a phone): do the same. `SheetHost.focusButton(id)` exists. Keys: arrows only (WASD is not movement; D = Dooms, C = Charter, F = speed).

## Town view (T10) — `src/game/townview`
`pickAt(w, x, y)` → `{ type: 'foe' | 'hero', id } | null` (allocates: call on taps only). Draws everything in the pools: a foe or hero needs `prevX/prevY`, `t`, `facing`, `flashT` set every tick, and `attackT` jumping back up when a blow lands (that triggers the `_hit` pose). The terror bar is drawn for the first active foe whose `FOES[kind].terror` is true. **Hrimfang**: state `air` is drawn 30 px above its `y` with a shadow at its feet; perched (state `act`), put its `x, y` at the feet of the building it sits on (`targetTile`), and it is lifted onto the roof. **Boats**: drawn at the landing nearest each raider's or Skarde's `foeSpawned` point.

## Moot (T12) — `src/game/moot`
`applyEffect(w, effect, modId)`, `favorState(w, faction)`, `promiseText(promise)`. The moot emits its own `chronicle` line when a promise is judged; it does **not** emit doom lines (the chronicle ticket does, from `DOOM_LINES`). An unanswered petition takes option 1 after 20 frozen seconds, so any test stepping a whole reign must answer petitions or allow +90 s. An unaffordable "yes" still goes through and empties the store.

## Foes and director (T13) — `src/game/foes`, `src/game/director`
`spawnFoe(w, kind, x, y, lairId)`, `partyLanding(w, foeId)`, `nearestBuilding(w, x, y, filter?)`, `newParty` / `joinParty`, and **`setRelentless(w, foe)`**: a relentless foe ignores winter's end, time ashore, a broken party and the geld, and picks a new target after its harm (for Skarde's crew and Greyback's pack). The foes system skips terror kinds entirely. Raiders killed while carrying loot return it to the hoard. Extra numbers in `FOE_RULES`: `meleePx` 12, `leashPx` 48, `fleeMul` 1.3, `raider.lootSeconds`, `wight.fadeSeconds`. Foes emit no chronicle lines, no `hit`/`smash`/`burn` sfx (fx does those).

## Heroes and towers (T14) — `src/game/heroes`, `src/game/towers`
`heroDamage(w, h)`, `heroStatus(h)` (≤ 34 chars), `bountyOn(w, target, id)`, `reignRecords(w)` (heroes that reached level 3: `{ id, name, kind, kills, year }`), `shortName(h)`. Heroes emits chronicle lines for arrived, leveled, named, paid; **not** for slew, died or lair cleared. Only hunters and towers target a foe in state `air`. `bountyPosted.silver` is the total now on the target. A fifth bounty target is rejected with `noTarget`. `Building.heroT` counts down.

## Rules (T15) — `src/game/rules`
`summary(w): ReignSummary` (`shire, victory, cause, renown, goals[{text, met}], goalsMet, goldRenown, terrorSlain, lairsCleared, folk, parts[]`; allocates: call when a sheet opens or the reign ends), `renownOf(w)`, `startRun(w, startT)`. Rules emits the chronicle line for a charter goal met.

## FX (T16) — `src/gfx/fx`
Reacts to every event in the art direction's table, plays `burn`, `hit`, `smash`, `foe_die`, `hero_die`, `season`, `winter`, `horn` (on `terrorArrived`: **terrors must not play the horn themselves**), `bell` (minster finished). Music cues follow seasons, and `fray` plays while any raider, ettin or terror-kind foe is alive, tracked from `foeSpawned` / `foeDied` / `foeFled`: **a terror must emit `foeSpawned` (use `spawnFoe`)**. The terror banner is drawn on `terrorArrived`. `TextOpts.scale` exists on `r.text`. Exports `buildingLift` / `buildingFlash` (not yet called by the town view; T20).
- Known: `attachAudio` stops music 0.6 s after `runOver`, cutting off the `theme` fx requests. T19 owns the judgement screen: make the theme play there (request it when the overlay opens, and remove whichever stop is in the way; a small edit in `src/audio` is allowed for this, list it).

## Who emits which chronicle lines (don't double them)
| Lines | Emitter |
|---|---|
| alms | folk |
| promise kept / broken | moot |
| hero arrived, leveled, named, bounty paid | heroes |
| charter goal met | rules |
| everything else in the design's list (seasons, threat arrivals per party, `foeStruck`, hero slew / died, lair cleared, house up / down, tithe, folk left, dooms, terror arrived / slain) | T17's chronicle (T18 emits nothing to the chronicle; correct T18's ticket where it says otherwise) |

## Known issues parked for T20 (don't fix in wave 3)
An idle player loses the hall early on Ettinmoor, Saltmere and Wyrmfell; a whole wolf pack steals from one building; the scaffold toast style; docs drift in `docs/tech-stack.md` (townview has a system; z list).

## Ownership in wave 3
T17 `src/game/sheets/**`; T18 `src/game/terrors/**`; T19 `src/scenes/**`, `src/ui/results.ts`, `src/debug/flags.ts` (the `shire` flag), `e2e/smoke.spec.ts` (the shire step). T17 opens the Charter sheet at the start of a reign; T19 must not also show a pre-reign screen.
