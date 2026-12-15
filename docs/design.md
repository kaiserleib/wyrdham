# Game Design — Wyrdham

Wyrdham is a one-screen city builder for phones, developed in the browser. You are the reeve of a new burh in a fantasy Anglo-Saxon England. You tap a plot and pick what to raise; the folk do the rest. It takes nearness from the grid builders (SimCity), self-improving houses from Caesar, a moot of factions and decrees from Tropico, and heroes steered only by bounties from Majesty. `docs/brief.md` tells the story; this document gives the rules.

**Numbers live in `src/content/`.** Every number named here in `code style` is a field in a content table (`economy.ts`, `buildings.ts`, `foes.ts`, `heroes.ts`, `moot.ts`, `heirlooms.ts`, `shires.ts`). The tables are the source of truth; a balance pass edits only them. Where this document quotes a value, it is the starting value.

**Design pillars**
1. **One thumb, two taps and a confirm.** Tap a plot, tap a big button, tap RAISE. Nothing needs a hold, a drag or a second finger, and no menu opens another menu.
2. **Placement is the whole skill.** Everything works by nearness in plots, and every reach is a square the player can see before committing.
3. **The folk run themselves.** The player never assigns a worker, upgrades a house or orders a hero. They shape the burh and it reacts.
4. **The clock stops when you think.** Any open sheet stops time. Pressure comes from the calendar, not from the fingers.
5. **Cartoon, not chronicle.** Fat thatch, big heads, dry one-liners. The Old English is flavour, never homework.

---

## Controls

| Platform | Input | Behavior |
|---|---|---|
| Mobile | Tap a plot | Selects it (a bouncing cursor) and opens the sheet for what is there: the **build drawer** on empty meadow, the **building card** on a building, the **bounty card** on a lair. Tapping a foe or a hero within 10 px selects that instead (foe → bounty card, hero → hero card). |
| Mobile | Tap outside a sheet, or its ✕ | Closes it and clears the selection. |
| Mobile | Bottom bar | Three buttons: **DOOMS**, **SPEED** (1× / 2×), **CHARTER**. |
| Mobile | Pause button | Top-right corner, inside the safe area, 44 px tap target. Auto-pause on app background. |
| Desktop | Mouse | Click is tap. |
| Desktop | Arrows / WASD | Move the plot cursor (or the highlighted button inside a sheet). |
| Desktop | Enter / Space | Select the plot / press the highlighted button. |
| Desktop | 1–9, 0 | Pick the nth button of the open sheet. |
| Desktop | Esc / P | Close the open sheet; with none open, pause. |
| Desktop | D, C, F | Dooms, Charter, speed toggle. |

There is no stick. The scaffold's floating stick is switched off in a reign.

## The run

A run is one **reign** in one shire.

