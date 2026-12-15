# T07 — Sound effects and music
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T16

## Goal
Every sound in the design: about 30 synthesized effects and four songs on the scaffold's sequencer.

## Owns
- `src/audio/presets.ts`, `src/audio/songs/**`, and their tests
- `tools/audio.html` only if a new control is needed
- One assertion in `tests/ids.test.ts` (see requirement 4)

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/design.md` → Audio (both tables are the contract for ids)
- `docs/brief.md` → Look and sound
- `src/audio/*` (presets format, `song.ts` step format, `songs/theme.ts`, `notes.ts`)
- `../captain-blastroid/src/audio/songs/` for longer songs in this format (verify the path)

## Requirements
1. **Sfx**: add a preset for every id in the design's sfx table (keep `ui_move`, `ui_confirm`, `ui_back`). Wooden and warm rather than arcade: knocks for building, a struck bell with a long tail for `bell`, a low two-note horn for `horn`, filtered-noise wind for `winter`, a rising howl for `wolf`, a pitched-down sigh for `wight`, a soft major triad arpeggio for `house_up`. Keep each under 1.2 s except `horn`, `bell`, `winter`, `victory`, `defeat` (≤ 2.5 s). Mind the voice limiter: frequent ones (`hit`, `arrow`, `coins`, `tap_plot`) must be short and quiet.
2. **Songs** (ids `theme`, `hearth`, `frost`, `fray`) per the design table: D Dorian, lyre-like plucked pulses (short decays), triangle as a drone or bass, noise as a frame drum. One shared 8-bar tune appears in all four so they feel like one world: stated slowly in `theme`, lilting in 6/8 in `hearth`, in the triangle with long rests in `frost`, as an ostinato under a driving drum in `fray`. Each loops cleanly and is at least 16 bars. Register them in `src/audio/songs/index.ts`.
3. Original music only: no existing melodies.
4. `tests/ids.test.ts` asserts that every sfx preset is used somewhere in `src`. The emitters land in later waves, so change that half of the assertion to `it.todo` with a comment that the integration ticket (T20) restores it. Keep the half that says every emitted id has a preset.
5. Check each one by ear-proxy: render through the existing offline path if there is one, or at least assert in tests that every preset and song compiles and has non-zero duration and peak below clipping.

## Tests
Every design sfx id has a preset; every song id is registered, parses, loops (length is a whole number of bars), and stays within the channel format. `tools/audio.html` lists them all.

## Acceptance criteria
- [ ] All sfx ids from the design table exist in `SFX`
- [ ] Four songs registered and playable in `tools/audio.html` (port 5107, no `?mute` there if you want to hear, but you can't: say so)
- [ ] The shared tune is recognisably in each song (describe where, in Notes)
- [ ] build, test, lint pass; committed

## Out of scope
Deciding when songs change (T16). Emitting sfx from gameplay (each feature ticket).

## Contracts touched
None.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
