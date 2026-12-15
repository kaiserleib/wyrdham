# T12 — Moot: petitions, promises, dooms and favor
Status: done
Wave: 2 · Depends on: T05, T06, T09 · Blocks: T17, T20

## Goal
The Tropico layer as rules: one petition each autumn, promises judged at their deadline, four dooms with costs and cooldowns, and faction favor with its boons and banes.

## Owns
- `src/game/moot/**`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `tickets/WAVE2-NOTES.md` (the APIs wave 1 actually landed: read it before anything else in `src/`)
- `docs/design.md` → "The moot" (all of it), and Heroes → the fyrd line
- `src/content/moot.ts`, `src/content/economy.ts` (`FAVOR`), `src/sim/queries.ts` (`needMet`, `canDoom`, `doomSilver`)
- `src/game/folk` (`titheNow`), `src/content/lines.ts` (promise and doom lines)

## Requirements
1. `export const mootModule: GameModule`; system `moot` with `whileFrozen: true`. Export `applyEffect(w, e: Effect, modId: string): void`: stores (clamped at 0), a `MoodMod { id: modId, amount: e.mood, seasonsLeft: e.moodSeasons ?? 4 }` when `e.mood` is set, favor deltas clamped 0..100. Other modules may import it.
2. **Petitions.** On `dayPassed` with season autumn, day `MOOT_RULES.day`, year ≥ `MOOT_RULES.fromYear`: choose per the design (not yet asked; its `fromYear` reached; its `needsBuilding`, if any, on offer in this shire; prefer factions not yet heard this reign; `world.rng` to break ties). Set `moot.pending`, `pendingT = 0`, push to `asked`, emit `petitionRaised` and `sfx petition`. If none is eligible, nothing happens.
3. While pending (the system still runs because of `whileFrozen`): `pendingT += dt`; at `autoAnswerSeconds` issue the answer `choice: 1` yourself. Command handler **petition**: ignore if nothing is pending; apply the option's effect (`applyEffect`, mod id = petition id); add its promise to `moot.promises`; clear `pending`; emit `petitionAnswered`.
4. **Promises.** On each `seasonChanged`: decrement `seasonsLeft`; at 0 judge with `needMet` → apply `kept` or `broken`, emit `promiseJudged` and a `chronicle` line (from `lines.ts`), remove it. Export `promiseText(p: ActivePromise): string` (≤ 34 chars, e.g. "Monks: a minster. 3 seasons left.") for the Charter sheet.
5. **Dooms.** Command handler **doom**: `canDoom` → on a reason emit `commandRejected { reason, tx: -1, ty: -1 }` + `sfx reject`; else take the cost (`food`, `doomSilver`), `applyEffect(effect, "doom_" + id)`, set `cooldown[id]`, emit `doomProclaimed` and `sfx doom`, plus: **fyrd** → `moot.fyrdT = DOOM_RULES.fyrdSeconds` (the heroes module spawns the fyrdmen on `doomProclaimed`; `works` already stops staffing while `fyrdT > 0`); **geld** → nothing more here (the foes module makes raiders flee on `doomProclaimed`); **tithe** → add `DOOM_RULES.titheTimes × titheNow(w)` silver and emit `tithePaid`. Count `fyrdT` down each tick (not while frozen). Count cooldowns down on `seasonChanged`.
6. Favor boons and banes are read by other modules straight from `town.favor` and `FAVOR`; export `favorState(w, f): "boon" | "bane" | "none"` for them and for the UI.

## Tests
Headless: a petition is raised on the right day and freezes `run.time` until answered; option effects apply; a promise is kept and broken at its deadline with the right effect; auto-answer after 20 frozen seconds; the same seed raises the same petitions; factions rotate; each doom's cost, effect, cooldown and rejection; Double Tithe pays twice `titheNow`; `fyrdT` counts down and staffing resumes.

## Acceptance criteria
- [x] An idle headless reign hears four petitions (years 2–5) and ends normally
- [x] Every `Effect` field is exercised by a test
- [x] No petition is asked twice in a reign
- [x] build, test, lint pass; committed

## Out of scope
Any drawing (T17). Spawning fyrdmen (T14). Raiders fleeing on the geld (T13).

## Contracts touched
Writes `moot.*`, `town.mods`, `town.favor`; emits `petitionRaised`, `petitionAnswered`, `promiseJudged`, `doomProclaimed`, `tithePaid`, `chronicle`, `commandRejected`.

