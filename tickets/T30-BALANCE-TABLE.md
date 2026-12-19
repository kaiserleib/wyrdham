# T30 balance table

Ten shires and the Wyrdmark at depths 1, 3 and 5 × 10 seeds × four players, each reign
played to its end by the headless harness (`tests/sim/table.ts`; 520 reigns, about 17 s).
Reprint with:

```
TABLE=1 npx vitest run tests/sim/table.probe.test.ts --reporter=verbose        # DETAIL=1 adds a line per seed, OATHS=1 a tally per oath
TRACE=twyford:s3:typical npx vitest run tests/sim/trace.probe.test.ts --reporter=verbose
EVIDENCE=1 npx vitest run tests/sim/evidence.probe.test.ts --reporter=verbose  # the experiments below, about a minute
```

`TABLE_SHIRES=`, `TABLE_PLAYERS=`, `NO_ERRANDS=1` and `SKILL='{"oaths":"none"}'` narrow or
alter the table; `tests/sim/playthrough.test.ts` asserts the targets below with a tolerance
of one seed.

**Players.** `idle` gives no orders. `novice`, `typical` and `expert` are `reeveBot`'s
skills (`src/game/bots/skills.ts`). New in 1.1: the novice swears a random oath half the
time and minds neither errands nor factions; the typical reeve swears the offer it is
likeliest to keep (never one under 60% by its own reckoning), builds toward the errand
when it is cheap, and sees to the factions' cheap wants; the expert swears the best
renown × likelihood and plans for it.

**Wyrdmark rows.** `wyrd1`, `wyrd3`, `wyrd5` are ten generated lands (seeds 4821, 190466,
271828, 314159, 500500, 612345, 707070, 801234, 918273, 999999) at that depth.

**Columns.** Torcs are bronze / silver / gold. Oaths are summed over the ten seeds (an oath
unjudged when the hall fell is sworn but not kept); oath renown, errands done, errand
renown and favor (the mean of the three factions at the end) are medians. "Boon / bane" is
seeds that ended with a faction at boon or better / with one at bane. "First fall" is the
earliest loss in the ten seeds; the terror arrives 26 s before the last Yule (274 s in a
five-year reign, 334, 394, 454 in six, seven, eight).

## Targets (docs/design.md → Difficulty targets) against the tuned game

| Shire | Typical: hall stands (target) | Typical: charter met (target) | Expert: gold | Typical: oaths kept |
|---|---|---|---|---|
| Meadowham | 10 (≥ 9) | 9 (≥ 6) | 8 (≥ 7) | 15/18 |
| Barrowdown | 9 (≥ 9) | 9 (≥ 6) | 7 | 17/18 |
| Saltmere | 10 (≥ 8) | 10 (≥ 5) | 7 | 22/25 |
| Ettinmoor | 8 (≥ 8) | 7 (≥ 5) | 6 | 21/22 |
| Wyrmfell | 7 (≥ 7) | 7 (≥ 4) | 6 | 14/21 |
| Fenwick | 6 (≥ 7, within the one-seed tolerance) | 7 (≥ 4) | 5 | 25/30 |
| Holloway | 6 (≥ 6) | 8 (≥ 3) | 5 | 35/37 |
| Twyford | 6 (≥ 6) | 8 (≥ 3) | 4 | 15/27 |
| Grimsdyke | 7 (≥ 5) | 7 (≥ 2) | 4 | 22/35 |
| Kingsburh | 6 (≥ 5) | 8 (≥ 2) | 3 (2–4) | 34/51 |
| Wyrdmark depth 1 | 10 (≥ 6) | 8 | 5 | 25/26 |
| Wyrdmark depth 3 | 4 | 2 | 1 | 17/27 |
| Wyrdmark depth 5 | 3 (≤ 4) | 1 | 1 | 7/14 |

- **Hall and charter:** met, Fenwick's hall by the tolerance. The charters are on the kind
  side of "≥ 6 down to ≥ 2": a long reign gives a sound town time to reach them, and the
  charter is what the player is told to aim at. The hall is where the late shires bite.
- **Gold:** 8 of 10 on Meadowham falling to 3 on Kingsburh. No novice wins gold anywhere.
- **Idle:** loses all 130 reigns. In the ten shires and at depths 1 and 3 never before the
  terror. **Not met at depth 5:** in one land of ten (271828) the last autumn's raid burns
  an undefended hall 5 s before the terror is due. The generator is not this ticket's to
  change; the test holds depth 5 to "not before the last year" and says why.
- **Favor:** the typical reeve ends with a faction at boon in 10 of 10 seeds in every shire,
  and with one at bane in at most 2 of 10 (Wyrmfell).
- **Oaths:** the typical reeve keeps 220 of 284 sworn in the ten shires (77%). Twyford is
  the one shire under 60% (15/27, 56%): its raids take crofts and hoard between the
  swearing and the judging, which a reeve can't foresee in spring.

## Before (the game as merged after wave 5; bots that swear nothing and can't read errands)