1. The player picks a shire on the shire map. The reign starts in spring of year 1 with the shire's `start` stores and folk, the mead hall on the map, and the charter shown once (the Charter sheet opens by itself; closing it starts the clock).
2. The clock runs `CAL.years` (5) years of four seasons of `CAL.daysPerSeason` (15) days of `CAL.daySeconds` (1 s): **300 seconds**. It stops while any sheet is open and while a petition waits; SPEED doubles it. Target session: 6 to 9 minutes of real time.
3. On day `TERROR_RULES.day` (4) of the last autumn (`TERROR_RULES.season`), 274 seconds in, the shire's **terror** arrives: the day after the last petition, with 26 seconds of the reign left to fight it in.
4. The reign ends at the last Yule (`run.time` = 300) with the hall standing: **victory**, cause `yule`. It ends early in **defeat** if the hall is destroyed (`hallBurned`) or the folk count reaches 0 (`abandoned`; only possible when the hall's silent floor is off, see Folk).
5. The king's judgement (results) shows the charter goals, renown and the torc earned. Renown and the torc are saved; a defeat saves renown but no torc.

### Death and damage
There are no lives. The hall has `BUILDINGS.hall.hp` (200). Buildings mend `ECON.repairPerSec` hp per second once unhurt for `ECON.repairAfter` seconds. A destroyed building is gone and its plot is free; nothing is refunded. Under `world.god` the hall takes no damage and folk never leave.

## Playfield

240 × 400 logical px, portrait.

| Band | y | Holds |
|---|---|---|
| Top bar | 0..30 | Row 1 (y 3): food, wood, silver, folk as icon + number, and the pause button at the right. Row 2 (y 17): year and season with a 60 px progress bar for the season, the mood face and a 40 px mood bar. |
| Map | 30..318 | 10 × 12 plots of 24 px (`MAP_*`, `TILE` in `sim/types.ts`). Fixed; no camera. |
| Chronicle strip | 318..334 | The latest chronicle line, one row of text, fading after 6 s. |
| Bottom bar | 334..400 | Three buttons, each 74 × 52 at x 4, 83, 162, y 342. |

**Sheets** slide up from the bottom over the bottom bar and the lower map, 180 ms. A sheet is at most 210 px tall (top edge at y ≥ 190). If the selected plot would be hidden, the whole map slides up just enough to put that plot's row 12 px above the sheet (see tech-stack → "The map slide"). On tall phones the extra height becomes plain vellum bands above and below; nothing interactive goes there.

**Terrain.** `meadow` can be built on. `forest`, `water` and `rock` can't; they are what woodcutters, fishers and farms want nearby. A lair sits on a plot and blocks it.

## Core mechanics

### Raising and razing
- Tap an empty meadow plot → build drawer: every kind in the shire's `buildings`, in `BUILDABLE` order, three columns of 76 × 30 buttons (icon, name, cost). A kind is dimmed when `canBuild` (`sim/queries.ts`) says no; the reason shows on its card ("Needs water beside it", "Not enough wood").
- Tap a kind → its card fills the top of the sheet: name, cost, the two `desc` lines, and a 72 × 34 **RAISE** button. The map draws the kind's reach as a tinted square around the plot and rings every building the reach would touch (`view.preview`). For a farm the water plots that count are ringed; for a woodcutter, the forest plots.
- RAISE issues `{ type: 'build' }`, closes the sheet. The cost is taken at once. The plot is a construction site for `BUILD_SECONDS` (3 s), then the building is finished (`buildingFinished`).
- Tap a building → building card: name (house level name for houses), a status line (see each kind), hp bar if hurt, and **RAZE** (not on the hall). RAZE asks once ("RAZE?" → the button turns red; a second tap confirms), gives back `ECON.razeRefund` (half) of the wood cost, rounded down, and frees the plot.

### The economy (`works` and `folk` modules; all on `dayPassed`)
**Staffing.** Each day `works` hands out the folk to finished, unscared buildings with `workers > 0`, in ascending `staffOrder` then oldest first, until folk run out. `Building.staff` is what each got; `town.jobs` and `town.working` are the totals. During the fyrd (`moot.fyrdT > 0`) every staff is 0, except in buildings that keep watch (`BuildingDef.keepsWatch`: the watchtower and the smithy). A building produces in proportion `staff / workers`.

**Production per day at full staff**

| Kind | Makes |
|---|---|
| Farm | `ECON.farmFood` (0.8) food × `farmSeasonMul[season]` (0 in winter) × `farmWaterMul` (1.5) if any of its 8 neighbours is water × the ceorls' boon/bane |
| Fisher's Hut | `fisherFood` (0.5) food, × `fisherWinterMul` (0.5) in winter, × the ceorls' boon/bane |
| Woodcutter | `woodPerForest` (0.25) wood per forest plot among its 8 neighbours, up to `woodForestCap` (4) |
| Alehouse | brews away `aleFood` (0.1) food; if there is no food it does not count as working that day |
| Market | `marketSilver` (0.2) silver |

Fractions accumulate in `Building.carry`; whole units go to the store. Stores have no cap and never go below 0.

**Eating and hearths.** Each day the folk eat `eatPerFolk` (0.1) food each. If the store can't cover it, it goes to 0 and `town.hungry` is true that day. In winter each finished house burns `hearthPerHouse` (0.1) wood per day and the hall `hearthHall` (0.2); if the store can't cover it, `town.cold` is true.

**Tithe.** On the first day of every season each finished, unhaunted house pays `ECON.tithe[level-1]` (1 / 2 / 4) silver, doubled (`marketTitheMul`) if a working market covers it, times the monks' boon and the King's Writ. One `tithePaid` with the total.

**Mood.** Each day `moodTarget` = `FOLK.moodBase` (50) + fed (+10) or hungry (−30) + homeless share × −20 + (share of houses covered by a working alehouse) × 10 + (share covered by a working minster) × 10 + 5 per rune stone (max 2) + cold (−15) − fear + the sum of `town.mods` + (average favor − 50) / 5, clamped 0..100. `mood` moves `moodStep` (2) per day toward it. Fear fades `fearFade` per day. Mods count down at each season change.

**Folk.** `beds` = `HOUSES.hallBeds` (6) + beds of finished houses. While mood ≥ `arriveMood` (50) and folk < beds, one newcomer every `arriveDays` (3) days (every `eagerDays` (2) at mood ≥ 75). While mood < `leaveMood` (25), one leaves every `leaveDays` (4); while hungry, one more every `starveDays` (5). Folk never fall below `FOLK.floor` (2) while the hall stands. **Silent help:** the first time food is 0 on a winter day in year ≤ `almsLastYear` (2), `almsFood` (30) arrives (`almsArrived`, chronicle: "A cart of grain from the abbey. No note."), once per reign.

### Houses
The player builds only the cot. Each day every finished house checks the needs of the *next* level and of its *current* level:

| Level | Name | Beds | Needs |
|---|---|---|---|
| 1 | Cot | 2 | — |
| 2 | Croft | 4 | the town is not hungry, and a well within its reach (2 plots) |
| 3 | Longhouse | 6 | the croft's needs, and a working alehouse within its reach (3) and a working minster within its reach (3, +1 with the Bell). Reaches come from `BUILDINGS[kind].range` through `rangeOf` |

`okDays` counts consecutive days the next level's needs hold; at `upgradeDays` (5) the house goes up one level (`houseChanged`, max hp and hp rise to the level's). `badDays` counts consecutive days the current level's needs fail; at `downgradeDays` (8) it drops one level. A haunted house (`hauntT > 0`) fails every need. The well needs no workers. While the fyrd is out the counts stand still: a house neither betters itself nor slides back.

