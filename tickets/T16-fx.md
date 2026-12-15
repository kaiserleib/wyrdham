# T16 — FX and juice: particles, popups, weather, banners, music cues
Status: done
Wave: 2 · Depends on: T01, T07 · Blocks: T20

## Goal
The town reacts: every event → reaction pair in the art direction, falling snow and petals, the terror banner, and the music following the season and the fighting.

## Owns
- `src/gfx/fx/**`
- `tools/sections/fx.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/art-direction.md` → "Motion and juice" (the table is the spec), Backgrounds (snow, petals), Typography
- `docs/design.md` → Audio (when each song plays)
- `src/gfx/fx/*` as it stands (particles, popups, toasts, shake, hitstop, `fxSystem.ts`), `src/engine/events.ts`

## Requirements
1. Implement every row of the "Motion and juice" table in `fxModule.init` as event listeners feeding the existing particle, popup, toast, shake and hitstop machinery (extend it where needed, e.g. an expanding ring, a line-following arrow sprite, coin popups). Positions for plot events are the plot centre (`tileCx/tileCy`). All randomness from the fx rng (`createRng(seed + "#fx")`). Where a row names an sfx that the emitting module already plays, don't double it: fx plays only `burn` (on `buildingDestroyed`), `hit` (on `hit`, rate-limited to one per 80 ms), `smash` (on `buildingDamaged`, rate-limited 150 ms), `foe_die`, `hero_die`, `season` and `winter` (on `seasonChanged`), `horn` on `terrorArrived`, `bell` on `buildingFinished` of a minster.
2. **Weather**: during winter, 20–30 slow snow particles over the map area at all times (a fixed pool, wrapped, not spawned and freed); a denser burst during the 1.2 s after winter's `seasonChanged`; petals for 2 s after spring's. Drawn at z 70, clipped to the map rect.
3. **Terror banner**: on `terrorArrived`, for 2 s a full-width `MADDER` band across the middle of the map with the terror's title in big light letters and its subtitle under it (texts from `src/content/lines.ts` if present, else `FOES[kind].name`). z 95. It must not block input.
4. **Music cues** (`src/gfx/fx/music.ts`, listening only): `hearth` in spring–autumn, `frost` in winter, `fray` while any `raider`, `ettin` or terror-kind foe is alive (count from `foeSpawned`/`foeDied`/`foeFled`), back to the season's song after. Emit `songRequested` only on a change. `runOver` → `theme`.
5. Particle budget: ≤ 200 live particles; the existing pool cap is the hard limit. No allocation per event beyond what the pools already hold.
6. Gallery section `fx`: a button per event that fires it at a sample plot, plus a winter toggle.

## Tests
Unit tests: each listed event produces its reaction (particle/popup counts, shake magnitude ≤ 3, hitstop ≤ 0.12); rate limits; the music state machine (season changes, fray on and off with multiple foes, terror); the snow pool never grows.