| Shire | Player | Hall | Charter | Torcs B/S/G | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errands | Errand renown | Favor | Boon / bane | Common loss | First fall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | idle | 0/10 | 0/10 | 0/0/0 | 15 | 0 | 0/10 | 0/0 | 0 | 0/13 | 0 | 24 | 0 / 10 | abandoned | 291 s |
| meadowham | novice | 10/10 | 0/10 | 10/0/0 | 343 | 16 | 0/10 | 0/0 | 0 | 2/13 | 20 | 56 | 8 / 5 | - | - |
| meadowham | typical | 10/10 | 9/10 | 1/0/9 | 1738 | 64 | 3/10 | 0/0 | 60 | 11/13 | 195 | 74 | 10 / 0 | - | - |
| meadowham | expert | 10/10 | 10/10 | 0/0/10 | 1988 | 74 | 1/10 | 0/0 | 60 | 11/13 | 195 | 77 | 10 / 0 | - | - |
| barrowdown | idle | 0/10 | 0/10 | 0/0/0 | 40 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 19 | 0 / 10 | hallBurned | 354 s |
| barrowdown | novice | 8/10 | 0/10 | 8/0/0 | 341 | 20 | 0/10 | 0/0 | 0 | 1/7 | 10 | 60 | 7 / 2 | hallBurned | 354 s |
| barrowdown | typical | 10/10 | 10/10 | 0/2/8 | 2380 | 77 | 9/10 | 0/0 | 60 | 3/7 | 55 | 84 | 10 / 0 | - | - |
| barrowdown | expert | 10/10 | 10/10 | 0/0/10 | 3250 | 108 | 10/10 | 0/0 | 60 | 4/7 | 70 | 91 | 10 / 0 | - | - |
| saltmere | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/6 | 0 | 19 | 0 / 10 | hallBurned | 344 s |
| saltmere | novice | 0/10 | 0/10 | 0/0/0 | 315 | 22 | 0/10 | 0/0 | 0 | 0/6 | 0 | 41 | 3 / 8 | hallBurned | 344 s |
| saltmere | typical | 9/10 | 8/10 | 1/0/8 | 1767 | 61 | 9/10 | 0/0 | 60 | 3/6 | 65 | 69 | 10 / 1 | hallBurned | 350 s |
| saltmere | expert | 10/10 | 10/10 | 0/0/10 | 2115 | 72 | 10/10 | 0/0 | 60 | 3/6 | 65 | 72 | 10 / 0 | - | - |
| ettinmoor | idle | 0/10 | 0/10 | 0/0/0 | 55 | 2 | 0/10 | 0/0 | 0 | 1/6 | 20 | 19 | 0 / 10 | hallBurned | 349 s |
| ettinmoor | novice | 0/10 | 0/10 | 0/0/0 | 188 | 8 | 0/10 | 0/0 | 0 | 0/6 | 0 | 51 | 4 / 4 | hallBurned | 349 s |
| ettinmoor | typical | 9/10 | 9/10 | 1/1/7 | 1856 | 58 | 5/10 | 0/0 | 60 | 2/6 | 40 | 82 | 9 / 0 | hallBurned | 360 s |
| ettinmoor | expert | 10/10 | 6/10 | 4/0/6 | 2219 | 62 | 9/10 | 0/0 | 60 | 3/6 | 55 | 83 | 10 / 0 | - | - |
| wyrmfell | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/6 | 0 | 18 | 0 / 10 | hallBurned | 348 s |
| wyrmfell | novice | 0/10 | 0/10 | 0/0/0 | 271 | 18 | 0/10 | 0/0 | 0 | 0/6 | 0 | 43 | 4 / 9 | hallBurned | 353 s |
| wyrmfell | typical | 6/10 | 9/10 | 0/1/5 | 1657 | 50 | 6/10 | 0/0 | 60 | 3/6 | 65 | 68 | 7 / 1 | hallBurned | 355 s |
| wyrmfell | expert | 9/10 | 10/10 | 0/0/9 | 2312 | 63 | 9/10 | 0/0 | 60 | 4/6 | 95 | 87 | 10 / 0 | hallBurned | 357 s |
| fenwick | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 18 | 0 / 10 | hallBurned | 350 s |
| fenwick | novice | 0/10 | 0/10 | 0/0/0 | 252 | 16 | 0/10 | 0/0 | 0 | 1/7 | 10 | 36 | 2 / 10 | hallBurned | 350 s |
| fenwick | typical | 9/10 | 1/10 | 8/0/1 | 1122 | 58 | 3/10 | 0/0 | 60 | 3/7 | 60 | 57 | 6 / 1 | hallBurned | 350 s |
| fenwick | expert | 10/10 | 10/10 | 0/0/10 | 2372 | 70 | 10/10 | 0/0 | 60 | 5/7 | 110 | 89 | 10 / 0 | - | - |
| holloway | idle | 0/10 | 0/10 | 0/0/0 | 25 | 0 | 0/10 | 0/0 | 0 | 0/7 | 0 | 12 | 0 / 10 | abandoned | 412 s |
| holloway | novice | 5/10 | 0/10 | 5/0/0 | 156 | 6 | 0/10 | 0/0 | 0 | 1/7 | 10 | 36 | 3 / 8 | hallBurned | 419 s |
| holloway | typical | 10/10 | 8/10 | 2/4/4 | 2876 | 95 | 9/10 | 0/0 | 60 | 4/7 | 80 | 94 | 9 / 0 | - | - |
| holloway | expert | 10/10 | 10/10 | 0/0/10 | 3983 | 123 | 10/10 | 0/0 | 60 | 5/7 | 110 | 95 | 10 / 0 | - | - |
| twyford | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 16 | 0 / 10 | hallBurned | 404 s |
| twyford | novice | 0/10 | 0/10 | 0/0/0 | 337 | 22 | 0/10 | 0/0 | 0 | 1/7 | 10 | 35 | 4 / 10 | hallBurned | 405 s |
| twyford | typical | 5/10 | 4/10 | 2/0/3 | 1856 | 62 | 5/10 | 0/0 | 0 | 3/7 | 65 | 63 | 8 / 7 | hallBurned | 406 s |
| twyford | expert | 10/10 | 10/10 | 0/0/10 | 2917 | 86 | 10/10 | 0/0 | 60 | 3/7 | 65 | 81 | 10 / 0 | - | - |
| grimsdyke | idle | 0/10 | 0/10 | 0/0/0 | 45 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 15 | 0 / 10 | hallBurned | 405 s |
| grimsdyke | novice | 0/10 | 0/10 | 0/0/0 | 210 | 12 | 0/10 | 0/0 | 0 | 1/7 | 10 | 39 | 5 / 10 | hallBurned | 405 s |
| grimsdyke | typical | 0/10 | 4/10 | 0/0/0 | 1502 | 68 | 0/10 | 0/0 | 0 | 2/7 | 25 | 58 | 10 / 4 | hallBurned | 406 s |
| grimsdyke | expert | 7/10 | 10/10 | 0/0/7 | 3280 | 96 | 6/10 | 0/0 | 60 | 4/7 | 80 | 87 | 10 / 0 | hallBurned | 413 s |
| kingsburh | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 9 | 0 / 10 | hallBurned | 469 s |
| kingsburh | novice | 0/10 | 0/10 | 0/0/0 | 162 | 16 | 0/10 | 0/0 | 0 | 0/7 | 0 | 23 | 2 / 10 | hallBurned | 474 s |
| kingsburh | typical | 3/10 | 2/10 | 1/0/2 | 729 | 50 | 2/10 | 0/0 | 60 | 0/7 | 0 | 43 | 8 / 8 | hallBurned | 475 s |
| kingsburh | expert | 5/10 | 4/10 | 1/0/4 | 1745 | 56 | 5/10 | 0/0 | 60 | 1/7 | 20 | 70 | 10 / 1 | hallBurned | 476 s |
| wyrd1 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 14 | 0 / 10 | hallBurned | 402 s |
| wyrd1 | novice | 4/10 | 0/10 | 4/0/0 | 532 | 22 | 2/10 | 0/0 | 0 | - | 0 | 59 | 7 / 5 | hallBurned | 406 s |
| wyrd1 | typical | 9/10 | 5/10 | 4/0/5 | 2059 | 60 | 5/10 | 0/0 | 60 | - | 0 | 86 | 10 / 1 | hallBurned | 417 s |
| wyrd1 | expert | 10/10 | 8/10 | 2/0/8 | 2848 | 98 | 9/10 | 0/0 | 60 | - | 0 | 87 | 10 / 1 | - | - |
| wyrd3 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 13 | 0 / 10 | hallBurned | 399 s |
| wyrd3 | novice | 1/10 | 0/10 | 1/0/0 | 209 | 12 | 0/10 | 0/0 | 0 | - | 0 | 36 | 4 / 10 | hallBurned | 399 s |
| wyrd3 | typical | 3/10 | 1/10 | 2/0/1 | 849 | 40 | 1/10 | 0/0 | 60 | - | 0 | 55 | 8 / 5 | hallBurned | 405 s |
| wyrd3 | expert | 4/10 | 4/10 | 0/0/4 | 1476 | 68 | 4/10 | 0/0 | 60 | - | 0 | 69 | 8 / 5 | hallBurned | 407 s |
| wyrd5 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 14 | 0 / 10 | hallBurned | 389 s |
| wyrd5 | novice | 0/10 | 0/10 | 0/0/0 | 214 | 16 | 0/10 | 0/0 | 0 | - | 0 | 29 | 1 / 9 | hallBurned | 391 s |
| wyrd5 | typical | 0/10 | 0/10 | 0/0/0 | 555 | 35 | 0/10 | 0/0 | 60 | - | 0 | 44 | 7 / 9 | hallBurned | 398 s |
| wyrd5 | expert | 3/10 | 1/10 | 2/0/1 | 889 | 42 | 2/10 | 0/0 | 0 | - | 0 | 43 | 7 / 6 | hallBurned | 393 s |