### The moot
**Factions.** Ceorls, Thegns, Monks: `town.favor`, 0..100, start 50. They move only through petitions, promises and dooms. At ≥ `FAVOR.boon` (70) / ≤ `FAVOR.bane` (25):

| Faction | Boon | Bane |
|---|---|---|
| Ceorls | farms and fishers × 1.2 | × 0.8 |
| Thegns | hero and fyrd damage × 1.2 | heroes ask double for a bounty |
| Monks | tithe × 1.25 | minsters no longer turn wights |

**Petitions.** On day `MOOT_RULES.day` (3) of each autumn from year `fromYear` (2): one petition not yet asked this reign, chosen by `world.rng` among those whose own `fromYear` has come, preferring a faction that has not spoken yet this reign. `moot.pending` is set, the clock stops, the petition sheet opens. Option 0 is the yes, option 1 the no. The answer (`{ type: 'petition', choice }`) applies the option's `Effect` and, if it has a `promise`, adds it to `moot.promises`. Promises are judged when their seasons run out (at a season change): `needMet` → `kept` effect, else `broken` (`promiseJudged`, a chronicle line). Headless only: unanswered for `autoAnswerSeconds`, option 1 is taken.

**An `Effect`** adds to stores (never below 0), adds a mood mod (`mood` for `moodSeasons`, default 4), and moves favor (clamped 0..100).

**Dooms** (`{ type: 'doom', id }`; `canDoom`): cost taken, `effect` applied, cooldown set in seasons.

