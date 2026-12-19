# T23 — Factions that matter
Status: done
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
- [x] Favor moves every season by the wants, and the Charter sheet shows why
- [x] All four tiers have their effects and announce themselves
- [x] Favor is renown as specified
- [x] `favorTier` off both allowlists in `tests/ids.test.ts`
- [x] `docs/design.md` "The moot" table updated to the tiers (the 1.1 section stays the spec)
- [x] build, test, lint pass; committed

## Out of scope
Oaths (T24). Errand logic (T25; you only show its text). Bot use of favor (T30). Balance numbers beyond the design's (T30).

## Contracts touched
Reads `FavorTier`, `favorTier` event. No new contract fields expected; favor's per-season tracking is module state (WeakMap per world, as the moot does).

## Contract changes
None to the contract files. Edits outside Owns, each one line plus an import, because the spec's effect lives there:
- `src/game/towers/index.ts`: tower damage × `thegnsDamage(w)` (the design's "hero, fyrd and tower damage").
- `src/game/heroes/behaviour.ts`: the two `heal(...)` calls × `thegnsHeal(w)` (healing is in `behaviour.ts`, not `state.ts`).
- `tests/ids.test.ts`: `favorTier` off both allowlists.
- `src/game/folk/folk.test.ts`: one line (the Writ case set the monks to 90, which is now devoted; it uses `FAVOR.boon`).
- `docs/design.md`: "The moot" factions table and the Renown sentence under "Scoring".

## Notes
**API for later tickets** (`src/game/favor/index.ts`):
- `favorTier(w, f): FavorTier`. The pure threshold reader is `tierOf(favor)` in `content/factions.ts` (what `sim/queries.ts` uses, since `sim` can't import `game`).
- `wantsNow(w, f): { label, met, offered }[]`: the three wants in table order, as the next season turn would judge them if it came now. Allocates: for sheets and bots, not per tick.
- `ceorlsYield(w)`, `thegnsDamage(w)`, `thegnsHeal(w)`, `monksTithe(w)`: the tier multipliers (numbers in `FAVOR`).
- Content: `WANTS`, `FAVOR_RULES` (`drift`, `devoted`, `cheerMood` 60, `peaceSeasons` 4), `TIER_ORDER`, `TIER_LINES[faction].up/.down[tier]`.
- `favorState` in the moot is untouched (still boon/bane/none by the old two thresholds, so devoted reads as `'boon'`); the Charter sheet now uses `favorTier`.

**Calls made (the user was away):**
- The ceorls' bane departure emits `folkLeft` with cause `'mood'` (no new cause: the union is a contract and the chronicle has lines per cause). It is judged on the tier *after* that turn's wants and drift.
- The meal eaten on the first tick of a new season counts toward the season just ended (it eats the old season's last harvest), so Bread is judged days-then-turn.
- Peace: a Double Tithe fails Peace at the next `peaceSeasons` (4) season turns, the one ending its own season included.
- "A hero" has no `needsAny` (the design lists buildings for three wants only), so it is never greyed.
- A crossing of more than one tier at once is one `favorTier` and one line, for the tier landed in. The chronicle line is written by the favor module's own `favorTier` listener (that is the event's listener for `ids.test.ts`). No extra sfx: the chronicle's tone already picks the sound.
- The tithe at a season turn is paid by the folk system before favor moves, so it uses the tier of the season just ended.
- Renown: floored per faction; at most 150 each.
- Charter sheet: the UI font has no ◆, ✓ or ✗, and `gfx/font.ts` isn't this ticket's, so the errand's lozenge and the wants' tick / cross / dash are drawn with `r.rect`. To fit 210 px: goal pitch 11 → 10, renown block 14 → 12, list pitch 10 → 9, faction block 12 → 18 (bar, then wants). Mood rows and promise lines now share whatever room is left (the longer list gives way first, the cut becomes "+N more"), instead of fixed caps; `MOOD_SHOWN` and `PROMISES_SHOWN` remain as upper caps. With an errand, three goals, eight mood parts and many promises it shows 3 mood rows and 3 promise lines.

**Numbers that moved in existing tests:** `rules.test.ts` "counts factions at their boon" rewritten for `perFavor`; `sheets.test.ts` charter tests (DEVOTED, want labels, an errand line, the overflow rule); `folk.test.ts` one favor value (above). `works.test.ts` and `heroes.test.ts` read `FAVOR` constants and pass unchanged (`ceorlsBane` is now 0.75).

**For T30 (balance) and T25 (errands):**
- Meadowham offers no minster, tower or smithy, so there the monks can gain at most +4 − 3 and the thegns +4 − 3 a season; the thegns need the hide's hunter to hold level. The playthrough and bot tests pass unchanged, but no bot plays to the wants yet.
- Bot run hashes have probably moved (favor now drifts every season, and the bane can cost a head); the hash probe was not run here.
- `currentErrand(w)` is only read; the gallery fakes one by replacing `w.shire`.

**Not verified / failing:** `npm run e2e` has 4 failures (2 tests × 2 devices), both from wave 0 and not this ticket: `smoke.spec.ts` still expects five shire banners and five heirlooms (T29's menus). The other 14 pass. The charter sheet was checked by eye in the gallery only, not on a phone.