What it showed: nobody swore, so oaths were worth nothing; Fenwick's charter was met once
in ten; Twyford, Grimsdyke and Kingsburh fell to the typical reeve half the time or more
(Grimsdyke 0 of 10); and gold marks set for 1.0's five-year reigns were passed by every
expert in half the shires and by most in the rest.

## After

| Shire | Player | Hall | Charter | Torcs B/S/G | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errands | Errand renown | Favor | Boon / bane | Common loss | First fall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | idle | 0/10 | 0/10 | 0/0/0 | 33 | 0 | 0/10 | 0/0 | 0 | 0/13 | 0 | 38 | 0 / 9 | abandoned | 291 s |
| meadowham | novice | 10/10 | 0/10 | 10/0/0 | 370 | 18 | 0/10 | 0/12 | -65 | 2/13 | 20 | 65 | 10 / 2 | - | - |
| meadowham | typical | 10/10 | 9/10 | 1/6/3 | 2087 | 64 | 4/10 | 15/18 | 205 | 12/13 | 220 | 87 | 10 / 0 | - | - |
| meadowham | expert | 10/10 | 10/10 | 0/2/8 | 2789 | 87 | 5/10 | 26/27 | 390 | 12/13 | 220 | 86 | 10 / 0 | - | - |
| barrowdown | idle | 0/10 | 0/10 | 0/0/0 | 40 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 26 | 0 / 10 | hallBurned | 349 s |
| barrowdown | novice | 1/10 | 0/10 | 1/0/0 | 173 | 24 | 0/10 | 2/23 | -123 | 1/7 | 10 | 54 | 5 / 3 | hallBurned | 353 s |
| barrowdown | typical | 9/10 | 9/10 | 0/9/0 | 2809 | 92 | 6/10 | 17/18 | 320 | 4/7 | 85 | 92 | 10 / 0 | hallBurned | 359 s |
| barrowdown | expert | 10/10 | 10/10 | 0/3/7 | 3879 | 117 | 6/10 | 31/36 | 480 | 5/7 | 100 | 94 | 10 / 0 | - | - |
| saltmere | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/6 | 0 | 19 | 0 / 10 | hallBurned | 343 s |
| saltmere | novice | 0/10 | 0/10 | 0/0/0 | 199 | 25 | 0/10 | 2/25 | -115 | 0/6 | 0 | 36 | 3 / 9 | hallBurned | 343 s |
| saltmere | typical | 10/10 | 10/10 | 0/7/3 | 2498 | 74 | 10/10 | 22/25 | 395 | 3/6 | 60 | 90 | 10 / 0 | - | - |
| saltmere | expert | 10/10 | 10/10 | 0/3/7 | 2876 | 86 | 10/10 | 28/30 | 440 | 3/6 | 50 | 80 | 10 / 0 | - | - |
| ettinmoor | idle | 0/10 | 0/10 | 0/0/0 | 55 | 2 | 0/10 | 0/0 | 0 | 1/6 | 20 | 19 | 0 / 10 | hallBurned | 349 s |
| ettinmoor | novice | 1/10 | 0/10 | 1/0/0 | 158 | 18 | 0/10 | 0/18 | -100 | 1/6 | 10 | 40 | 4 / 9 | hallBurned | 349 s |
| ettinmoor | typical | 8/10 | 7/10 | 3/4/1 | 2236 | 74 | 0/10 | 21/22 | 365 | 2/6 | 35 | 82 | 10 / 0 | hallBurned | 360 s |
| ettinmoor | expert | 9/10 | 9/10 | 1/2/6 | 2785 | 88 | 3/10 | 32/41 | 415 | 3/6 | 55 | 83 | 10 / 0 | hallBurned | 353 s |
| wyrmfell | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/6 | 0 | 18 | 0 / 10 | hallBurned | 348 s |
| wyrmfell | novice | 0/10 | 0/10 | 0/0/0 | 16 | 15 | 0/10 | 0/27 | -171 | 0/6 | 0 | 30 | 1 / 10 | hallBurned | 354 s |
| wyrmfell | typical | 7/10 | 7/10 | 0/7/0 | 2262 | 66 | 7/10 | 14/21 | 185 | 4/6 | 90 | 80 | 10 / 2 | hallBurned | 356 s |
| wyrmfell | expert | 10/10 | 10/10 | 0/4/6 | 3196 | 81 | 10/10 | 26/28 | 435 | 6/6 | 120 | 95 | 10 / 0 | - | - |
| fenwick | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 18 | 0 / 10 | hallBurned | 348 s |
| fenwick | novice | 0/10 | 0/10 | 0/0/0 | 21 | 16 | 0/10 | 0/26 | -163 | 1/7 | 10 | 31 | 1 / 10 | hallBurned | 348 s |
| fenwick | typical | 6/10 | 7/10 | 2/1/3 | 2298 | 66 | 3/10 | 25/30 | 440 | 5/7 | 105 | 86 | 10 / 0 | hallBurned | 359 s |
| fenwick | expert | 8/10 | 8/10 | 2/1/5 | 2931 | 86 | 7/10 | 30/38 | 355 | 5/7 | 105 | 81 | 10 / 1 | hallBurned | 359 s |
| holloway | idle | 0/10 | 0/10 | 0/0/0 | 35 | 1 | 0/10 | 0/0 | 0 | 0/7 | 0 | 12 | 0 / 10 | hallBurned | 408 s |
| holloway | novice | 2/10 | 0/10 | 2/0/0 | 193 | 24 | 0/10 | 2/32 | -221 | 1/7 | 10 | 28 | 2 / 8 | hallBurned | 412 s |
| holloway | typical | 6/10 | 8/10 | 0/6/0 | 3684 | 113 | 5/10 | 35/37 | 580 | 4/7 | 85 | 97 | 10 / 0 | hallBurned | 417 s |
| holloway | expert | 10/10 | 10/10 | 0/5/5 | 4989 | 134 | 10/10 | 40/50 | 512 | 6/7 | 125 | 95 | 10 / 0 | - | - |
| twyford | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 16 | 0 / 10 | hallBurned | 402 s |
| twyford | novice | 0/10 | 0/10 | 0/0/0 | 0 | 22 | 0/10 | 2/30 | -181 | 1/7 | 10 | 25 | 4 / 10 | hallBurned | 405 s |
| twyford | typical | 6/10 | 8/10 | 0/6/0 | 2386 | 65 | 6/10 | 15/27 | 230 | 4/7 | 80 | 89 | 10 / 0 | hallBurned | 414 s |
| twyford | expert | 10/10 | 10/10 | 0/6/4 | 3859 | 116 | 10/10 | 36/41 | 565 | 5/7 | 100 | 95 | 10 / 0 | - | - |
| grimsdyke | idle | 0/10 | 0/10 | 0/0/0 | 45 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 15 | 0 / 10 | hallBurned | 406 s |
| grimsdyke | novice | 0/10 | 0/10 | 0/0/0 | 0 | 11 | 0/10 | 1/24 | -146 | 1/7 | 10 | 28 | 0 / 9 | hallBurned | 406 s |
| grimsdyke | typical | 7/10 | 7/10 | 0/7/0 | 2795 | 99 | 3/10 | 22/35 | 290 | 2/7 | 25 | 82 | 10 / 1 | hallBurned | 413 s |
| grimsdyke | expert | 9/10 | 9/10 | 0/5/4 | 4102 | 114 | 8/10 | 46/55 | 860 | 3/7 | 55 | 90 | 10 / 1 | hallBurned | 414 s |
| kingsburh | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | 0/7 | 0 | 10 | 0 / 10 | hallBurned | 469 s |
| kingsburh | novice | 0/10 | 0/10 | 0/0/0 | 0 | 24 | 0/10 | 1/32 | -196 | 0/7 | 0 | 18 | 0 / 10 | hallBurned | 474 s |
| kingsburh | typical | 6/10 | 8/10 | 0/4/2 | 3747 | 108 | 6/10 | 34/51 | 492 | 4/7 | 80 | 83 | 10 / 1 | hallBurned | 476 s |
| kingsburh | expert | 9/10 | 10/10 | 0/6/3 | 4099 | 114 | 9/10 | 38/58 | 500 | 4/7 | 80 | 95 | 10 / 0 | hallBurned | 477 s |
| wyrd1 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 14 | 0 / 10 | hallBurned | 402 s |
| wyrd1 | novice | 2/10 | 0/10 | 2/0/0 | 75 | 23 | 0/10 | 0/29 | -146 | - | 0 | 42 | 3 / 7 | hallBurned | 405 s |
| wyrd1 | typical | 10/10 | 8/10 | 2/7/1 | 3172 | 96 | 9/10 | 25/26 | 505 | - | 0 | 96 | 10 / 0 | - | - |
| wyrd1 | expert | 10/10 | 9/10 | 1/4/5 | 4285 | 125 | 9/10 | 39/43 | 600 | - | 0 | 95 | 10 / 1 | - | - |
| wyrd3 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 13 | 0 / 10 | hallBurned | 399 s |
| wyrd3 | novice | 1/10 | 0/10 | 1/0/0 | 34 | 15 | 0/10 | 1/27 | -130 | - | 0 | 25 | 3 / 9 | hallBurned | 401 s |
| wyrd3 | typical | 4/10 | 2/10 | 2/2/0 | 1116 | 52 | 2/10 | 17/27 | 185 | - | 0 | 68 | 9 / 5 | hallBurned | 406 s |
| wyrd3 | expert | 5/10 | 4/10 | 1/3/1 | 1832 | 85 | 4/10 | 24/35 | 210 | - | 0 | 73 | 8 / 4 | hallBurned | 411 s |
| wyrd5 | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 0/0 | 0 | - | 0 | 14 | 0 / 10 | hallBurned | 389 s |
| wyrd5 | novice | 0/10 | 0/10 | 0/0/0 | 0 | 2 | 0/10 | 0/33 | -205 | - | 0 | 14 | 1 / 10 | hallBurned | 397 s |
| wyrd5 | typical | 3/10 | 1/10 | 2/1/0 | 511 | 38 | 1/10 | 7/14 | 0 | - | 0 | 49 | 5 / 6 | hallBurned | 398 s |
| wyrd5 | expert | 4/10 | 3/10 | 1/2/1 | 1714 | 70 | 3/10 | 21/29 | 160 | - | 0 | 67 | 7 / 6 | hallBurned | 403 s |

