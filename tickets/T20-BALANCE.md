# T20 balance table

Every shire × 10 seeds (`s1`..`s10`) × four players, each reign played to its end by the
headless harness (`tests/sim/table.ts`). Reprint it with:

```
TABLE=1 npx vitest run tests/sim/table.probe.test.ts --reporter=verbose      # DETAIL=1 adds one line per seed
TRACE=saltmere:s3:typical npx vitest run tests/sim/trace.probe.test.ts --reporter=verbose
```

`tests/sim/playthrough.test.ts` asserts the targets below with a tolerance of one seed.

**Players.** `idle` gives no orders. `novice`, `typical` and `expert` are `reeveBot`'s
skills (`src/game/bots/skills.ts`): the novice orders every 4 s, takes the first plot that
fits and forgets wood; the typical reeve orders every 2.5 s, weighs a handful of plots and
plans for the charter; the expert orders every half second, weighs every plot, clears lairs
early and knows the double tithe in the last winter.

**Columns.** Torcs are bronze / silver / gold as the judgement would award them. "First
fall" is the earliest loss in the ten seeds (the terror arrives at 274 s).

## Targets (docs/design.md → Difficulty targets) against the tuned game

| Shire | Typical: hall stands (target) | Typical: charter met (target) | Expert: gold |
|---|---|---|---|
| Meadowham | 10 (≥ 9) | 9 (≥ 6) | 8 (target 6–8, design ≥ 7) |
| Barrowdown | 10 (about 8) | 5 (about 5) | 6 |
| Saltmere | 8 (about 7) | 5 (about 4) | 5 |
| Ettinmoor | 8 (about 6) | 5 (about 3) | 3 |
| Wyrmfell | 5 (≥ 5) | 2 (≥ 2) | 2 (target 2–4) |

All met. Where the game is off the "one seed fewer per shire" slope it is on the kind side:
Barrowdown's hall never falls to a typical reeve (the Barrow-King walks slowly and the fyrd
holds him), and Ettinmoor is kinder than its slot (8 and 5 against 6 and 3). Both are the
terror's numbers; a harder Grum-and-Grim flips Ettinmoor from 8–10 of 10 to 0–2 of 10
within two points of damage (see "Knife edges"), so it was left on the kind side.
An idle reeve loses every shire, and never before the terror: the earliest fall is 285 s.

## After tuning

| Shire | Player | Hall stands | Charter met | Torcs B/S/G | Median renown | Median folk | Terror slain | Bldgs lost (med) | Common loss | First fall |
|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | idle | 0/10 | 0/10 | 0/0/0 | 15 | 0 | 0/10 | 0 | abandoned | 291 s |
| meadowham | novice | 10/10 | 0/10 | 10/0/0 | 170 | 12 | 0/10 | 0 | - | - |
| meadowham | typical | 10/10 | 9/10 | 1/5/4 | 1224 | 52 | 6/10 | 0 | - | - |
| meadowham | expert | 10/10 | 10/10 | 0/2/8 | 1292 | 63 | 2/10 | 0 | - | - |
| barrowdown | idle | 0/10 | 0/10 | 0/0/0 | 40 | 2 | 0/10 | 1 | hallBurned | 294 s |
| barrowdown | novice | 9/10 | 0/10 | 9/0/0 | 197 | 16 | 1/10 | 0 | hallBurned | 299 s |
| barrowdown | typical | 10/10 | 5/10 | 5/5/0 | 1363 | 54 | 2/10 | 0 | - | - |
| barrowdown | expert | 10/10 | 10/10 | 0/4/6 | 2037 | 80 | 8/10 | 0 | - | - |
| saltmere | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 1 | hallBurned | 285 s |
| saltmere | novice | 0/10 | 0/10 | 0/0/0 | 243 | 22 | 0/10 | 9 | hallBurned | 288 s |
| saltmere | typical | 8/10 | 5/10 | 4/4/0 | 917 | 45 | 5/10 | 11 | hallBurned | 295 s |
| saltmere | expert | 10/10 | 9/10 | 1/4/5 | 1345 | 54 | 9/10 | 4 | - | - |
| ettinmoor | idle | 0/10 | 0/10 | 0/0/0 | 35 | 2 | 0/10 | 1 | hallBurned | 289 s |
| ettinmoor | novice | 0/10 | 0/10 | 0/0/0 | 101 | 8 | 0/10 | 4 | hallBurned | 291 s |
| ettinmoor | typical | 8/10 | 5/10 | 3/4/1 | 1195 | 54 | 2/10 | 6 | hallBurned | 300 s |
| ettinmoor | expert | 10/10 | 8/10 | 2/5/3 | 1430 | 58 | 1/10 | 6 | - | - |
| wyrmfell | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 1 | hallBurned | 289 s |
| wyrmfell | novice | 0/10 | 0/10 | 0/0/0 | 182 | 18 | 0/10 | 7 | hallBurned | 294 s |
| wyrmfell | typical | 5/10 | 2/10 | 4/1/0 | 777 | 38 | 2/10 | 8 | hallBurned | 295 s |
| wyrmfell | expert | 8/10 | 9/10 | 0/6/2 | 1533 | 57 | 8/10 | 2 | hallBurned | 296 s |