| Doom | Does |
|---|---|
| Feast | 30 food → +15 mood for 2 seasons (mood mod `feast`) |
| Call the Fyrd | for `fyrdSeconds` (20) no building is staffed; `min(fyrdMax (6), floor(folk / fyrdPerFolk))` fyrdmen appear at the hall and fight like heroes, then vanish |
| Pay the Geld | 40 silver + 10 per year so far → every ordinary raider on the map flees at once without loot. Not Skarde or his crew |
| Double Tithe | `titheTimes` (2) ordinary tithes of silver now; −15 mood for 4 seasons (mood mod `double_tithe`) |

### Heroes (`heroes` module)
A finished **Warrior Lodge** brings a huscarl and a **Hunter's Hide** a hunter after `arriveSeconds` (4); if the hero dies, a new one with a new name comes after `replaceSeconds` (30). Names come from `HERO_NAMES` without repeats in a reign. Razing or losing the building sends its hero away. Stats: `HEROES`. Levels 1–3 at `levelXp` (3, 9) xp; each level above 1 adds `levelMul` (30%) to max hp and damage and heals to full (`heroLeveled`). At level 3 a hero gains a byname ("Hild the Bold"). Damage is also × `smithyMul` with a working smithy and × the thegns' boon. The Old Sword: the first hero of the reign arrives at level 2.

Behaviour, one state at a time:
- **idle**: ambles between its home and the hall at half speed, heals `healIdle` per second.
- **defend**: if any foe is within `defendPlots` (4) plots of any building, go for the nearest one. Huscarls close to melee; hunters stop at 80% of their reach and shoot (`shot` event, instant damage). Fyrd behave as huscarls.
- **bounty**: if there is a bounty whose silver ≥ `heroPrice(level)` and nothing to defend against, go for its target (a lair is attacked like a foe; reach it and hit it). On the kill or the clearing, the hero who struck last is paid (`bountyPaid`; the silver is simply gone) and the bounty is removed.
- **rest**: below `retreatAt` (30%) hp, go home and heal `healHome` per second until `rested` (90%).

**Bounties.** `{ type: 'bounty', target, targetId }` moves `bountyStep` (20) silver from the hoard onto that target (adding to an existing bounty; at most `maxBounties` (4) targets). If the target dies or leaves by other means, the silver returns to the hoard.

**Towers.** A working watchtower hits the nearest foe within its range every `TOWER.every` (1 s) for `TOWER.dmg` (5) × smithy (`shot`, `damageFoe(…, 0)`).

## Entities

### Buildings
`src/content/buildings.ts` is the roster: name, cost, hp, workers, range, staff order, card text. Summary:

| Kind | Cost (wood / silver) | Workers | Reach | Effect |
|---|---|---|---|---|
| Mead Hall | given | 0 | — | 6 beds; 2×2 plots; the thing to protect |
| Cot | 10 / 0 | 0 | — | house |
| Farm | 15 / 0 | 2 | — | food |
| Fisher's Hut | 15 / 0 | 1 | — | food; beside water (orthogonal) |
| Woodcutter | 10 / 0 | 1 | — | wood; beside forest (8 neighbours) |
| Well | 10 / 10 | 0 | 2 | crofts |
| Alehouse | 25 / 15 | 1 | 3 | mood, longhouses |
| Market | 30 / 20 | 1 | 2 | double tithe, silver |
| Minster | 50 / 60 | 1 | 3 | mood, longhouses, turns wights |
| Smithy | 30 / 30 | 1 | — | damage × 1.25 |
| Watchtower | 30 / 20 | 1 | 3 | arrows |
| Warrior Lodge | 40 / 50 | 0 | — | a huscarl |
| Hunter's Hide | 25 / 30 | 0 | — | a hunter |
| Rune Stone | 0 / 100 | 0 | — | +5 mood (max 2 count), renown |

