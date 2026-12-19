# T24 — Oaths
Status: done
Wave: 5 · Depends on: T00b · Blocks: T29, T30

## Goal
The spring oath sitting: three offers, one per faction, each a concrete target with a deadline and a renown price; kept oaths bank renown, broken ones cost it. Petition promises bank renown too. Six more petitions.

## Owns
`src/game/moot/**`, `src/content/moot.ts`, `src/content/oaths.ts`, new `src/game/sheets/oath.ts` (+ test), the oath sheet's registration in `src/game/sheets/index.ts` (keep it small), `tools/sections/sheets.ts` for the gallery entry.

## Read first
`tickets/WAVE5-NOTES.md`; `docs/design.md` → "Oaths" (the spec) and "The moot"; `src/game/moot/index.ts`; `src/game/sheets/petition.ts` (the oath sheet is its sibling: same frame, same freeze, can't be dismissed).

## Requirements
1. `OATHS` templates in `content/oaths.ts` per the design table, each with id, faction, seasons, base renown, the building that must be offered (if any), and a pure `make(w)` (or a kind + numbers that the moot turns into a `Need`) giving the need from the town as it stands; plus a `valid(w)` (e.g. an uncleared lair exists, no minster yet, need not already met). Card text helpers: need text ("12 crofts", "a hero of level 3", "30 foes slain"), deadline text ("by spring, year 4" / "by the last Yule").
2. The sitting: day `OATH_RULES.day` of spring, from `w.shire.oathsFrom ?? OATH_RULES.fromYear`, never in the last year (`reignYears`), only while fewer than `OATH_RULES.max` promises are outstanding, and not on a day a petition is pending. Choose one valid template per faction with `w.rng` (a faction with none valid is left out; if none at all, no sitting). Price: base × (1 + perYear × (year − 1)), rounded to `roundTo`, × `HEIRLOOM_RULES.ledgerMul` with `w.perks.ledger`. Seasons cut to the last Yule. Set `moot.oathOffer`, emit `oathsOffered`, sfx `petition`. Headless: unanswered for `MOOT_RULES.autoAnswerSeconds` frozen seconds, none is sworn.
3. `{ type: 'oath', choice }`: 0..2 swears that offer (an `ActivePromise` with `source: 'oath'`, `petitionId: 'oath:<id>'`, `renown`, kept/broken effects = ± favor per `OATH_RULES`), `run.stats.oaths++`; -1 swears none. Emit `oathSworn`. Clear `oathOffer`.
4. Judgement: as promises today, plus: an oath kept banks its renown in `run.oathRenown`; broken takes half. Petition promises bank `OATH_RULES.petitionRenown` when kept (fill `renown` on them). Emit `oathJudged` for oaths. At the last Yule every outstanding promise is judged before the reign's end is recounted: hook it so it runs before the rules module's `endReign` recount (e.g. judge on the last day's tick in the moot system when `run.time >= reignSeconds(w) - dt`, or listen for the rules' end; pick the cleanest and say which). Chronicle lines for kept and broken oaths naming the renown ("Oath kept: 12 crofts. +120 renown.").
5. `run.stats.dooms++` when a doom is proclaimed.
6. The oath sheet (`game/sheets/oath.ts`): title "THE SPRING MOOT", three cards stacked (faction badge, need, deadline, "+120 RENOWN" in gold), each a big button (≥ 44 CSS px tall at phone scale: use the petition sheet's button height or more), and SWEAR NONE. Opens when `oathOffer` is set, like the petition sheet; button ids `oath0`, `oath1`, `oath2`, `oathnone` for the dev hook. Keys 1–3 and 0. Gallery entry.
7. The Charter sheet's promise lines (`promiseText`) gain the renown when it fits in 34 characters.
8. Six new petitions (two per faction; trades or dilemmas, no promises), in the established voice: dry, short, ≤ 34-character lines, ≤ 14-character buttons. 24 in all.

## Tests
Offer generation (one per faction, valid only, deterministic for a seed, prices, Ledger, deadline cut); no sitting in the last year, when full, or before `oathsFrom`; freeze and auto-none; swearing; kept/broken banking; the Yule judgement; petition promises bank renown; content checks for the new petitions and oath text lengths. Headless bot runs must still finish (auto-none).

## Acceptance criteria
- [x] Spring sitting with three priced offers; the clock stops until answered
- [x] Kept oaths bank renown, broken cost half; outstanding ones judged at Yule
- [x] Oath sheet in the game and the gallery
- [x] 24 petitions
- [x] Oath events off the `tests/ids.test.ts` allowlists (`oathsOffered` and `oathSworn` off both; `oathJudged` is emitted but has no listener until the results screen (T29) wants it, so it sits on `NO_LISTENER` beside `promiseJudged`)
- [x] `docs/design.md` "The moot" updated to point at Oaths
- [x] build, test, lint pass; committed

## Out of scope
Bots choosing oaths (T30). Favor drift (T23). Results-screen display (T29).

## Contracts touched
`moot.oathOffer`, `oathT`, `run.oathRenown`, `run.stats.oaths/dooms`, `ActivePromise.renown/source`, `Command 'oath'`, events `oathsOffered`, `oathSworn`, `oathJudged`.

## Contract changes
All additive.
- `src/ui/sheet.ts`: `Sheet.zeroId?: string`, the id of the button the 0 key presses on a sheet with fewer than ten buttons (`SheetHost.pick(10)` honours it). The play UI maps key 0 to `pick(10)`, which no short sheet could answer; the oath sheet sets `zeroId: 'oathnone'`.
- `src/content/oaths.ts`: `OathTemplate` is now data (`id`, `kind: OathKind`, `add`, `max?`, `seasons`, `renown`, `needs?: BuildingKind[]`) rather than carrying a `make(w)`: content can't import `sim/queries` without a cycle, so the moot turns a template into a `Need` (`oathNeed`). `OATH_RULES.brokenShare` (0.5) and `OATH_TEXT` (sheet and chronicle strings) are new.
- `src/content/shires.ts`: Meadowham gets `oathsFrom: 2` (see Notes).
- `src/game/bots/reeve.ts`: the reeve bots answer a sitting with `{ type: 'oath', choice: -1 }` at once (six lines, a stand-in for T30). Without it `fastForward` (`?t=`, store shots) and every bot run sat through 20 frozen seconds each spring and ran out their tick budgets.
- Tests outside Owns, one or two lines each, all because an idle loop now meets a spring moot: `src/content/content.test.ts` (24 petitions: 6 promises, 9 trades, 9 dilemmas), `src/game/foes/foes.test.ts` (two loops swear none), `src/game/folk/folk.test.ts` (clears the offer beside the petition), `src/game/rules/rules.test.ts` and `tests/sim/smoke.test.ts` (idle budget +90 s → +180 s), `tests/ids.test.ts` (allowlists).

## Notes
**What was built.** The spring oath sitting, oath and promise judgement with renown, the Yule judgement, the oath sheet, six petitions (24), `run.stats.oaths` / `dooms`.

**API (`src/game/moot/index.ts`)** for T29 and T30:
- `makeOffers(w): OathOffer[]`: this spring's offers (uses `w.rng`; the moot calls it once a sitting).
- `oathNeed(w, t)`, `oathValid(w, t)`, `oathPrice(w, t)`, `oathSeasons(w, seasons)`: a template as it would be offered now. A bot can judge an offer from `w.moot.oathOffer` alone (`need`, `seasons`, `renown`).
- `promiseMet(w, need)`: the judge's test. It is `needMet` plus `heroLevel` and `kills`, which `needMet` reads as met until T25 teaches it; once T25 is merged the two agree and `promiseMet` can become a plain call (left in so the merge order doesn't matter).
- `needText(need)` ("12 crofts", "a hero of level 3", "30 foes slain"), `deadlineText(w, seasonsLeft)` ("by spring, year 4" / "by the last Yule"), `priceText(renown)` ("+120 RENOWN"), `promiseText(p)` (the Charter line, now with " +115" when it fits in 34; one character over, the full stop makes way: "Thegns: 12 foes slain. 4 left +115").
- `OATH_PREFIX` ('oath:'): a sworn oath is an `ActivePromise` with `petitionId: 'oath:<template id>'`, `source: 'oath'`, `renown`, and kept / broken effects of `+keptFavor` / `−brokenFavor` for its faction.
- Sheet (`src/game/sheets`): `OATH_ID` ('oath'), buttons `oath0`..`oath2` and `OATH_NONE_ID` ('oathnone'), `oathCard(w, offer)`, `sheetsOf(w).oath.show(offers)`. It opens on `oathsOffered` and closes on `oathSworn`.

**Events.** `oathsOffered { count }` (+ sfx `petition`); `oathSworn { id, faction, renown }` (`id: ''`, `faction: null` for none) with a chronicle line ("Sworn: 12 crofts by spring, year 4." / "The moot rises. Nothing is sworn."); `oathJudged { id (template id), faction, kept, renown (negative when broken) }` with "Oath kept: 12 crofts. +120 renown." (gold, sfx `goal`) or "Oath broken: … -60 renown." (madder). `promiseJudged` still fires for every promise, oaths included (`id` is then `oath:<id>`).

**Calls made.**
- **The Yule judgement** is in the moot system itself: after the season turns, if `run.time >= reignSeconds(w)` and promises are outstanding, all are judged in the order sworn. The moot runs before the rules system, which ends the reign on that same tick, so `endReign`'s recount sees the renown and the favor. No change to the rules module. A reign lost early (hall burned, abandoned) judges nothing.
- **Meadowham sits from year 2** (`oathsFrom: 2`). By default the first sitting is 5 seconds into a reign; in the tutorial that is a modal sheet of three oaths before the first cot, the tutorial's own "Swear an oath" errand is its eleventh, and it tripped the e2e smoke test (a tap meant for SPEED swore an oath). Every other shire keeps the default (year 1). If T25 or T30 would rather have it otherwise it is one line.
- **Prices**: rounded to 5, then × 1.25 with the Ledger and rounded to 5 again, so no price is a half (70 → 90, not 87.5). Broken: `round(price × 0.5)` (115 → 58).
- **Food and silver targets** are rounded up to a 5 ("155 food", not "153.4").
- **An oath outstanding is not offered again** (its target would just stack).
- **`thegns_hero`** needs a lodge or a hide in the drawer, and is not offered once a hero is at level 3. With no hero it asks for "a hero of level 1".
- **`thegns_lair`** needs an uncleared lair. **`monks_minster`** is offered only while no finished minster stands (the "need not already met" rule).
- **A petition is never raised with a sitting** (different seasons anyway; the code also guards it).
- **Petition promises**: `renown: 60`, `source: 'petition'`; kept banks it, broken costs no renown (the design's "kept only"). They keep the 1.0 chronicle lines; the renown shows on the Charter line. `run.stats.oaths` counts sitting oaths only, so the tutorial's "Swear an oath at the spring moot" can't be met by an autumn petition.
- **The cut to the last Yule** is implemented and tested (`oathSeasons`), but with today's numbers (at most 6 seasons, never sworn in the last year) no sitting offer reaches it; a five-season petition promise sworn in the last autumn does, and is judged at Yule.
- The oath card's text is drawn by the sheet over an empty-labelled button, so it does not drop a pixel when pressed.
- New petitions: `monks_relic`, `monks_vespers`, `thegns_stable`, `thegns_hare`, `ceorls_weights`, `ceorls_matins`, appended after the 1.0 eighteen.

**Determinism.** A sitting draws from `w.rng` (one `int` per faction with a valid template), and there are six more petitions to choose among, so every run hash that reaches spring day 5 has changed. That was expected; T30 rebalances.

**Follow-ups.**
- T30: bots choose oaths (replace the stand-in in `reeve.ts`); `tests/sim/table.ts`'s idle budget (`REIGN_SECONDS + 120`) is too small for an idle reign now (the idle playthrough test is skipped for T30 already).
- T29: the results screen may want `oathJudged` (then take it off `NO_LISTENER`); the petition sheet's summary still says only "an oath" for a promise, not its +60.
- Wave 7: `e2e/reign.spec.ts` and `tools/autopilot.mjs` answer petitions by `yes` / `petitionRaised`; neither knows the oath sheet (`oathnone`, `oathsOffered`). A live bot-driven browser reign outside Meadowham's first year will wait at the first spring moot.
- T25: once `needMet` knows `heroLevel` and `kills`, `promiseMet` is redundant.

**Verified.** build, test (1150 passed, 18 skipped), lint. In the browser (dev server, iPhone 13 emulation, `?mute&t=64&shire=wyrmfell`): the sheet opened on spring day 5 of year 2 with three cards, the clock held, a tap on `oath1` swore it and the Charter showed the line; both gallery entries render; no console errors. `E2E_PORT=5174 npm run e2e`: 14 passed, 12 skipped, 4 failed: the two tests that count five shires and five heirlooms, on both devices, which have failed since T00b made them ten (wave 7's to rewrite).

**Not verified.** Keys 1–3 and 0 in a real browser (unit-tested through `playUi.onKey` only). `REIGN=1` e2e and the ad / screenshot capture tools were not run. Real-device touch.