## Did 1.1 answer the complaints? The experiments

Each plays the same reeve on the same ten seeds with one thing changed.

### Favor moves, and it matters

| Shire | Tier changes (median) | First boon (median s) | First bane, seeds | End favor ceorls / thegns / monks (median) | Ends with a boon | Ends with a bane |
|---|---|---|---|---|---|---|
| meadowham | 5 | 150 (10/10 seeds) | 0/10 | 95 / 79 / 98 | 10/10 | 0/10 |
| barrowdown | 7 | 151 (10/10 seeds) | 0/10 | 96 / 100 / 87 | 10/10 | 0/10 |
| saltmere | 6 | 151 (10/10 seeds) | 0/10 | 96 / 80 / 99 | 10/10 | 0/10 |
| ettinmoor | 5 | 151 (10/10 seeds) | 1/10 | 95 / 68 / 95 | 10/10 | 0/10 |
| wyrmfell | 6 | 181 (10/10 seeds) | 2/10 | 96 / 90 / 75 | 10/10 | 2/10 |
| fenwick | 7 | 136 (10/10 seeds) | 0/10 | 96 / 86 / 91 | 10/10 | 0/10 |
| holloway | 6 | 151 (10/10 seeds) | 0/10 | 95 / 100 / 99 | 10/10 | 0/10 |
| twyford | 8 | 166 (10/10 seeds) | 0/10 | 95 / 80 / 100 | 10/10 | 0/10 |
| grimsdyke | 7 | 176 (10/10 seeds) | 5/10 | 95 / 54 / 97 | 10/10 | 1/10 |
| kingsburh | 8 | 154 (10/10 seeds) | 6/10 | 96 / 66 / 100 | 10/10 | 1/10 |

Every reign crosses tiers five to eight times; the first boon comes in the third year. The
late shires put the thegns at bane at some point in half the seeds (no hero yet, buildings
lost) and the reeve recovers in most.

The same reeves with every faction's favor held at 50 all reign:

| Shire | Reeve | Hall | Charter | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errand renown | Favor |
|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | typical | 10/10 | 9/10 | 2087 | 64 | 4/10 | 15/18 | 205 | 220 | 87 |
| meadowham | typical, favor pinned | 10/10 | 9/10 | 1794 | 63 | 0/10 | 14/16 | 205 | 220 | 50 |
| meadowham | expert | 10/10 | 10/10 | 2789 | 87 | 5/10 | 26/27 | 390 | 220 | 86 |
| meadowham | expert, favor pinned | 10/10 | 10/10 | 2092 | 79 | 0/10 | 24/27 | 345 | 220 | 50 |
| barrowdown | typical | 9/10 | 9/10 | 2809 | 92 | 6/10 | 17/18 | 320 | 85 | 92 |
| barrowdown | typical, favor pinned | 8/10 | 10/10 | 2203 | 81 | 0/10 | 18/19 | 320 | 85 | 50 |
| barrowdown | expert | 10/10 | 10/10 | 3879 | 117 | 6/10 | 31/36 | 480 | 100 | 94 |
| barrowdown | expert, favor pinned | 10/10 | 10/10 | 3109 | 111 | 0/10 | 31/36 | 515 | 100 | 50 |
| saltmere | typical | 10/10 | 10/10 | 2498 | 74 | 10/10 | 22/25 | 395 | 60 | 90 |
| saltmere | typical, favor pinned | 9/10 | 9/10 | 1973 | 72 | 9/10 | 25/26 | 350 | 50 | 50 |
| saltmere | expert | 10/10 | 10/10 | 2876 | 86 | 10/10 | 28/30 | 440 | 50 | 80 |
| saltmere | expert, favor pinned | 10/10 | 10/10 | 2295 | 78 | 9/10 | 29/30 | 495 | 50 | 50 |
| ettinmoor | typical | 8/10 | 7/10 | 2236 | 74 | 0/10 | 21/22 | 365 | 35 | 82 |
| ettinmoor | typical, favor pinned | 10/10 | 8/10 | 1781 | 66 | 0/10 | 19/22 | 210 | 35 | 50 |
| ettinmoor | expert | 9/10 | 9/10 | 2785 | 88 | 3/10 | 32/41 | 415 | 55 | 83 |
| ettinmoor | expert, favor pinned | 9/10 | 10/10 | 2126 | 76 | 0/10 | 31/41 | 457 | 55 | 50 |
| wyrmfell | typical | 7/10 | 7/10 | 2262 | 66 | 7/10 | 14/21 | 185 | 90 | 80 |
| wyrmfell | typical, favor pinned | 5/10 | 7/10 | 2095 | 62 | 5/10 | 14/22 | 245 | 90 | 50 |
| wyrmfell | expert | 10/10 | 10/10 | 3196 | 81 | 10/10 | 26/28 | 435 | 120 | 95 |
| wyrmfell | expert, favor pinned | 10/10 | 10/10 | 2516 | 76 | 10/10 | 24/28 | 412 | 120 | 50 |
| fenwick | typical | 6/10 | 7/10 | 2298 | 66 | 3/10 | 25/30 | 440 | 105 | 86 |
| fenwick | typical, favor pinned | 5/10 | 5/10 | 1878 | 64 | 1/10 | 21/30 | 385 | 105 | 50 |
| fenwick | expert | 8/10 | 8/10 | 2931 | 86 | 7/10 | 30/38 | 355 | 105 | 81 |
| fenwick | expert, favor pinned | 8/10 | 10/10 | 2318 | 85 | 3/10 | 29/38 | 355 | 105 | 50 |
| holloway | typical | 6/10 | 8/10 | 3684 | 113 | 5/10 | 35/37 | 580 | 85 | 97 |
| holloway | typical, favor pinned | 4/10 | 8/10 | 2937 | 104 | 2/10 | 33/37 | 515 | 110 | 50 |
| holloway | expert | 10/10 | 10/10 | 4989 | 134 | 10/10 | 40/50 | 512 | 125 | 95 |
| holloway | expert, favor pinned | 7/10 | 10/10 | 3646 | 119 | 0/10 | 38/49 | 512 | 125 | 50 |
| twyford | typical | 6/10 | 8/10 | 2386 | 65 | 6/10 | 15/27 | 230 | 80 | 89 |
| twyford | typical, favor pinned | 6/10 | 7/10 | 2029 | 64 | 4/10 | 16/27 | 252 | 80 | 50 |
| twyford | expert | 10/10 | 10/10 | 3859 | 116 | 10/10 | 36/41 | 565 | 100 | 95 |
| twyford | expert, favor pinned | 10/10 | 10/10 | 3188 | 108 | 10/10 | 35/43 | 515 | 100 | 50 |
| grimsdyke | typical | 7/10 | 7/10 | 2795 | 99 | 3/10 | 22/35 | 290 | 25 | 82 |
| grimsdyke | typical, favor pinned | 8/10 | 3/10 | 1896 | 93 | 0/10 | 25/34 | 290 | 10 | 50 |
| grimsdyke | expert | 9/10 | 9/10 | 4102 | 114 | 8/10 | 46/55 | 860 | 55 | 90 |
| grimsdyke | expert, favor pinned | 9/10 | 8/10 | 2376 | 102 | 1/10 | 39/54 | 670 | 50 | 50 |
| kingsburh | typical | 6/10 | 8/10 | 3747 | 108 | 6/10 | 34/51 | 492 | 80 | 83 |
| kingsburh | typical, favor pinned | 4/10 | 4/10 | 2550 | 95 | 4/10 | 31/46 | 380 | 65 | 50 |
| kingsburh | expert | 9/10 | 10/10 | 4099 | 114 | 9/10 | 38/58 | 500 | 80 | 95 |
| kingsburh | expert, favor pinned | 5/10 | 9/10 | 3336 | 110 | 5/10 | 37/59 | 487 | 80 | 50 |

Favor is worth 300 to 1,700 renown a reign (the boons feed the town as well as scoring),
and it decides fights: with favor pinned the terror is slain far less often (Holloway
expert 10 → 0 of 10, Grimsdyke expert 8 → 1, Meadowham 5 → 0) and the hall is lost more in
the hard shires (Kingsburh expert 9 → 5, typical 6 → 4; Holloway expert 10 → 7).

**Meadowham.** It has no minster, tower or smithy, so the monks' Minster and the thegns'
Arms could never be met there: the thegns sat near 50 all reign whatever the reeve did
(median end favor ceorls 95 / thegns 67 / monks 98 before the change below). A want whose
building the shire *never* offers now pays `FAVOR_RULES.waivedGain` (1) unasked; a want
merely staged behind an errand is still unmet and greyed. Thegns now end at 79 in
Meadowham, at boon in most seeds, and their third-year climb is visible to a first-time
player.

**An observation, not changed:** a sound town ends with the ceorls near 95 in every shire.
Favor is easy to keep high once the alehouse stands; what bites is the dip (thegns in the
late shires) and broken oaths. If favor should be harder to max, `FAVOR.drift` 3 → 4 is
the lever; it would need this table run again.

### Oaths are a way to score