## Contract changes
- No contract file changed (`sim/types.ts`, `sim/world.ts`, `engine/events.ts`, `module.ts` are untouched; no new events).
- **Outside Owns, one line:** `tests/sim/smoke.test.ts`: the idle-reign test's tick budget went from `REIGN_SECONDS + 10` to `REIGN_SECONDS + 90`. `runSim`'s `seconds` counts ticks, and an idle reeve now sits through 4 × 20 frozen seconds of unanswered petitions. Any other full-reign test with an idle (or non-answering) bot needs the same allowance; T20's bots should answer petitions.
- Cross-module imports, through `index.ts` only: `titheNow` from `game/folk`, `staffTown` from `game/works`.

## Notes
### API (`src/game/moot/index.ts`)
- `mootModule`: system `moot` (`whileFrozen`), command handlers `petition` and `doom`.
- `applyEffect(w, e, modId)`: stores clamped at 0, favor clamped 0..100, and a `MoodMod { id: modId, amount: e.mood, seasonsLeft: e.moodSeasons ?? 4 }` when `e.mood` is non-zero. Mods with the same id stack (each is pushed); nothing is merged.
- `favorState(w, faction)`: `'boon'` at ≥ `FAVOR.boon`, `'bane'` at ≤ `FAVOR.bane`, else `'none'`.
- `promiseText(p)`: ≤ 34 chars, `"Monks: a minster. 3 seasons left."`. When that would overflow it drops to `"Thegns: 2 warrior lodges. 5 left."`. All current promises fit the long form (the longest, `"Thegns: 80 silver. 4 seasons left."`, is exactly 34).

### Behaviour worth knowing
- **Timing.** The listeners only set flags; the work happens in the moot system, which runs after `folk`. So at a season change the tithe is paid and the mood mods are aged *before* cooldowns tick and promises are judged: a mod from a judged promise lasts its full count of seasons. A mod added mid-season (a doom, a petition answer) loses its first "season" at the next turn, so the feast's 2 seasons are the rest of this one plus the next. The first `seasonChanged` of a reign is ignored (as in `folk`).
- **Petitions.** Raised in the moot system on the tick the autumn day dawns, so the rest of that tick's systems still run and the freeze starts with the next tick. Choice: among eligible petitions (not asked, own `fromYear` reached, `needsBuilding` offered by the shire) restricted to factions not yet heard this reign if any such exists; one `world.rng.int` call picks. That is the moot's only use of the sim rng. Meadowham can ask 17 of the 18 (no minster); with 4 petitions a reign the pool never runs dry, but if it did nothing happens and the clock keeps running.
- **Answering.** The effect is applied with mod id = the petition id (so the mood sheet reads e.g. "Ceorls feast"). A yes the town can't fully afford still goes through and empties the store: the petition sheet (T17) may want to dim it. Auto-answer (choice 1) happens after `autoAnswerSeconds` of *stepped* frozen time; the scene does not step while the modal petition sheet is open, so a player is never auto-answered.
- **Promises.** `seasonsLeft` counts down at each season change; judged at 0 with `needMet`, oldest first. Mood mod ids for the outcome are `promise_kept` / `promise_broken` (they read "Promise kept" / "Promise broken" in `moodParts`). The moot emits the `chronicle` line itself (`PROMISE_LINES`, tone `good` / `bad`; the variant is picked from the day count, not the rng). **T17 must not double it.**
- **Dooms.** The moot does *not* emit a chronicle line for a doom: `DOOM_LINES` is left to T17's chronicle (on `doomProclaimed`). Mood mod ids are `doom_feast` and `doom_tithe` as the ticket specifies; they read "Doom feast" / "Doom tithe" on the mood list, which is a little stiff. If that grates, T17 or T20 can rename them (`feast`, `double_tithe`); nothing else keys on the ids.
- **Double Tithe** pays `titheTimes × titheNow(w)` reckoned *before* the doom's own +5 monks is applied, so the doom cannot tip itself into the monks' boon. With no tithe to pay (no houses) the doom still goes through, costs its mood and favor, and emits no `tithePaid`. Event order: `doomProclaimed`, `sfx doom`, then `tithePaid` (no `coins` sfx, to avoid two sounds at once).
- **Fyrd.** `fyrdT` counts down only on unfrozen ticks. On the tick it reaches 0 the moot calls `staffTown(w)`, so work resumes at once rather than at the next dawn.
- A doom can be proclaimed while a petition is pending (the commands system runs frozen). Harmless; the sheet is modal anyway.

### Not verified
- Nothing here draws, so there was no browser check beyond `npm run e2e` (passes on port 5162). Until T17 lands, a petition in the browser shows nothing and the game simply stands still for 20 s each autumn from year 2, then takes the "no".
- The fyrd, geld and thegn/monk boons are only exercised as far as this module goes (`fyrdT`, `doomProclaimed`, `favorState`); what T13/T14 do with them is theirs to test.