### Foes (`foes` module; stats in `FOES`, behaviour numbers in `FOE_RULES`)
All foes walk in straight lines over any terrain at their speed (no pathfinding; water and rock don't stop monsters, and it reads fine at this scale). A foe at a building stands just below its plot, so it is drawn in front of it. Only a terror can bring the hall down in practice: ettins leave it alone and raiders mostly rob it. A foe that comes within `aggroPx` of a hero, or is hit by one in melee, fights that hero until one is dead or the hero leaves. Each time a foe does its harm it adds its `fear` and emits `foeStruck`.

| Foe | Comes from | Wants | Harm | Leaves |
|---|---|---|---|---|
| Wolf | the den (a cleared den sends none) | the nearest working farm, fisher or woodcutter that no other wolf is at or heading for (a pack spreads out; with too few, they share) | stands on it `harrySeconds` (5): steals `steal` (5) food and scares its workers off for `scareSeconds` (10); then the next | when the season ends, back to the den |
| Barrow-wight | the barrow | the nearest house not within `wardRange` (3) of a working minster (monks' bane: any house) | haunts `hauntSeconds` (8): the house is haunted for `hauntedFor` (20 s) | after one haunting, back to the barrow; with no house to reach it waits at the barrow and fades after 10 s |
| Sea-wolf (raider) | a landing plot, in a boat (the party appears there together) | the nearest building | attacks it (its `dmg` per blow; blows on the hall count `hallDmgMul`, 0.4); on wrecking it, or after 6 s at the hall or a market, takes `loot` (8) silver and heads back | after its loot, after `ashoreSeconds` (25), or once half the party is dead; `foeFled` |
| Ettin | the cave | the costliest building (wood + silver). Never the hall: with nothing else standing it waits `waitSeconds` (4) and goes home | smashes it | after `wrecks` (1) buildings |

**Lairs** (`LAIRS`): den, barrow, cave. Each has hp, can only be hurt by heroes on a bounty, and once cleared sends nothing more (`lairCleared`, +renown). Raiders have no lair.

**The director** (`director` module) reads the shire's `threats`: for each rule, while `cal.year ≥ fromYear` and the season is listed, a party comes every `every` seconds (the first `every / 2` into the season), of size `min(max, party + perYear × (year − fromYear))`. No ordinary parties are sent once the terror has arrived.

### Terrors (`terrors` module; `TERROR_RULES`)
One per shire (`ShireDef.terror`), arriving on day 4 of the last autumn with `terrorArrived`, a banner, the battle song and a horn. A terror never flees and can't be bought off. If it dies: `terrorSlain`, renown, and whoever struck last gets the xp. The reign still ends at Yule. They are tuned so that an undefended hall falls to each of them before Yule, a burh with two heroes, a tower or two and a smithy usually holds, and a well-defended one can kill it.

| Terror | Shire | Does |
|---|---|---|
| **Greyback** | Meadowham | A giant wolf from the den (from the forest edge if it was cleared) with a pack of `pack` (6) wolves. He harries `stops` (1) building on his way, then goes for the hall; every `folkEvery` (6) s he spends beside a building or the hall, one of the folk is taken (`folkLeft`, cause `slain`). At the hall he attacks it. |
| **The Barrow-King** | Barrowdown | Rises from the barrow (or the map's top edge if cleared). Walks to the hall and attacks it. No minster turns him. Every `summonEvery` (6) s a wight rises beside him. |
| **Skarde Redsail** | Saltmere | Lands with `boats` (2) boats of `perBoat` (3) raiders, one after another 4 s apart. His crew behave as raiders but don't leave, and carry no silver off. Skarde walks to the hall and attacks it. The Geld does nothing. |
| **Grum-and-Grim** | Ettinmoor | A two-headed ettin from the cave (or the rock edge). Walks straight to the hall, smashing any building in his way (a building whose plot he enters is attacked until it falls). |
| **Hrimfang** | Wyrmfell | A frost-wyrm. `air`: flies in from off the map to above a building (the costliest standing), then lands on it for `perchSeconds` (5), breathing `breathPerSec` (20) damage per second into it (`shot` kind `frost`), then takes off for `airSeconds` (3) and picks again; the hall is his first perch and every `hallEvery` (2nd) after, the costliest other building between. In the air only hunters and towers can hurt it; perched, anyone can. Its shadow is drawn while it flies. |

## Levels / content roster

Five shires (`src/content/shires.ts`): a hand-made 10 × 12 map, starting stores, the buildings on offer, a charter of two or three goals, the threat rules, the terror and the gold renown mark.

| # | Shire | Land | Buildings on offer | Charter | Trouble | Terror |
|---|---|---|---|---|---|---|
| 1 | Meadowham | river down the middle-right, forest NW, a den | cot, farm, fisher, woodcutter, well, alehouse, market, hide | 40 folk; 8 crofts | wolves in winter | Greyback |
| 2 | Barrowdown | chalk downs, little water (one pond), a barrow mid-map, forest belt | + minster, lodge, rune stone | 40 folk; a minster; 2 longhouses | wolves; wights from year 2, autumn and winter | The Barrow-King |
| 3 | Saltmere | sea along the south and a river mouth, two landings | + tower, smithy | 40 folk; 100 silver | raiders in summer from year 2; wolves | Skarde Redsail |
| 4 | Ettinmoor | much rock, a cave, only a small wood, a tarn | all | 45 folk; 10 crofts; a rune stone | ettins in autumn from year 2; wights | Grum-and-Grim |
| 5 | Wyrmfell | a bit of everything; den, barrow and one landing | all | 35 folk; 80 silver; a lair cleared | wolves, wights, raiders | Hrimfang |

**Difficulty targets** (checked by the integration ticket's bots): the typical bot finishes Meadowham with the hall standing in ≥ 9 of 10 seeds and meets its charter in ≥ 6; each later shire loses about one seed in ten more (Wyrmfell: hall standing ≥ 5 of 10, charter ≥ 2). The expert bot earns gold on Meadowham in ≥ 7 of 10. An idle player always loses folk but never the hall before the terror, and always loses the reign to it. `tests/sim/playthrough.test.ts` checks all of this with a tolerance of one seed, and `tickets/T20-BALANCE.md` holds the table. The charter is judged at Yule, 26 seconds into the terror's attack, so goals are things a fight doesn't usually take away (folk, houses, the hoard, a lair cleared), not living heroes. `goldRenown` is set per shire from what the expert bot earns there; it does not rise from shire to shire (Barrowdown's longhouses are worth the most).

## Scoring

**Renown** (`RENOWN`; `run.score`, recounted daily and at the end): 10 per folk + 10 per croft + 25 per longhouse + 0.5 per silver in the hoard + 150 per charter goal met + 200 if the terror was slain + 20 per hero level above 1 (living heroes) + 50 per lair cleared + 50 per faction at its boon + 40 per rune stone.

**Torcs.** Bronze: the hall stands at the last Yule. Silver: and every charter goal is met at that moment. Gold: and renown ≥ the shire's `goldRenown`. Torc points: 1 / 2 / 3.

## Meta progression

The save holds: per shire, the best torc (0–3) and best renown; the hall of records (up to 30 entries: hero name with byname, kind, shire, kills, year reached level 3); reigns played; settings; which hints have been seen. A bronze torc in a shire opens the next. **Heirlooms** (`HEIRLOOMS`) unlock at total torc points 2, 4, 7, 10, 13 and are always in force once unlocked:

| Heirloom | Gift |
|---|---|
| Seed-corn | +30 starting food |
| The Old Sword | the first hero of a reign arrives at level 2 |
| Saint Wynn's Bell | minsters reach one plot further |
| The King's Writ | tithes × 1.2 |
| Wayland's Anvil | the smithy gives × 1.5 instead of × 1.25 |

RESET PROGRESS erases torcs, renown, records and hints; settings stay.

## Menus and flow

Boot → **Title** (logo, PLAY, HEIRLOOMS, RECORDS, SETTINGS) → **Shire map** (five banners in a column, each 216 × 56: name, blurb, best torc, best renown; locked ones greyed with "Earn a torc in <previous>") → **Reign** (GameScene) → Pause / Settings overlays → **Judgement** (ResultsOverlay: shire, "THE HALL STANDS" or how it fell, each charter goal ticked or crossed, renown counting up, the torc, a line from the king, any heirloom just unlocked; buttons RULE AGAIN, SHIRES).

**Heirlooms** and **Records** are simple list screens with a BACK button.

In a reign, the sheets (all flat, one at a time): build drawer, building card, hero card (name, level, kills, hp bar, state), bounty card (target name, hp, silver posted, **POST 20 SILVER**), Dooms (four 216 × 40 rows: name, cost, cooldown, two lines; tap = proclaim), Charter (goals with ticks, renown so far, the three favor bars with boon/bane marks, promises outstanding), Petition (speaker, faction badge, text, two 100 × 40 buttons; can't be dismissed).

**Counsel (hints).** Old Wuffa, the steward, speaks through the chronicle strip in Meadowham until each hint has been seen once (saved): "Tap a patch of meadow." → "Folk need beds. Raise a cot." → "Farms beside the river grow more." → "Winter eats wood and food. Stock up." (first autumn) → "A well turns cots into crofts." (first time 3 cots stand) → "Tap the den to put silver on it." (first hero arrives). A hint shows when its condition first holds and no sheet is open.

**Chronicle.** One-line events on the strip: season changes ("Winter, year 2."), arrivals of threats ("Wolves at the forest edge!"), house changes, heroes' deeds ("Hild slew an ettin."), tithes ("Tithe: 14 silver."), promises, alms. Tone picks the colour: good gold, bad madder red, plain ink.

## Audio

Lyre and hand-drum in D Dorian on the scaffold's four channels (two pulses, triangle, noise).

| Song id | Mood | Tempo | Plays |
|---|---|---|---|
| `theme` | title; a slow statement of the main tune | 80 bpm | title, shire map, judgement |
| `hearth` | building; lilting 6/8 | 96 bpm | spring to autumn |
| `frost` | sparse, the same tune in the triangle with long rests | 72 bpm | winter |
| `fray` | driving drum, pulse ostinato | 132 bpm | while any raider, ettin or terror is on the map |

The music follows `seasonChanged`, `foeSpawned`, `foeDied`/`foeFled` and `terrorArrived` (the sheets/juice ticket wires it).

| Sfx id | When |
|---|---|
| `ui_move`, `ui_confirm`, `ui_back` | menus (in the scaffold) |
| `tap_plot` | a plot is selected |
| `sheet_open`, `sheet_close` | a sheet slides |
| `build_place` | RAISE (two wooden knocks) |
| `build_done` | construction finishes |
| `raze` | a building is razed |
| `reject` | a command was rejected; a dimmed doom was tapped |
| `house_up`, `house_down` | a house changes level (warm chord / falling third) |
| `coins` | tithe, bounty posted or paid |
| `folk_arrive`, `folk_leave` | a head arrives / leaves |
| `season` | a season turns (soft horn) |
| `winter` | winter begins (wind) |
| `bell` | a minster is finished; a wight is turned |
| `horn` | raiders land; a terror arrives (long, low) |
| `wolf` | wolves appear (howl) |
| `wight` | a haunting begins |
| `hit`, `arrow`, `smash` | a blow lands; an arrow; a building is hit |
| `burn` | a building is destroyed |
| `foe_die`, `hero_die` | deaths |
| `level_up` | a hero levels |
| `petition`, `doom` | a petition is raised; a doom proclaimed |
| `goal` | a charter goal is met |
| `victory`, `defeat` | the reign ends |

## Dev moments

`?shire=<id>` picks the shire and `?t=<seconds>` jumps into a reign with the expert bot having played up to that second (`startRun(w, startT)` → `fastForward`: the bot plays the same world, simulation only, before the first frame; about a third of a second). Without `?seed=` the seed is `moment`, so each URL shows the same town every time. The moment named happens within 10 seconds of loading (`tests/sim/jump.test.ts`).

| URL | Moment |
|---|---|
| `?shire=meadowham&t=44` | the first winter falling |
| `?shire=meadowham&t=200` | a grown street of crofts in summer (Meadowham has no minster, so no longhouses) |
| `?shire=saltmere&t=140` | a summer raid landing |
| `?shire=saltmere&t=276` | Skarde Redsail ashore |
| `?shire=wyrmfell&t=276` | Hrimfang over the burh |

## Out of scope for the first release

Roads and walls; fire spreading; trade ships; more hero kinds; a scrolling or larger map; an endless free-build shire; pathfinding around terrain; per-building upgrades other than houses; paid content.