| Shire | Reeve | Hall | Charter | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errand renown | Favor |
|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | typical | 10/10 | 9/10 | 2087 | 64 | 4/10 | 15/18 | 205 | 220 | 87 |
| meadowham | typical, swears none | 10/10 | 9/10 | 1874 | 64 | 2/10 | 0/0 | 60 | 195 | 87 |
| | typical: oath share of renown in reigns that held (median) | 11% |
| meadowham | expert | 10/10 | 10/10 | 2789 | 87 | 5/10 | 26/27 | 390 | 220 | 86 |
| meadowham | expert, swears none | 10/10 | 10/10 | 2574 | 86 | 6/10 | 0/0 | 60 | 195 | 90 |
| | expert: oath share of renown in reigns that held (median) | 13% |
| barrowdown | typical | 9/10 | 9/10 | 2809 | 92 | 6/10 | 17/18 | 320 | 85 | 92 |
| barrowdown | typical, swears none | 9/10 | 9/10 | 2587 | 84 | 6/10 | 0/0 | 60 | 85 | 92 |
| | typical: oath share of renown in reigns that held (median) | 11% |
| barrowdown | expert | 10/10 | 10/10 | 3879 | 117 | 6/10 | 31/36 | 480 | 100 | 94 |
| barrowdown | expert, swears none | 10/10 | 10/10 | 3423 | 114 | 4/10 | 0/0 | 60 | 100 | 94 |
| | expert: oath share of renown in reigns that held (median) | 12% |
| saltmere | typical | 10/10 | 10/10 | 2498 | 74 | 10/10 | 22/25 | 395 | 60 | 90 |
| saltmere | typical, swears none | 10/10 | 10/10 | 2163 | 73 | 10/10 | 0/0 | 60 | 70 | 86 |
| | typical: oath share of renown in reigns that held (median) | 15% |
| saltmere | expert | 10/10 | 10/10 | 2876 | 86 | 10/10 | 28/30 | 440 | 50 | 80 |
| saltmere | expert, swears none | 10/10 | 10/10 | 2477 | 82 | 10/10 | 0/0 | 60 | 75 | 91 |
| | expert: oath share of renown in reigns that held (median) | 15% |
| ettinmoor | typical | 8/10 | 7/10 | 2236 | 74 | 0/10 | 21/22 | 365 | 35 | 82 |
| ettinmoor | typical, swears none | 7/10 | 8/10 | 1846 | 66 | 0/10 | 0/0 | 60 | 40 | 78 |
| | typical: oath share of renown in reigns that held (median) | 19% |
| ettinmoor | expert | 9/10 | 9/10 | 2785 | 88 | 3/10 | 32/41 | 415 | 55 | 83 |
| ettinmoor | expert, swears none | 9/10 | 10/10 | 2388 | 72 | 3/10 | 0/0 | 60 | 55 | 85 |
| | expert: oath share of renown in reigns that held (median) | 12% |
| wyrmfell | typical | 7/10 | 7/10 | 2262 | 66 | 7/10 | 14/21 | 185 | 90 | 80 |
| wyrmfell | typical, swears none | 7/10 | 7/10 | 2357 | 73 | 7/10 | 0/0 | 60 | 60 | 86 |
| | typical: oath share of renown in reigns that held (median) | 13% |
| wyrmfell | expert | 10/10 | 10/10 | 3196 | 81 | 10/10 | 26/28 | 435 | 120 | 95 |
| wyrmfell | expert, swears none | 10/10 | 10/10 | 2793 | 81 | 10/10 | 0/0 | 60 | 120 | 92 |
| | expert: oath share of renown in reigns that held (median) | 14% |
| fenwick | typical | 6/10 | 7/10 | 2298 | 66 | 3/10 | 25/30 | 440 | 105 | 86 |
| fenwick | typical, swears none | 9/10 | 7/10 | 2091 | 70 | 4/10 | 0/0 | 60 | 105 | 88 |
| | typical: oath share of renown in reigns that held (median) | 17% |
| fenwick | expert | 8/10 | 8/10 | 2931 | 86 | 7/10 | 30/38 | 355 | 105 | 81 |
| fenwick | expert, swears none | 10/10 | 9/10 | 2585 | 78 | 10/10 | 0/0 | 0 | 105 | 89 |
| | expert: oath share of renown in reigns that held (median) | 15% |
| holloway | typical | 6/10 | 8/10 | 3684 | 113 | 5/10 | 35/37 | 580 | 85 | 97 |
| holloway | typical, swears none | 7/10 | 9/10 | 3253 | 109 | 6/10 | 0/0 | 60 | 80 | 98 |
| | typical: oath share of renown in reigns that held (median) | 15% |
| holloway | expert | 10/10 | 10/10 | 4989 | 134 | 10/10 | 40/50 | 512 | 125 | 95 |
| holloway | expert, swears none | 10/10 | 10/10 | 4270 | 116 | 9/10 | 0/0 | 60 | 125 | 95 |
| | expert: oath share of renown in reigns that held (median) | 10% |
| twyford | typical | 6/10 | 8/10 | 2386 | 65 | 6/10 | 15/27 | 230 | 80 | 89 |
| twyford | typical, swears none | 7/10 | 7/10 | 2258 | 68 | 7/10 | 0/0 | 60 | 80 | 90 |
| | typical: oath share of renown in reigns that held (median) | 13% |
| twyford | expert | 10/10 | 10/10 | 3859 | 116 | 10/10 | 36/41 | 565 | 100 | 95 |
| twyford | expert, swears none | 10/10 | 10/10 | 3503 | 106 | 10/10 | 0/0 | 60 | 100 | 95 |
| | expert: oath share of renown in reigns that held (median) | 14% |
| grimsdyke | typical | 7/10 | 7/10 | 2795 | 99 | 3/10 | 22/35 | 290 | 25 | 82 |
| grimsdyke | typical, swears none | 5/10 | 8/10 | 2364 | 91 | 3/10 | 0/0 | 60 | 30 | 85 |
| | typical: oath share of renown in reigns that held (median) | 12% |
| grimsdyke | expert | 9/10 | 9/10 | 4102 | 114 | 8/10 | 46/55 | 860 | 55 | 90 |
| grimsdyke | expert, swears none | 10/10 | 10/10 | 3075 | 96 | 8/10 | 0/0 | 60 | 80 | 88 |
| | expert: oath share of renown in reigns that held (median) | 20% |
| kingsburh | typical | 6/10 | 8/10 | 3747 | 108 | 6/10 | 34/51 | 492 | 80 | 83 |
| kingsburh | typical, swears none | 7/10 | 9/10 | 3361 | 110 | 7/10 | 0/0 | 60 | 80 | 96 |
| | typical: oath share of renown in reigns that held (median) | 15% |
| kingsburh | expert | 9/10 | 10/10 | 4099 | 114 | 9/10 | 38/58 | 500 | 80 | 95 |
| kingsburh | expert, swears none | 10/10 | 10/10 | 4374 | 138 | 10/10 | 0/0 | 60 | 105 | 95 |
| | expert: oath share of renown in reigns that held (median) | 11% |

(The 60 in the "swears none" rows is `run.oathRenown` from promises kept at petitions.)

Swearing is worth about 200 to 1,000 renown over swearing nothing in 18 of 20 rows, and a
tenth to a fifth of the renown of a reign that held. It is also a risk, which is the point:
the reeve who swears builds what was sworn before what the wall needs, and in the hard
shires holds the hall less often (Fenwick typical 6 against 9, Kingsburh typical 6 against
7 and expert renown 4,099 against 4,374, Wyrmfell typical renown level). Gold marks are set
from the expert who swears, so a player who swears nothing will find gold out of reach in
most shires.

### Errands are worth following