## Acceptance criteria
- [x] Every row of the table has a visible reaction in the gallery (looked at frame by frame in Playwright strips; three rows are other modules' to draw, see Notes → "Rows fx does not draw")
- [x] Music cue tests pass for an interleaved sequence of spawns and deaths
- [x] Shake and hitstop caps hold
- [x] build, test, lint pass; committed

## Out of scope
Drawing buildings, fire and smoke overlays (T10). The land sweep itself (T01). Chronicle text (T17).

## Contracts touched
Listens to most events; emits `sfx`, `shake`, `hitstop`, `songRequested`.

## Contract changes
All additive.
- `src/gfx/renderer.ts`: `TextOpts.scale?: number` (integer upscale, default 1), passed through by `CanvasRenderer.text` to `drawText`, which already supported it. The banner's "big letters" need it; the UI font's shapes are untouched.
- `src/art/walkers.sprites.ts`: `fx_arrow` gets `rotations: 16`, so `r.sprite('fx_arrow', x, y, { rot })` turns it along the shot line. Without `rot` it draws exactly as before.
- No new events, no payload changes. `docs/tech-stack.md` and `docs/art-direction.md` say both of the above.

## Notes

### What fx does on each event
Everything is a listener in `Fx.attach` (`src/gfx/fx/fxSystem.ts`). Plot events sit on the plot centre (`tileCx/tileCy`); the hall's on the middle of its four plots.

| Event | Reaction | Sound fx plays |
|---|---|---|
| `buildingPlaced` | 6 dust puffs | — |
| `buildingFinished` | 6 gold sparkles; `buildingLift(w, id)` is 2 for 3 frames | `bell` if a minster |
| `buildingRazed` | 8 dust puffs (not in the table; a building vanishing with nothing looked wrong) | — |
| `houseChanged` up | white flash disc for 2 frames + `buildingFlash(w, id)`, 10 gold sparkles rising, popup `CROFT!` / `LONGHOUSE!` | — |
| `houseChanged` down | 6 grey puffs, popup `...` (the font has no ellipsis glyph) | — |
| `tithePaid` | `icon_silver` + `+N` floats up from above the hall's roof, 3 sparkles | — |
| `hit` | 3 sparks (gold on a foe, madder on a hero); the number for `dmg ≥ 8` (white / madder) | `hit`, once per 80 ms |
| `shot` | `fx_arrow` flies the line in 0.12 s, turned to it; frost: `fx_frost` puffs every 12 px, staggered | — |
| `buildingDamaged` | shake 1 px 0.1 s, `buildingFlash` for 2 frames, 4 embers | `smash`, once per 150 ms |
| `buildingDestroyed` | shake 3 px 0.3 s, hitstop 0.08 s, a flame flash, 16 embers, 8 smoke puffs | `burn` |
| `foeDied` | 6 puffs in the foe's colour (`FOE_RAMP`); terror: 12 puffs, 30 gold sparkles thrown outward, shake 3 px 0.5 s, hitstop 0.12 s | `foe_die` |
| `heroDied` | 6 woad puffs (not in the table) | `hero_die` |
| `heroLeveled` | two gold rings from the hero (looked up with `findHero`), popup `LEVEL N` | — |
| `lairCleared` | dust and 6 sparkles (not in the table) | — |
| `terrorArrived` | the banner, 2 s | `horn` |
| `seasonChanged` | weather (below) | `winter` for winter, else `season` |
| `charterGoalMet` | gold toast `CHARTER: 20 FOLK` + `icon_tick` (the font has no ✓), 1.8 s | — |

**The reign's first `seasonChanged` is silent and has no flurry or petals**, like the land, which does not sweep then either. With `?t=` that first event is whatever season the skip lands in.

### Rows fx does not draw
- `folkArrived` / `folkLeft`: the walker is T10's (its requirement 6). fx listens to neither.
- `buildingDestroyed` rubble for 10 s, and fire below 60% hp: T10.
- `seasonChanged` sweep and the top bar icon: T01 and T11. Production: no popups by design.

### For the town view (T10 / T20): the pop and the flash
fx cannot draw a building, so it exposes what the table asks of the sprite:
- `buildingLift(w, id): number` — draw the building this many px higher (2 for the 3 frames after `buildingFinished`).
- `buildingFlash(w, id): boolean` — draw it with `{ flash: true }` (2 frames after `houseChanged` up and after `buildingDamaged`).

Both are exported from `src/gfx/fx` and return 0 / false in a world without fx. **Nothing calls them yet** except the gallery's stand-in town: T10 keeps its own damage flash, and until someone adds the two calls to the town layer, a finished building does not pop and a bettered house shows only fx's own white disc. One line each in T10's building draw.

### Weather (`weather.ts`)
`Weather` holds two fixed pools made once: 64 flakes (`SNOW_CAPACITY`), of which 26 (`SNOW_STEADY`) fall all winter and wrap inside the map rect, and 24 petals. For the 1.2 s of the land's sweep all 64 fall (the extra 38 five times as fast) and only above the sweep edge, which weather works out itself from the same 1.2 s; they blink out over the next 0.3 s. Leaving winter, the flakes below the edge keep falling until the edge has passed. Petals fall for 2 s after spring comes. Flakes have a blue-grey pixel under the white one: plain white vanished on snowy ground. Petals are 3×2 pink-and-white, because one-pixel petals could not be told from the meadow's flower flecks. Everything is drawn in whole pixels inside the map rect at z 70 (a test checks every rect).

### Banner (`banner.ts`) and toasts
The banner is a 44 px `MADDER` band centred on the map (y 152..196), gold rules, title at 2× in `VELLUM.light`, subtitle in `GOLDLEAF.light`, both with the shadow. Texts come from `TERROR_LINES[kind]`, else `FOES[kind].name` upper-cased with no subtitle. It is drawn in the unshaken overlay layer (z 95) and has no input code at all, so taps pass through (checked in the running game: a tap on the band did nothing odd).

Toasts were still in the scaffold's neon; they are now an ink bar with a vellum (or gold) rule. `Toasts.push(text, gold)`; the `toast` event stays `{ text }` and is never gold.

### Music (`music.ts`)
`MusicCues` is attached per world by `fxModule.init` (`musicFor(w)`), separate from `Fx`. It keeps the ids of the foes the fray plays for (raider, ettin, anything with `FOES[kind].terror`) rather than a bare count, so a terror that is both `foeSpawned` and `terrorArrived` counts once and a death heard twice does nothing. A season turning mid-fight waits for the fight to end. After `runOver` it asks for `theme` and then nothing more.

### Budget and allocation
- `PARTICLE_BUDGET` is 200 for everything live: the burst pool's soft cap (`ParticlePool.budget`) is 200 − 64, so bursts plus the worst weather never pass 200. The pool's capacity (384) is unchanged. `Fx.live` reports the total.
- Shake and hitstop payloads are frozen constants; sfx payloads are cached per id; popup labels (`plusLabel`, `numLabel`) are cached per number; shots, popups, marks and weather are fixed arrays. What still allocates: the `songRequested` payload (a handful per reign), a popup label the first time a number is shown, and the charter toast's string.

### Palette
The particle ramps were the scaffold's neon (`pink`, `cyan`…). `RAMP` is now Wyrdham's materials: `gold flame madder dust smoke wight frost iron oak woad snow white`. New particle kinds: `puff`, `sparkle`, `ember`, `flash`. `ScorePopups` became `Popups` (`spawnText(x, y, text, color, font?, icon?)`; `spawn(x, y, n)` is still a `+N`). Nothing outside `src/gfx/fx` used the old names.

### Gallery
`tools/gallery.html` → FX: Meadowham with a stand-in town, a button per event (each emits the real event), a winter toggle, and a status line with the song cue, live counts and the sounds fx asked for.

### Follow-ups for other tickets
1. **T10 / T20:** call `buildingLift` and `buildingFlash` in the town layer (above).
2. **T19 / T20: the theme after a reign is cut off.** `attachAudio` (`src/audio/index.ts`) stops the music 0.6 s after `runOver`, and it subscribes after fx does, so the `theme` that the ticket asks fx to request on `runOver` starts and is then faded out. One of the two has to go; I left audio alone (not mine).
3. **T15 / T19:** `startRun` in the rules stub emits `songRequested: theme` at the start of a reign; a tick later the first `seasonChanged` makes fx ask for `hearth` or `frost`. Harmless, but the stub's line can go.
4. **Audio:** song changes are hard cuts (`songRequested` → `playSong`). The wave notes suggest `fadeTo`; that is a one-line change in `attachAudio`, not in fx.
5. **T13 / T18:** emit `foeSpawned` for a terror as for any foe, and `foeDied` or `foeFled` when it goes, or the fray never ends. `horn` is played by fx on `terrorArrived`: the terrors module must not play it too. Raiders landing still need their own `horn` from the director.
6. fx's system is not `whileFrozen`, so snow and banners hold still while a petition is pending, like the rest of the map.

### Not verified
- Sound was checked by the ids emitted, not by ear (`?mute` everywhere).
- The hitstop was checked as an emitted event and through the existing gate tests, not felt in the running game.
- Nothing emits the fighting events yet (T13, T14 are being built in parallel), so in the real game I fired them by hand from the console; only the season weather, the music cue and the banner ran from real sim events.
