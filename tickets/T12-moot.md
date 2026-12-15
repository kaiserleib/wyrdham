# T12 — Moot: petitions, promises, dooms and favor
Status: todo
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
- [ ] An idle headless reign hears four petitions (years 2–5) and ends normally
- [ ] Every `Effect` field is exercised by a test
- [ ] No petition is asked twice in a reign
- [ ] build, test, lint pass; committed

## Out of scope
Any drawing (T17). Spawning fyrdmen (T14). Raiders fleeing on the geld (T13).

## Contracts touched
Writes `moot.*`, `town.mods`, `town.favor`; emits `petitionRaised`, `petitionAnswered`, `promiseJudged`, `doomProclaimed`, `tithePaid`, `chronicle`, `commandRejected`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
