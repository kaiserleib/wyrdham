# T07 — Sound effects and music
Status: done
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
- [x] All sfx ids from the design table exist in `SFX` (a test reads the table out of `docs/design.md` and compares)
- [x] Four songs registered and playable in `tools/audio.html` (headless Chromium on port 5107 clicked all 33 sfx buttons and all four songs with no console or Web Audio errors; **nobody has listened to any of it**)
- [x] The shared tune is in each song note for note (tests compare the pitches; where it sits is in Notes). Whether it is *recognisable by ear* is unverified
- [x] build, test, lint pass; committed (e2e smoke also passes)

## Out of scope
Deciding when songs change (T16). Emitting sfx from gameplay (each feature ticket).

## Contracts touched
None.

## Contract changes
None to the contracts. One edit outside `src/audio`, as requirement 4 asks: in `tests/ids.test.ts` the sfx check is split in two. "Every sfx id emitted has a preset" still runs; "every sfx preset is used somewhere in src" is `it.todo`, with the assertion kept in a comment for T20 to restore.

## Notes

**Not verified: how any of it sounds.** No one has heard these. There is no offline render path (sfx and music only speak Web Audio), so the checks are structural: tests, and a headless click-through of `tools/audio.html`. Someone should open `http://localhost:5107/tools/audio.html` (no `?mute`) and listen before T16 builds on it. Things most likely to want a tweak by ear: `horn` (its notes are 110 and 147 Hz, so on a phone speaker only the saw's overtones carry it), `winter` and `wight` (noise colour), and the song mix levels.

### Sfx (`src/audio/presets.ts`)
- `SFX` has exactly the 33 ids in the design table. Emit with `world.events.emit('sfx', { id, x })`.
- Lengths: everything is ≤ 1.2 s except `horn` 2.43, `winter` 2.40, `bell` 2.30, `defeat` 2.31, `victory` 2.21.
- `SFX_LIMITS` holds the frequent ones (`hit`, `arrow`, `coins`, `tap_plot`, `smash`) to 2 voices with a 40–80 ms gap, and stops the long ones stacking: `horn`, `winter` and `wolf` play one at a time (a second emit inside 1 s / 1 s / 0.5 s is dropped), `bell` two.
  So emit freely per blow or per arrow, and emit `horn` once per raid rather than once per boat.
- `hit`, `arrow`, `coins` and `tap_plot` are under 0.15 s and quiet. They take the event's `pitch` well, so varying it per emit (0.9–1.1) keeps a melee from sounding like a machine. That is T16's call.
- Pitches sit in D Dorian with the songs. `victory` is the first bar of the shared tune (D F A G) carried up to the high D; `house_up` is a G major triad (G B D G).
- The ticket asked for a `bell` with a long tail. The renderer's decay is exponential to near zero, which dies in under a second however long it is set, so the bell's hum and strike note decay to a sustain level and then fade linearly over 1.6 s.

### Songs (`src/audio/songs/`)
Ids `theme`, `hearth`, `frost`, `fray`, at the design tempos, all looping from the top. The scaffold's placeholder `theme` is replaced.

| Song | Metre | Length | Where the tune is |
|---|---|---|---|
| `theme` | 4/4, 80 bpm | 16 bars, 48 s | First lyre (`p1`), slowly, over a triangle drone; then again an octave up with the second lyre running and the drum in |
| `hearth` | 6/8, 96 dotted-quarter bpm | 32 bars, 40 s | First lyre in patterns `A` and `A2`, in long-short lilt. `B`/`B2` are an answering strain of new material |
| `frost` | 4/4, 72 bpm | 16 bars, 53 s | Triangle, one bar at a time, each followed by a bar of rest where two high lyre notes and their echo sound |
| `fray` | 4/4, 132 bpm | 24 bars, 44 s | Second lyre (`p2`), an octave down at double speed, so the 8 bars become a 4-bar ostinato under all six patterns; the first lyre calls over it |

- `tune.ts` holds the tune (`TUNE`, pitches per bar), its two rhythms (`TUNE_LILT` for 6/8, `TUNE_PLAIN` for 4/4), the harmony roots, and small step-string helpers (`tune`, `tuneBar`, `line`, `hold`, `shift`, `bars`). A fifth song should build from it the same way.
- The tune and the `hearth` strain are original, written for this ticket. Nothing is quoted from the captain-blastroid songs; only the format was read there.
- `hearth` uses `stepsPerBeat: 6` with a 12-step bar (the beat is the dotted quarter). Its patterns are 96 steps, which also satisfies the scaffold test that pattern lengths are multiples of 16. A 6/8 pattern that is not a multiple of 4 bars would fail that test.
- The frame drum is the sequencer's tom (`t`) for the open stroke and the closed hat (`h`) for the finger tap; `fray` adds the kick. No snare or crash anywhere.
- Mix: each song's worst-case peak (three channels plus a kick) is at or below the placeholder song's, before the music bus's gain.
- Decisions made without the user: `hearth` is 40 s per loop, short for the song that plays most of a reign. It has two strains and two arrangements of each; a third strain is the cheapest way to lengthen it if it wears thin. `fray` starts with a 4-bar drum-and-ostinato intro that is inside the loop, so it comes round again every 44 s.

### For T16
- Songs change with `emit('songRequested', { id })` (an instant cut) or `fadeTo(id, seconds)` from `src/audio`. The four songs share a key and a tune but not a tempo, so a crossfade of a second or two will sound better than a cut.
- No new control was needed in `tools/audio.html`; it lists presets and songs from the registries.

### Tests
- `src/audio/presets.test.ts`: ids match the design table; duration limits; every preset's summed envelope (an upper bound on its real peak) is audible and below 0.8; frequent sounds are short, quiet and limited; saws and squares sit behind a low-pass.
- `src/audio/songs/songs.test.ts`: ids and tempos; each song loops on a bar line and is ≥ 16 bars; only the four channels and known drums; every channel sounds; plucked envelopes; the tune's pitches appear in the channel named above for each song.