| Shire | Reeve | Hall | Charter | Renown | Folk | Terror slain | Oaths kept/sworn | Oath renown | Errand renown | Favor |
|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | typical | 10/10 | 9/10 | 2087 | 64 | 4/10 | 15/18 | 205 | 220 | 87 |
| meadowham | typical, ignores errands | 10/10 | 9/10 | 2430 | 77 | 7/10 | 21/23 | 305 | 220 | 89 |
| meadowham | expert | 10/10 | 10/10 | 2789 | 87 | 5/10 | 26/27 | 390 | 220 | 86 |
| meadowham | expert, ignores errands | 10/10 | 10/10 | 2955 | 88 | 5/10 | 25/27 | 390 | 220 | 88 |
| barrowdown | typical | 9/10 | 9/10 | 2809 | 92 | 6/10 | 17/18 | 320 | 85 | 92 |
| barrowdown | typical, ignores errands | 9/10 | 8/10 | 2872 | 90 | 3/10 | 21/24 | 375 | 55 | 96 |
| barrowdown | expert | 10/10 | 10/10 | 3879 | 117 | 6/10 | 31/36 | 480 | 100 | 94 |
| barrowdown | expert, ignores errands | 10/10 | 10/10 | 3619 | 117 | 4/10 | 32/34 | 475 | 55 | 91 |
| saltmere | typical | 10/10 | 10/10 | 2498 | 74 | 10/10 | 22/25 | 395 | 60 | 90 |
| saltmere | typical, ignores errands | 10/10 | 9/10 | 2472 | 82 | 9/10 | 23/29 | 365 | 65 | 86 |
| saltmere | expert | 10/10 | 10/10 | 2876 | 86 | 10/10 | 28/30 | 440 | 50 | 80 |
| saltmere | expert, ignores errands | 10/10 | 10/10 | 2973 | 88 | 10/10 | 24/26 | 430 | 40 | 95 |
| ettinmoor | typical | 8/10 | 7/10 | 2236 | 74 | 0/10 | 21/22 | 365 | 35 | 82 |
| ettinmoor | typical, ignores errands | 10/10 | 9/10 | 2180 | 80 | 2/10 | 22/30 | 277 | 35 | 80 |
| ettinmoor | expert | 9/10 | 9/10 | 2785 | 88 | 3/10 | 32/41 | 415 | 55 | 83 |
| ettinmoor | expert, ignores errands | 10/10 | 9/10 | 2714 | 80 | 3/10 | 25/35 | 295 | 40 | 85 |
| wyrmfell | typical | 7/10 | 7/10 | 2262 | 66 | 7/10 | 14/21 | 185 | 90 | 80 |
| wyrmfell | typical, ignores errands | 6/10 | 6/10 | 2230 | 70 | 6/10 | 13/22 | 260 | 80 | 82 |
| wyrmfell | expert | 10/10 | 10/10 | 3196 | 81 | 10/10 | 26/28 | 435 | 120 | 95 |
| wyrmfell | expert, ignores errands | 10/10 | 10/10 | 3221 | 93 | 10/10 | 28/32 | 395 | 105 | 93 |
| fenwick | typical | 6/10 | 7/10 | 2298 | 66 | 3/10 | 25/30 | 440 | 105 | 86 |
| fenwick | typical, ignores errands | 3/10 | 4/10 | 2178 | 64 | 2/10 | 18/20 | 270 | 60 | 85 |
| fenwick | expert | 8/10 | 8/10 | 2931 | 86 | 7/10 | 30/38 | 355 | 105 | 81 |
| fenwick | expert, ignores errands | 9/10 | 9/10 | 2606 | 84 | 2/10 | 27/36 | 435 | 90 | 82 |
| holloway | typical | 6/10 | 8/10 | 3684 | 113 | 5/10 | 35/37 | 580 | 85 | 97 |
| holloway | typical, ignores errands | 10/10 | 10/10 | 3655 | 111 | 5/10 | 33/38 | 550 | 85 | 94 |
| holloway | expert | 10/10 | 10/10 | 4989 | 134 | 10/10 | 40/50 | 512 | 125 | 95 |
| holloway | expert, ignores errands | 10/10 | 10/10 | 4868 | 128 | 10/10 | 41/48 | 660 | 125 | 95 |
| twyford | typical | 6/10 | 8/10 | 2386 | 65 | 6/10 | 15/27 | 230 | 80 | 89 |
| twyford | typical, ignores errands | 7/10 | 9/10 | 2515 | 80 | 6/10 | 19/27 | 235 | 65 | 87 |
| twyford | expert | 10/10 | 10/10 | 3859 | 116 | 10/10 | 36/41 | 565 | 100 | 95 |
| twyford | expert, ignores errands | 10/10 | 10/10 | 3798 | 109 | 10/10 | 34/39 | 565 | 85 | 94 |
| grimsdyke | typical | 7/10 | 7/10 | 2795 | 99 | 3/10 | 22/35 | 290 | 25 | 82 |
| grimsdyke | typical, ignores errands | 4/10 | 4/10 | 2221 | 90 | 1/10 | 20/33 | 190 | 10 | 74 |
| grimsdyke | expert | 9/10 | 9/10 | 4102 | 114 | 8/10 | 46/55 | 860 | 55 | 90 |
| grimsdyke | expert, ignores errands | 7/10 | 8/10 | 3745 | 109 | 6/10 | 43/54 | 620 | 50 | 87 |
| kingsburh | typical | 6/10 | 8/10 | 3747 | 108 | 6/10 | 34/51 | 492 | 80 | 83 |
| kingsburh | typical, ignores errands | 4/10 | 7/10 | 3278 | 107 | 4/10 | 29/45 | 397 | 55 | 85 |
| kingsburh | expert | 9/10 | 10/10 | 4099 | 114 | 9/10 | 38/58 | 500 | 80 | 95 |
| kingsburh | expert, ignores errands | 10/10 | 10/10 | 4621 | 128 | 10/10 | 36/57 | 530 | 100 | 95 |

