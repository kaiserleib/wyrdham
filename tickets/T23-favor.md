# T23 — Factions that matter
Status: todo
Wave: 5 · Depends on: T00b · Blocks: T30

## Goal
Favor becomes a thing the reeve manages every season: each faction wants three things, favor drifts by what it gets, four tiers whose effects bite, favor counts as renown, and the Charter sheet shows all of it.

## Owns
`src/game/favor/**`, `src/content/factions.ts`, `FAVOR` and `RENOWN` in `src/content/economy.ts`, `src/game/sheets/charter.ts` (and its tests), the favor term in `src/game/rules/index.ts` `countParts`, and one-line tier hooks in `src/game/works/production.ts`, `src/game/heroes/state.ts` (damage, healing), `src/game/folk/index.ts` (tithe), `src/game/foes/targets.ts` (wights), `src/sim/queries.ts` (`heroPrice`, `canDoom` → `'favor'` for the fyrd at the thegns' bane). `tools/sections/sheets.ts` for the charter gallery entry.

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "Factions that matter" (the spec), "The moot", "Mood"; `src/game/moot/index.ts` (`applyEffect`, `favorState`), `src/game/sheets/charter.ts`.

## Requirements
1. `WANTS` in `content/factions.ts`: the nine wants from the design table with ids, ≤ 8-character labels, gains and `needsAny` where a building is involved (alehouse; tower or smithy; minster). Season-long wants (Bread, Pride, Peace) need tracking: the favor module listens to `dayPassed` (hungry that day), `buildingDestroyed` (not the hall: the hall ends the reign) and `doomProclaimed` (`tithe`).
2. `favorModule` system: at each season turn after the first (listen to `seasonChanged`, act in the system like the moot does so the folk system has already run), for each faction add the gains of wants met over the season just ended, then subtract `FAVOR_RULES.drift`, clamp 0..100. A want whose buildings are not in `w.offered` is unmet.
3. Tiers: `favorTier(w, f): FavorTier` exported from `game/favor`. Boon ≥ `FAVOR.boon` (70), devoted ≥ `FAVOR_RULES.devoted` (90), bane ≤ `FAVOR.bane` (25). Keep `favorState` in the moot working (re-export or adapt) so nothing else breaks. Emit `favorTier` whenever a faction's tier differs from the last one seen (check at the end of every favor system update, so petitions and dooms count too) and a chronicle line per crossing: one up and one down line per faction per tier, gold or madder (`tone` good/bad), lines in `content/factions.ts`.
4. Tier effects, numbers in `FAVOR`: ceorls bane × 0.75, boon × 1.2, devoted × 1.4 on farms and fishers; ceorls at bane at a season turn: one head leaves (`folkLeft` cause `'left'` or the closest existing cause; respect `FOLK.floor` and `god`). Thegns: hero, fyrd and tower damage × 1.2 / × 1.4; devoted heroes heal twice as fast (idle and home); bane: bounty price × 2 (exists) and `canDoom('fyrd')` → `'favor'`. Monks: tithe × 1.25 / × 1.5, bane × 0.75 and minsters don't turn wights (exists).
5. Renown: the favor term becomes `Σ max(0, favor − FAVOR.start) × RENOWN.perFavor` (3), floored per faction. Replace `RENOWN.favorBoon`.
6. Charter sheet: each faction row keeps its bar and BOON/BANE mark (add DEVOTED), and gains the three wants as tiny labels with a tick or cross for the season so far (greyed when not offered). Export `wantsNow(w, f): { label, met, offered }[]` from the favor module for this and for the bots. At the top of the sheet, one line for the current errand from `currentErrand(w)` (`game/errands`), "◆ <text>" in ink, or nothing when null. Keep the sheet ≤ 210 px tall; tighten spacing if needed. Gallery shows it with all tiers.

## Tests
Wants judged on the season just ended; the first turn judges nothing; drift; clamping; each tier's effect on production, damage, tithe, bounty price, fyrd rejection, the ceorls' bane departure (floor and god respected); `favorTier` emitted once per crossing; renown term. Existing moot, folk, heroes, works, rules tests stay green (update numbers that moved, and say which).

## Acceptance criteria
- [ ] Favor moves every season by the wants, and the Charter sheet shows why
- [ ] All four tiers have their effects and announce themselves
- [ ] Favor is renown as specified
- [ ] `favorTier` off both allowlists in `tests/ids.test.ts`
- [ ] `docs/design.md` "The moot" table updated to the tiers (the 1.1 section stays the spec)
- [ ] build, test, lint pass; committed

## Out of scope
Oaths (T24). Errand logic (T25; you only show its text). Bot use of favor (T30). Balance numbers beyond the design's (T30).

## Contracts touched
Reads `FavorTier`, `favorTier` event. No new contract fields expected; favor's per-season tracking is module state (WeakMap per world, as the moot does).

## Contract changes

## Notes