## Before tuning

The final bots against the content and rules as wave 3 left them (`main` at 69f7c44).
Nothing ever lost a hall to a terror (it arrived 13 s before Yule), the idle reeve lost
Ettinmoor at 109 s to the first ettin, charters were either trivial (Meadowham: 20 folk)
or out of reach (Wyrmfell: 300 silver), and gold was all or nothing.

| Shire | Player | Hall stands | Charter met | Torcs B/S/G | Median renown | Median folk | Terror slain | Bldgs lost (med) | Common loss | First fall |
|---|---|---|---|---|---|---|---|---|---|---|
| meadowham | idle | 10/10 | 0/10 | 10/0/0 | 25 | 1 | 0/10 | 0 | - | - |
| meadowham | novice | 10/10 | 1/10 | 9/1/0 | 160 | 12 | 0/10 | 0 | - | - |
| meadowham | typical | 10/10 | 10/10 | 0/0/10 | 1297 | 53 | 7/10 | 0 | - | - |
| meadowham | expert | 10/10 | 10/10 | 0/0/10 | 1668 | 67 | 8/10 | 0 | - | - |
| barrowdown | idle | 10/10 | 0/10 | 10/0/0 | 40 | 2 | 0/10 | 0 | - | - |
| barrowdown | novice | 10/10 | 0/10 | 10/0/0 | 240 | 20 | 0/10 | 0 | - | - |
| barrowdown | typical | 10/10 | 7/10 | 3/0/7 | 1477 | 62 | 0/10 | 0 | - | - |
| barrowdown | expert | 10/10 | 10/10 | 0/0/10 | 2043 | 86 | 0/10 | 0 | - | - |
| saltmere | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 1 | hallBurned | 269 s |
| saltmere | novice | 6/10 | 0/10 | 6/0/0 | 260 | 24 | 0/10 | 13 | hallBurned | 219 s |
| saltmere | typical | 10/10 | 0/10 | 10/0/0 | 920 | 50 | 4/10 | 13 | - | - |
| saltmere | expert | 10/10 | 1/10 | 9/0/1 | 1074 | 50 | 4/10 | 9 | - | - |
| ettinmoor | idle | 0/10 | 0/10 | 0/0/0 | 35 | 2 | 0/10 | 1 | hallBurned | 109 s |
| ettinmoor | novice | 2/10 | 0/10 | 2/0/0 | 99 | 8 | 0/10 | 5 | hallBurned | 233 s |
| ettinmoor | typical | 10/10 | 0/10 | 10/0/0 | 874 | 48 | 0/10 | 8 | - | - |
| ettinmoor | expert | 10/10 | 0/10 | 10/0/0 | 1064 | 54 | 0/10 | 8 | - | - |
| wyrmfell | idle | 0/10 | 0/10 | 0/0/0 | 20 | 2 | 0/10 | 1 | hallBurned | 270 s |
| wyrmfell | novice | 0/10 | 0/10 | 0/0/0 | 60 | 6 | 0/10 | 1 | hallBurned | 216 s |
| wyrmfell | typical | 10/10 | 0/10 | 10/0/0 | 678 | 42 | 0/10 | 11 | - | - |
| wyrmfell | expert | 10/10 | 0/10 | 10/0/0 | 760 | 47 | 0/10 | 10 | - | - |

## What changed, and why

