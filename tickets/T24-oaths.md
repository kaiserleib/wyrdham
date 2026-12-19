# T24 — Oaths
Status: todo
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
- [ ] Spring sitting with three priced offers; the clock stops until answered
- [ ] Kept oaths bank renown, broken cost half; outstanding ones judged at Yule
- [ ] Oath sheet in the game and the gallery
- [ ] 24 petitions
- [ ] Oath events off the `tests/ids.test.ts` allowlists
- [ ] `docs/design.md` "The moot" updated to point at Oaths
- [ ] build, test, lint pass; committed

## Out of scope
Bots choosing oaths (T30). Favor drift (T23). Results-screen display (T29).

## Contracts touched
`moot.oathOffer`, `oathT`, `run.oathRenown`, `run.stats.oaths/dooms`, `ActivePromise.renown/source`, `Command 'oath'`, events `oathsOffered`, `oathSworn`, `oathJudged`.

## Contract changes

## Notes
