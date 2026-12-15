# T16 — FX and juice: particles, popups, weather, banners, music cues
Status: todo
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
- [ ] Every row of the table has a visible reaction in the gallery
- [ ] Music cue tests pass for an interleaved sequence of spawns and deaths
- [ ] Shake and hitstop caps hold
- [ ] build, test, lint pass; committed

## Out of scope
Drawing buildings, fire and smoke overlays (T10). The land sweep itself (T01). Chronicle text (T17).

## Contracts touched
Listens to most events; emits `sfx`, `shake`, `hitstop`, `songRequested`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