**Rules (small code changes, listed in the ticket's Contract changes).**
- The terror arrives on day 4 of the last autumn (`TERROR_RULES.season`, `.day`): 26 s of
  fight instead of 13, the day after the last petition.
- An ordinary ettin never targets the hall; with nothing else standing it goes home.
  Raiders' blows on the hall count 0.4 (`raider.hallDmgMul`). So nothing but a terror
  takes the hall from an idle reeve.
- A wolf pack spreads over the work buildings; foes stand in front of what they attack.
- Greyback harries `stops` (1) buildings and then goes for the hall (before, a big town
  kept him busy until Yule). Hrimfang perches on the hall first and every second perch.
- Skarde's crew wreck but carry no silver off (they never leave, so it was never coming back).
- While the fyrd is out, watchtowers and the smithy stay staffed, and houses neither rise
  nor fall (before, calling the fyrd against the terror silenced your towers and cost every
  longhouse its level: 20 s without ale is more than `downgradeDays`).
- A perched Hrimfang can bite the huscarl hitting him (reach bug).

**Content (`src/content`).**
| What | Was | Is | Why |
|---|---|---|---|
| Charters | M 20 folk, 3 crofts · B 28 folk, minster, 2 longhouses · S 30 folk, 150 silver, 2 heroes · E 30 folk, 4 longhouses, rune stone · W 40 folk, 300 silver, lair | M 40 folk, 8 crofts · B 40 folk, minster, 2 longhouses · S 40 folk, 100 silver · E 45 folk, 10 crofts, rune stone · W 35 folk, 80 silver, lair | The economy carries 50–80 folk in five years; the old folk goals were met by year 3. Goals that the last fight routinely destroys (living heroes, towers) were dropped: the charter is judged at Yule, 26 s into the terror. |
| `goldRenown` | 700 / 900 / 1050 / 1200 / 1400 | 1250 / 2000 / 1340 / 1440 / 1640 | Set from the expert bot's renown per shire; no longer rising, because Barrowdown's longhouses are worth far more renown than any other shire offers. |
| Greyback | 150 hp, 8 dmg | 450 hp, 10 dmg | Three hunters and the fyrd killed him in seconds. |
| Barrow-King | 220 hp, 10 dmg, speed 14 | 300 hp, 18 dmg, speed 20 | He did not reach the hall before Yule. |
| Skarde | 12 dmg, 3 boats × 4 | 15 dmg, 2 boats × 3 | Twelve relentless raiders burned every town; six is a fight. Banner line now "Two ships". |
| Grum-and-Grim | 450 hp, 25 dmg / 1.5 s, speed 12 | 420 hp, 38 dmg / 1.2 s, speed 21 | Could not cross the map in time. |
| Hrimfang | 500 hp, speed 40, perch 6 s, air 5 s, breath 12/s, hall every 3rd perch | 340 hp, speed 60, perch 5 s, air 3 s, breath 20/s, hall first and every 2nd | Two hall perches (200 damage) now fit before Yule: kill him in 25 s or lose. |
| Ettin | 120 hp, spring and autumn | 100 hp, autumn only | Eight ettins a reign each took the dearest building; four still hurt. |
| Raider loot | 15 | 8 | A raid took more silver than a year's tithe. |
| Fyrd | up to 8, 3 dmg | up to 6, 2 dmg | Free and it out-fought three heroes; now it buys time. |
| Tower | 4 dmg | 5 dmg | One tower could not kill one raider before it was wrecked. |
| Start stores | Saltmere 20 silver · Wyrmfell 30 wood, 40 silver | Saltmere 40 silver · Wyrmfell 40 wood, 50 silver | Room for one defence building before the first raid. |
| Wyrmfell raiders | +1 a year | +1 every two years | With wolves and wights too, the town never got past 15 folk. |

## Where a bot can't see what a person can

- **Rune stones on Ettinmoor.** An ettin smashes the dearest building, which is the rune
  stone the charter asks for; the bot was taught to buy it after the last ettin (230 s) and
  to set it away from the cave. A person learns this by losing one. Evidence: before that
  rule the expert had 150–380 silver and 0/10 charters.
- **The fyrd in the last year.** The bot saves it for the terror from year 5. A person will
  spend it on the summer raid once and remember.
- **Placement.** The typical bot looks at 6 random plots (14 for buildings with a reach).
  A person looks at the map; real players may well beat "typical" on crofts and wells.
- **The bots never raze, never post a bounty on a foe, and never use the feast for
  growth.** Tuned without them.

## Knife edges (for whoever tunes next)

- **Grum-and-Grim**: 36 dmg / speed 20 → typical 10/10 halls; 40 / 22 → 2/10. He is at 38 / 21.
- **Hrimfang**: the hall falls on his second hall perch if he lives; outcomes turn on
  whether about 15 damage a second can be brought to bear. 340 hp gives typical 5/10.
- **Gold marks** sit inside a narrow band of expert renown (Meadowham experts score
  1,220–1,530); the terror's 200 renown decides most golds. Retune `goldRenown` after any
  economy change.
- The expert bot kills Greyback less often than the typical bot (2 against 6 of 10): its
  bigger town keeps him further from the hunters. Not chased down.