(Compare with the same shire's row in the table above.) The "ignoring" reeve still gets
the unlocks and the rewards of every errand it finishes by accident, so this measures only
the order Wuffa suggests. Following is ahead or level on hall and charter in Barrowdown,
Wyrmfell, Fenwick (hall 6 against 3), Grimsdyke (7 against 4) and Kingsburh (typical 6
against 4), and on renown in 13 of 20 rows. It is **behind** for the typical reeve in
Meadowham (renown 2,087 against 2,430), Ettinmoor and Holloway (hall 8 and 6 against 10)
and Twyford (hall 6 against 7):
a street built in Wuffa's order has more mouths sooner and less wood. Before this ticket's
changes following was far worse (Twyford typical held 0 to 5 halls of ten against 9;
Fenwick 1 against 9): see the bot and reward changes below. The claim "a reeve following
the errands does better" holds on balance, not in every shire; Meadowham is the one to
look at again with a person playing.

## What changed, and why

### Rules (two silent helps and a pool; listed under the ticket's Contract changes)

| Change | Was | Now | Why |
|---|---|---|---|
| Gleaning (`works/production.ts`, `ECON.gleanWood`) | none | +1 wood a day while the yard holds less than a woodcutter costs and no woodcutter stands | A burh that lost its last axe with an empty yard could never build again (seen in Kingsburh and the Wyrdmark). Removes the dead end; 10 days of gleaning buys one axe |
| `BUILDINGS.*.staffOrder` | farm 1, fisher 2, woodcutter 3 | woodcutter 1, farm 2, fisher 3 | Six folk, two farms and two fishers left the woodcutter unstaffed for good: no wood, no cots, no folk. Wood first |
| `FAVOR_RULES.waivedGain` (`favor/index.ts`) | none | 1 | Meadowham's unmeetable wants, above |
| `MAX_FOES` | 32 | 48 | A depth-5 land dropped two spawns with four troubles and a terror out at once |

### Content numbers

| Number | Was | Now | Why |
|---|---|---|---|
| Barrowdown charter | 40 folk, a minster, 2 longhouses | 50 folk, a minster, 4 longhouses | Six years, not five |
| Barrowdown `terrorMul` | none | hp 1.6, dmg 1.5 | The extra year's town killed the Barrow-King at will |
| Saltmere charter | 40 folk, 100 silver | 50 folk, 150 silver | Six years |
| Saltmere `terrorMul` | none | hp 1.5, dmg 1.3 | As Barrowdown; still kind (see knife edges) |
| Ettinmoor charter | 45 folk, 10 crofts, a rune stone | 55 folk, 12 crofts, a rune stone | Six years |
| Ettinmoor `terrorMul` | none | hp 1.5, dmg 1.04 | Its damage is a knife edge (below) |
| Wyrmfell charter | 35 folk, 80 silver, a lair | 45 folk, 120 silver, a lair | Six years |
| Fenwick `terrorMul` | hp 1.3 | hp 1.7, dmg 1.25 | Slope |
| Holloway charter | 45 folk, 10 crofts, both dens | 60 folk, 14 crofts, both dens | Seven years |
| Holloway `terrorMul` | hp 1.4, dmg 1.2 | hp 1.7, dmg 2 | Slope |
| Twyford charter | 50 folk, 120 silver, 2 longhouses | 45 folk, 100 silver, 10 crofts | Met 4 of 10 before with the raids taking the longhouses' minster; see "not re-checked" |
| Twyford `terrorMul` | boats 1 | hp 2.5, dmg 1.6, boats 1 | Slope: at boats 1 alone the typical reeve never lost |
| Grimsdyke charter | 45 folk, 2 rune stones, a lair | 55 folk, 2 rune stones, 2 lairs | Seven years |
| Grimsdyke `terrorMul` | hp 1.3, dmg 1.15 | hp 1.3, dmg 1.05 | 0 of 10 halls before |
| Kingsburh start | food 40, wood 40, silver 50 | food 60, wood 80, silver 80 | Four troubles from the first year |
| Kingsburh ettins `fromYear` | 1 | 2 | An ettin in the first autumn could leave the burh without an axe |
| Kingsburh charter | 55 folk, 3 longhouses, 2 lairs | 65 folk, 4 longhouses, 3 lairs | Eight years |
| Kingsburh `terrorMul` | hp 1.35 | hp 2 | Slope, and gold at 3 |
| `goldRenown` M / B / S / E / W | 1250 / 2000 / 1340 / 1440 / 1640 | 2500 / 3750 / 2700 / 2450 / 3150 | From the expert rows: longer reigns, oaths, errands and favor all score |
| `goldRenown` F / H / T / G / K | 1800 / 2900 / 1700 / 1900 / 2000 | 2700 / 4980 / 3900 / 4200 / 4300 | The same |
| `WYRD.goldBase`, `goldPerDepth` | 1800, 150 | 4200, 100 | Depth 1 expert medians 4,285; gold 5 / 1 / 1 at depths 1 / 3 / 5 |
| Errand rewards (Fenwick, Twyford) "Raise 2 fishers" | food 15 | wood 25 | The errand costs wood and two pairs of hands; bread did not pay for it |
| Tower errands (Fenwick, Twyford west and east, Kingsburh) | none | silver 25 | A tower costs 20 silver and 30 wood in the second year: the errand pays the silver back |
| "Raise a smithy", both "Raise a hunter's hide", both "Raise a warrior lodge", "Have a hero in the burh" | none | silver 15 | The same: the dear errands give silver back |
| "Raise a rune stone" | none | silver 30 | The same |
| Kingsburh "Have 4 cots standing" | wood 10 | wood 25 | The cots take the whole starting yard |

### Bots (`src/game/bots/`)

- **Oaths.** `oathOdds` judges each offer from the town's own pace (folk, crofts and kills a
  season, remembered for five seasons), wood and silver to spare, and what Yule will take;
  an offer whose kind was broken before is trusted less. Typical: the likeliest, if ≥ 60%
  (45% when Wuffa's errand is to swear). Expert: best renown × odds. What is sworn is then
  planned for ahead of the comforts.
- **Errands.** A cheap building the errand asks for is wanted as soon as wood and bread are
  coming in, there are hands for it and two cots stand; a dear one only when the hoard can
  pay and most of the wood is in the yard; plots the errand lights are used; "have 40 wood"
  makes the cots wait a few days; silver is kept for an errand that is 60% there.
- **Factions.** A hide early (the thegns' cheapest want and a first defence), alms and ale
  when they are cheap, a tower or minster for a faction sliding toward bane or within reach
  of boon; a feast for a town whose mood is sagging.
- A second and third woodcutter before more farms, and more as the street grows: wood, not
  bread, is what a long reign runs out of.

## Knife edges

The terror fights are as sharp as T20 found, sharper with seven-year towns. One step of a
multiplier moves the typical reeve by four seeds: Holloway dmg 1.9 → 2.0 (hp 2.2) took the
hall from 10 of 10 to 4; Ettinmoor dmg 1.04 → 1.08 from 10 to 6; Fenwick hp 1.6/dmg 1.2 →
1.7/1.25 from 10 to 6; Twyford hp 2.5/dmg 1.6 → 3/2 from 6 to 3. Small bot changes move
Kingsburh's typical row between 4 and 8. So the hall numbers in the late shires are good
to about two seeds, and Saltmere (10 and 10) was left kind rather than pushed over its
edge: Skarde's numbers barely touch a town with two towers.

## What a bot can't see, not verified

- Nothing here was played by a person or looked at in a browser. Whether the errands *feel*
  motivating, and whether Wuffa's order suits a first-time player in Meadowham, is not
  something these numbers show.
- The bots read `wantsNow` and the oath offers exactly; a person reads the Charter sheet.
  The favor numbers are an upper bound on what a player will keep.
- Twyford's original charter (2 longhouses) was replaced while its bot was still starving
  on the old errand rewards; it was not re-tried after the fix and may have been fair.
- The Wyrdmark was tuned only through `WYRD.goldBase` and `goldPerDepth`. Depth 3 is
  already hard for the expert (hall 5 of 10) and depth 5 no harder than depth 3 for it; the
  generator's own curve (T27) was not touched.
- Heirlooms were not in force in any reign.
