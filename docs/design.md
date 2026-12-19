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
**Factions.** Ceorls, Thegns, Monks: `town.favor`, 0..100, start 50. Favor moves through petitions, promises, oaths and dooms, and at every season turn by what each faction wanted and got (the `favor` module; "Factions that matter" below is the spec). Four tiers: bane ≤ `FAVOR.bane` (25), boon ≥ `FAVOR.boon` (70), devoted ≥ `FAVOR_RULES.devoted` (90):

| Faction | Bane | Boon | Devoted |
|---|---|---|---|
| Ceorls | farms and fishers × 0.75; one head leaves at every season turn | farms and fishers × 1.2 | × 1.4 |
| Thegns | heroes ask double for a bounty; Call the Fyrd can't be proclaimed | hero, fyrd and tower damage × 1.2 | × 1.4, and heroes heal twice as fast |
| Monks | minsters no longer turn wights; tithe × 0.75 | tithe × 1.25 | × 1.5 |

**Petitions.** On day `MOOT_RULES.day` (3) of each autumn from year `fromYear` (2): one petition not yet asked this reign, chosen by `world.rng` among those whose own `fromYear` has come, preferring a faction that has not spoken yet this reign. `moot.pending` is set, the clock stops, the petition sheet opens. Option 0 is the yes, option 1 the no. The answer (`{ type: 'petition', choice }`) applies the option's `Effect` and, if it has a `promise`, adds it to `moot.promises`. Promises are judged when their seasons run out (at a season change): `needMet` → `kept` effect, else `broken` (`promiseJudged`, a chronicle line). Headless only: unanswered for `autoAnswerSeconds`, option 1 is taken.

**Oaths (1.1).** Each spring the moot also sits to hear the reeve swear: three priced offers, one a faction, banked as renown when kept. Petition promises are oaths too: a kept one banks `OATH_RULES.petitionRenown` (60), and whatever is still outstanding at the last Yule is judged there. The rules are under **Version 1.1 → Oaths**; there are 24 petitions (eight a faction: two promises, three trades, three dilemmas).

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

**The director** (`director` module) reads the shire's `threats`: for each rule, while `cal.year ≥ fromYear` and the season is listed, a party comes every `every` seconds (the first `every / 2` into the season), of size `min(max, party + perYear × (year − fromYear))`. No ordinary parties are sent once the terror has arrived. Where a shire has several lairs of one kind (Holloway's two dens, Grimsdyke's two caves), each party comes from the next uncleared one in turn, so clearing one moves the trouble and does not lessen it; nothing comes once all of that kind are cleared. A rule whose lair kind is not on the map at all sends its parties in over the map's edge (Holloway's ettin). A season is 15 s, so the first party comes only if `every / 2` is under 15, and a second only if `every × 1.5` is.

### Terrors (`terrors` module; `TERROR_RULES`)
One per shire (`ShireDef.terror`), arriving on day 4 of the last autumn with `terrorArrived`, a banner, the battle song and a horn. A terror never flees and can't be bought off. If it dies: `terrorSlain`, renown, and whoever struck last gets the xp. The reign still ends at Yule. A shire may field a stronger form (`ShireDef.terrorMul`): `hp` multiplies its hit points at arrival, `dmg` every harm it deals itself (blows on buildings and heroes, Hrimfang's breath) but not its following's, and `boats` adds boats to Skarde. `ShireDef.terrorName` renames it; the banner, the hp bar and the chronicle take their words from `terrorLines(w.shire)` (`content/shires2.ts`). They are tuned so that an undefended hall falls to each of them before Yule, a burh with two heroes, a tower or two and a smithy usually holds, and a well-defended one can kill it.

| Terror | Shire | Does |
|---|---|---|
| **Greyback** | Meadowham | A giant wolf from the den (from the forest edge if it was cleared) with a pack of `pack` (6) wolves. He harries `stops` (1) building on his way, then goes for the hall; every `folkEvery` (6) s he spends beside a building or the hall, one of the folk is taken (`folkLeft`, cause `slain`). At the hall he attacks it. |
| **The Barrow-King** | Barrowdown | Rises from the barrow (or the map's top edge if cleared). Walks to the hall and attacks it. No minster turns him. Every `summonEvery` (6) s a wight rises beside him. |
| **Skarde Redsail** | Saltmere | Lands with `boats` (2) boats of `perBoat` (3) raiders, one after another 4 s apart. His crew behave as raiders but don't leave, and carry no silver off. Skarde walks to the hall and attacks it. The Geld does nothing. |
| **Grum-and-Grim** | Ettinmoor | A two-headed ettin from the cave (or the rock edge). Walks straight to the hall, smashing any building in his way (a building whose plot he enters is attacked until it falls). |
| **Hrimfang** | Wyrmfell | A frost-wyrm. `air`: flies in from off the map to above a building (the costliest standing), then lands on it for `perchSeconds` (5), breathing `breathPerSec` (20) damage per second into it (`shot` kind `frost`), then takes off for `airSeconds` (3) and picks again; the hall is his first perch and every `hallEvery` (2nd) after, the costliest other building between. In the air only hunters and towers can hurt it; perched, anyone can. Its shadow is drawn while it flies. |

## Levels / content roster

Ten shires (the first five in `src/content/shires.ts`, shires 6 to 10 in `src/content/shires2.ts` with their errand chains and terror lines): a hand-made 10 × 12 map, starting stores, the buildings on offer, a charter of two or three goals, the threat rules, the terror and the gold renown mark.

| # | Shire | Land | Buildings on offer | Charter | Trouble | Terror |
|---|---|---|---|---|---|---|
| 1 | Meadowham | river down the middle-right, forest NW, a den | cot, farm, fisher, woodcutter, well, alehouse, market, hide | 40 folk; 8 crofts | wolves in winter | Greyback |
| 2 | Barrowdown | chalk downs, little water (one pond), a barrow mid-map, forest belt | + minster, lodge, rune stone | 50 folk; a minster; 4 longhouses | wolves; wights from year 2, autumn and winter | The Barrow-King (hp × 1.6, damage × 1.5) |
| 3 | Saltmere | sea along the south and a river mouth, two landings | + tower, smithy | 50 folk; 150 silver | raiders in summer from year 2; wolves | Skarde Redsail (hp × 1.5, damage × 1.3) |
| 4 | Ettinmoor | much rock, a cave, only a small wood, a tarn | all | 55 folk; 12 crofts; a rune stone | ettins in autumn from year 2; wights | Grum-and-Grim (hp × 1.5, damage × 1.04) |
| 5 | Wyrmfell | a bit of everything; den, barrow and one landing | all | 45 folk; 120 silver; a lair cleared | wolves, wights, raiders | Hrimfang |
| 6 | Fenwick | fen: channels of water, islets of meadow, reeds in the corners, a barrow on its own isle, two landings up the channels | all | 45 folk; a minster; 120 silver | wights from year 1, autumn and winter, two a season; raiders in summer from year 2 | The Fen-King (the Barrow-King, hp × 1.7, damage × 1.25) |
| 7 | Holloway | deep wood round one clearing, a den at each end, a brook | all | 60 folk; 14 crofts; both dens cleared | wolves in autumn and winter, from each den in turn; an ettin over the map's edge each autumn from year 3 | Greyback's Dam (Greyback, hp × 1.7, damage × 2) |
| 8 | Twyford | a river across the map with two fords and a landing at each end; all the wood and the den on the far bank | all | 45 folk; 100 silver; 10 crofts | raiders in summer from year 2, at either landing; wolves | Skarde Redsail, with three boats (hp × 2.5, damage × 1.6) |
| 9 | Grimsdyke | a dyke of rock across the map with one gate and a cave at each end, a barrow south of it, a river north | all | 55 folk; 2 rune stones; 2 lairs cleared | two ettins an autumn from year 2, one from each cave; wights | Grum-and-Grim (hp × 1.3, damage × 1.05) |
| 10 | Kingsburh | a river, a wood, a den, a barrow, a cave and a landing | all | 65 folk; 4 longhouses; 3 lairs cleared | wolves, wights and raiders from year 1, an ettin from year 2 | Hrimfang (hp × 2) |

**Difficulty targets** (1.1; set and checked by T30's bots over ten seeds a shire). The typical bot keeps the hall standing in ≥ 9 of 10 seeds on Meadowham and Barrowdown, ≥ 8 on Saltmere and Ettinmoor, ≥ 7 on Wyrmfell and Fenwick, ≥ 6 on Holloway and Twyford, ≥ 5 on Grimsdyke and Kingsburh; it meets the charter in ≥ 6, 6, 5, 5, 4, 4, 3, 3, 2, 2. The expert bot earns gold in ≥ 7 of 10 on Meadowham, fewer shire by shire, and 2 to 4 on Kingsburh; the novice never does. An idle player always loses folk but never the hall before the terror, and always loses the reign to it. In the Wyrdmark the typical bot holds the hall in ≥ 6 of 10 lands at depth 1 and ≤ 4 at depth 5 (at depth 5 an idle hall may fall to the last autumn's raid a few seconds before the terror). Favor: a typical reign ends with at least one faction at boon in ≥ 5 of 10 seeds and with one at bane in ≤ 3. Oaths: the typical bot keeps ≥ 60% of those it swears over the ten shires (≥ 50% in each), and oaths kept are about a tenth or more of an expert reign's renown. `tests/sim/playthrough.test.ts` checks all of this with a tolerance of one seed, and `tickets/T30-BALANCE-TABLE.md` holds the table and the experiments (favor pinned, no oaths, errands ignored); `tickets/T20-BALANCE.md` is 1.0's. The charter is judged at Yule, 26 seconds into the terror's attack, so goals are things a fight doesn't usually take away (folk, houses, the hoard, a lair cleared), not living heroes. `goldRenown` is set per shire from what the expert bot earns there with oaths sworn; it does not rise evenly from shire to shire (2500, 3750, 2700, 2450, 3150, 2700, 4980, 3900, 4200, 4300), and the Wyrdmark's is 4200 + 100 per depth below the first.

**Silent helps** (no words on screen): a burh with no woodcutter and less wood than one costs gleans `ECON.gleanWood` (1) a day, so losing the last axe is never the end of building; and woodcutters are staffed before farms and fishers (`staffOrder`), so a small burh always has wood coming.

## Scoring

**Renown** (`RENOWN`; `run.score`, recounted daily and at the end): 10 per folk + 10 per croft + 25 per longhouse + 0.5 per silver in the hoard + 150 per charter goal met + 200 if the terror was slain + 20 per hero level above 1 (living heroes) + 50 per lair cleared + `perFavor` (3) per point of each faction's favor above 50 + 40 per rune stone.

**Torcs.** Bronze: the hall stands at the last Yule. Silver: and every charter goal is met at that moment. Gold: and renown ≥ the shire's `goldRenown`. Torc points: 1 / 2 / 3.

## Meta progression

*(As of 1.1; the rules are in "Meta progression, 1.1" and "Save v3" below, the code in `src/meta/`.)*

The save (v3) holds: per shire, for each of the ten, the best torc (0–3), best renown and reigns played; the heirlooms taken; the Wyrdmark's ladder (deepest depth opened, best renown at each depth, the last eight seeds with their depth, best renown and best torc); the hall of records (up to 30 entries: hero name with byname, kind, shire or the Wyrdmark, kills, year reached level 3); reigns played; settings; which hints have been seen. A bronze torc in a shire opens the next, and a bronze torc in Kingsburh opens the Wyrdmark. Older saves load: a v2 save keeps everything, starts the five new shires empty and the Wyrdmark at depth 1, and takes its first owned heirlooms; a v1 save keeps its settings.

**Torc points** are the sum of the best torc in each of the ten shires (up to 30). Wyrdmark torcs give none.

**Heirlooms** (`HEIRLOOMS`, `HEIRLOOM_RULES`) are owned once the torc points reach their number. Only the ones **taken** are in force in a reign: at most 3, 4 from 15 torc points, 5 from 25 (`HEIRLOOM_RULES.slots`, `moreSlotsAt`). A newly unlocked heirloom is taken if a slot is free; it never pushes out one the player chose.

| Heirloom | Torcs | Gift |
|---|---|---|
| Seed-corn | 2 | +30 starting food |
| The Old Sword | 4 | the first hero of a reign arrives at level 2 |
| Saint Wynn's Bell | 7 | minsters reach one plot further |
| The King's Writ | 10 | tithes × 1.2 |
| Wayland's Anvil | 13 | the smithy gives × 1.5 instead of × 1.25 |
| The Abbot's Ledger | 16 | kept oaths are worth × 1.25 renown |
| The Moot-Horn | 19 | every faction starts at 60 favor |
| Linden Shields | 22 | harm to buildings × 0.8 |
| The Scop's Harp | 25 | the wait between newcomers is a day shorter (never under 1) |
| The Bretwalda's Crown | 28 | +40 starting wood and silver |

**Titles** (`REEVE_TITLES`): Reeve (0 torc points), High-Reeve (6), Thegn (12), Ealdorman (18), Atheling (24), Bretwalda (30); a Bretwalda who has opened Wyrdmark depth 2 or deeper is "Bretwalda, Wyrd N".

**The Wyrdmark ladder.** A silver torc or better at the deepest depth opened opens the next. Each depth keeps its best renown; each seed played keeps its best renown and torc at that depth, newest first, eight in all.

RESET PROGRESS erases torcs, renown, the loadout, the ladder, records and hints; settings stay.

## Menus and flow

Boot → **Title** (logo, the reeve's title under it, PLAY, HEIRLOOMS, RECORDS, SETTINGS) → **Shire map** → **Reign** (GameScene) → Pause / Settings overlays → **Judgement**. From the shire map's WYRDMARK banner: → **Wyrdmark** (WyrdScene) → Reign.

**Shire map.** Ten banners on two pages of five, each 216 × 56: thumbnail, name, blurb, best torc, best renown; locked ones greyed with "Earn a torc in <previous>". The heading reads SHIRES I or SHIRES II with ← → page buttons either side of it (left and right keys turn the page too). It opens on the page of the newest open shire, with that shire in focus. Under the list, one row: BACK, and the slim WYRDMARK banner (a thumbnail of the last land ruled with its name and seed, or a "?" before any; the deepest depth opened), greyed with "Earn a torc in Kingsburh" until then.

**Wyrdmark screen.** The seed in six large digits beside a thumbnail of the land it makes, with the land's name, its terror, its years and its three charter goals; all of it follows the digits as they change. Depth ← WYRD N → (1 to the deepest opened) with the best renown at that depth. A 3 × 4 pad (1–9, backspace, 0, a die for a random seed): a digit shifts in from the right and the oldest falls off the left, backspace does the reverse, so the seed is always six digits behind leading zeros. Beside the pad, the four newest seeds ruled (seed, depth, torc, best renown): a tap loads one. BACK and RULE. Keys: digits, Backspace, R for the die, Enter for RULE. RULE AGAIN and RESTART replay the same seed and depth.

**Heirlooms** is the loadout: torc points, "TAKEN 3/4", and ten rows (icon, name, gift; TAKEN, OWNED or AT n TORCS). Tap an owned one to take it or leave it; a tap the loadout refuses (not owned, or no slot free) flashes the counter red. **Records** is a simple list screen. Both have a BACK button.

**Judgement** (ResultsOverlay): the shire (in the Wyrdmark the land's name, and under the headline "SEED 004217, WYRD 3" so a good land can be passed on), "THE HALL STANDS" or how it fell, each charter goal ticked or crossed, where the renown came from in two columns (Folk … Oaths, Errands; renown lost to broken oaths in red), the total counting up, the torc, a line from the king, and what was unlocked (heirlooms, a new shire, "WYRD 4 OPENED"); buttons RULE AGAIN, SHIRES.

In a reign, the sheets (all flat, one at a time): build drawer, building card, hero card (name, level, kills, hp bar, state), bounty card (target name, hp, silver posted, **POST 20 SILVER**), Dooms (four 216 × 40 rows: name, cost, cooldown, two lines; tap = proclaim), Charter (goals with ticks, renown so far, the three favor bars with boon/bane marks, promises outstanding), Petition (speaker, faction badge, text, two 100 × 40 buttons; can't be dismissed).

**Counsel (hints).** Retired in 1.1: Old Wuffa's six one-off hints became the errands (→ "Errands" below). Wuffa now speaks each errand's `say` line on the chronicle strip as it starts ("WUFFA: …", in two showings if it is long), and the strip shows the errand in hand whenever it has nothing else to say. The save still keeps its list of hints seen.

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

`?shire=<id>` picks the shire and `?t=<seconds>` jumps into a reign with the expert bot having played up to that second (`startRun(w, startT)` → `fastForward`: the bot plays the same world, simulation only, before the first frame; about a third of a second). Without `?seed=` the seed is `moment`, so each URL shows the same town every time. The moment named happens within 10 seconds of loading (`tests/sim/jump.test.ts`). `?wyrd=<seed>&depth=<n>` picks a Wyrdmark land instead of a shire and takes `&t=` the same way.

| URL | Moment |
|---|---|
| `?shire=meadowham&t=44` | the first winter falling |
| `?shire=meadowham&t=200` | a grown street of crofts in summer (Meadowham has no minster, so no longhouses) |
| `?shire=saltmere&t=140` | a summer raid landing |
| `?shire=saltmere&t=336` | Skarde Redsail ashore (six-year reign: the terror comes at 334 s) |
| `?shire=wyrmfell&t=336` | Hrimfang over the burh |
| `?shire=grimsdyke&t=396` | Grum-and-Grim at the dyke (seven-year reign: 394 s) |
| `?wyrd=271828&depth=3&t=200` | a Wyrdmark burh in its fourth summer, three rungs down |

The terror arrives at (years − 1) × 60 + 34 seconds: 274, 334, 394, 454 for reigns of five to eight years.

## Version 1.1: the long reign

Five complaints from play, and the answer to each. Every number here is a starting value in a content table; the balance pass (T30) may move it and records the move in `tickets/T30-BALANCE-TABLE.md`.

| Complaint | Answer |
|---|---|
| Favor does nothing, and there is no time for it to matter | Factions want things every season, favor drifts by what they get, tiers bite harder, favor is renown, and reigns are longer |
| Oaths aren't interesting | Oaths are the reeve's way to score: a spring sitting offers three, each with a renown price, banked when kept |
| No tutorial, nothing to aim at | **Errands**: each shire hands out a short chain of tasks; Meadowham's chain is the tutorial and new buildings arrive with them |
| The meta game tops out | Ten shires (30 torc points), ten heirlooms carried in limited slots, reeve's titles, and the endless Wyrdmark ladder |
| The game is short | Five more scripted shires, reigns of 5 to 8 years, and the Wyrdmark: a generated shire from a six-digit seed anyone can type in |

### Reign length

`ShireDef.years` (default `CAL.years`, 5) sets the reign. The calendar, the terror's arrival ("day 4 of the last autumn"), the end at the last Yule, the bots and the charter all read it through `w.shire` (see tech-stack → "The shire in play"). `reignSeconds(w)` = years × 60.

| Shire | Years | | Shire | Years |
|---|---|---|---|---|
| Meadowham | 5 | | Fenwick | 6 |
| Barrowdown | 6 | | Holloway | 7 |
| Saltmere | 6 | | Twyford | 7 |
| Ettinmoor | 6 | | Grimsdyke | 7 |
| Wyrmfell | 6 | | Kingsburh | 8 |
| | | | Wyrdmark | 7 |

### Factions that matter (`favor` module; `FACTIONS_WANTS`, `FAVOR` in `content/factions.ts` and `economy.ts`)

**Wants.** Each faction has three wants, judged at every season turn on the season just ended. Each want met adds its `gain` to that faction's favor; then every faction loses `FAVOR.drift` (3). A want whose building is not offered in this shire (`w.offered` at that moment) counts as unmet but is shown greyed, so the reeve knows it will come. A want whose buildings are in no part of the shire's list at all (Meadowham has no minster, tower or smithy) can never come: it pays `FAVOR_RULES.waivedGain` (1) at each season turn instead, so those factions still climb for a well-kept town.

| Faction | Want | Gain | Met when, over the season just ended |
|---|---|---|---|
| Ceorls | Bread | 2 | never hungry on any day |
| Ceorls | Ale | 2 | a working alehouse at the season's end |
| Ceorls | Cheer | 2 | mood ≥ 60 at the season's end |
| Thegns | A hero | 2 | a living huscarl or hunter at the season's end |
| Thegns | Arms | 2 | a working watchtower or smithy at the season's end |
| Thegns | Pride | 2 | no building of the burh destroyed during the season |
| Monks | A minster | 2 | a working minster at the season's end |
| Monks | Alms | 2 | food ≥ folk at the season's end |
| Monks | Peace | 2 | no Double Tithe proclaimed in the last 4 seasons |

So a faction given everything rises 3 a season and one given nothing falls 3: from 50, boon (70) takes about seven well-kept seasons and bane (25) about eight neglected ones. Petitions, oaths and dooms move it faster. The first season turn of a reign judges nothing.

**Tiers.** Favor 0..100. Tiers replace the old two thresholds:

| Tier | Favor | Ceorls | Thegns | Monks |
|---|---|---|---|---|
| Bane | ≤ 25 | farms and fishers × 0.75; one head leaves at every season turn | bounty prices × 2; Call the Fyrd can't be proclaimed (`canDoom` → `'favor'`) | minsters don't turn wights; tithe × 0.75 |
| — | 26..69 | — | — | — |
| Boon | ≥ 70 | farms and fishers × 1.2 | hero, fyrd and tower damage × 1.2 | tithe × 1.25 |
| Devoted | ≥ 90 | × 1.4 | × 1.4, and heroes heal twice as fast | × 1.5 |

A faction crossing into another tier emits `favorTier` and a chronicle line ("The monks sing your name." / "The ceorls are muttering."), gold up, madder down.

**Favor is renown.** The old "50 per faction at its boon" becomes `RENOWN.perFavor` (3) per point of favor above 50, per faction (up to 150 each). A burh that keeps all three devoted earns as much as two charter goals.

**Shown.** The Charter sheet's faction rows show, under each bar, the three wants as small ticks or crosses for the season so far, with greyed ones for wants not on offer.

### Oaths (`moot` module; `OATHS`, `OATH_RULES` in `content/oaths.ts`)

An oath is a promise the reeve chooses for renown. The petition promises of 1.0 stay and are oaths too.

**The oath sitting.** On day `OATH_RULES.day` (5) of every spring from year `ShireDef.oathsFrom` (default 1; Meadowham 2, so the tutorial's first spring is quiet), except the last year, while fewer than `OATH_RULES.max` (3) oaths are outstanding: the clock stops and the **oath sheet** opens with three offers, one per faction. Tap an offer to swear it (`{ type: 'oath', choice: 0..2 }`), or **SWEAR NONE** (`choice: -1`). Headless only: unanswered for `MOOT_RULES.autoAnswerSeconds`, none is sworn.

**An offer** is made from that faction's templates (`OATHS[faction]`) by `world.rng`, among those whose building is on offer and whose need isn't already met. Each card shows the faction badge, the need ("12 crofts"), the deadline ("by spring, year 4"), and the price in renown. Templates (starting values; `cur` is the town's current count):

| Faction | Need | Target | Seasons | Base renown |
|---|---|---|---|---|
| Ceorls | folk | cur + 12 | 4 | 100 |
| Ceorls | crofts or better | cur + 4 | 4 | 100 |
| Ceorls | food in store | cur + 60 | 3 | 70 |
| Thegns | a hero at level ≥ | highest level + 1 (max 3) | 6 | 120 |
| Thegns | lairs cleared (an uncleared lair must exist) | cur + 1 | 4 | 130 |
| Thegns | foes slain this reign | cur + 12 | 4 | 100 |
| Thegns | watchtowers (offered) | cur + 2 | 3 | 70 |
| Monks | silver in the hoard | cur + 80 | 4 | 90 |
| Monks | a minster (offered, none yet) | 1 | 4 | 100 |
| Monks | longhouses (minster offered) | cur + 2 | 6 | 140 |
| Monks | rune stones (offered) | cur + 1 | 4 | 90 |

Price = base × (1 + `OATH_RULES.perYear` (0.15) × (year − 1)), rounded to 5, × 1.25 with the Abbot's Ledger and rounded to 5 again. Food and silver targets are rounded up to 5. An oath already sworn and outstanding is not offered again. A deadline past the last Yule is the last Yule.

**Judgement.** An oath is judged when its seasons run out, and every outstanding oath is judged at the last Yule (before the judgement screen; an oath met then is kept). Kept: its price is banked in `run.oathRenown`, its faction gains `OATH_RULES.keptFavor` (10), sfx `goal`, a gold chronicle line. Broken: its faction loses `brokenFavor` (12) and half its price (`brokenShare`, rounded to a whole number) is taken from `run.oathRenown` (which may go negative; total renown never shows below 0). Petition promises have a fixed `renown` (60) and keep their own favor effects.

**Renown.** A new renown part, "Oaths", is `run.oathRenown`. Banked renown is safe from the terror: it is the steady way to score.

**More petitions.** Six new ones (two per faction, dilemmas or trades, no promises) make 24, so an 8-year reign never runs out.

### Errands (`errands` module; `ShireDef.errands`)

Each scripted shire has an ordered chain of errands: small, concrete tasks that say what to do next and pay for it. One errand is active at a time; the next starts the day after one is done. The Wyrdmark has none.

**An errand** (`Errand` in `sim/types.ts`): `text` (≤ 34 characters, an order: "Raise a farm beside the river"), `need` (a `Need`), optional `reward` (`Effect`), `renown` (banked in `run.errandRenown`; renown part "Errands"), `unlocks` (building kinds that join the drawer when this errand *starts*), `plots` (plots that pulse gold while it is active), `say` (a line from Wuffa on the strip when it starts) and `hold` (the calendar stands still until it is done, for at most `ERRAND_RULES.holdMax` (30) seconds of play; construction still runs).

**Staged buildings.** `w.offered` starts as the shire's `buildings` minus every kind some errand `unlocks`, and grows as errands start (`buildingUnlocked`, a chronicle line "A mason has come: you may raise a minster."). The drawer and `canBuild` read `w.offered`. A shire without errands offers everything at once.

**Shown.** One line on the strip is easy to miss, so each errand is told in full when it starts: the errand sheet (`game/sheets/errand.ts`, "AN ERRAND FROM WUFFA") comes up with the order, Wuffa's `say`, the buildings it brings ("New to build: …"), what it pays ("For it: …") and whether the calendar waits, over one button, RIGHT. Like any sheet it stops the reign while it is open; it waits for any other sheet to close first, and it never opens in a reign entered part-way (`?t=`). The Charter sheet keeps the errand at the top, in gold, with Wuffa's words under it. When no chronicle line is showing, the strip shows the errand in ink with a gold ◆. Done: a gold chronicle line "Done: <text>", the reward, sfx `goal`.

**Let lie.** An errand still undone `ERRAND_RULES.passDays` (60, a year) after it started is passed over with no reward ("Wuffa lets that errand lie.") and the next one starts, so neither the chain nor the buildings staged behind it can wait for ever.

**Needs.** `Need` gains `wood`, `heroLevel` (a living hero at ≥ level), `kills` (foes slain this reign), `bounties` (bounties posted this reign), `oaths` (oaths sworn this reign) and `dooms` (dooms proclaimed this reign), counted in `run.stats`.

**Meadowham is the tutorial** (replaces Wuffa's six hints, which retire):

| # | Errand | Hold | Plots | Unlocks | Reward |
|---|---|---|---|---|---|
| 1 | Tap meadow, raise a cot | yes | — | — | — |
| 2 | Raise a farm beside the river | yes | the river-meadow plots | — | 10 wood |
| 3 | Raise a woodcutter by the trees | — | meadow touching the NW forest | — | 10 food |
| 4 | Have 4 cots standing | — | — | — | 10 wood |
| 5 | Raise a well among the cots | — | — | well | 10 silver |
| 6 | Have 40 wood before winter | — | — | — | — |
| 7 | Have 2 crofts | — | — | fisher | 15 food |
| 8 | Raise an alehouse | — | — | alehouse | 15 silver |
| 9 | Raise a hunter's hide | — | — | hide | — |
| 10 | Post silver on the den | — | the den | — | 20 silver |
| 11 | Swear an oath at the spring moot | — | — | — | — |
| 12 | Raise a market near the houses | — | — | market | 20 wood |
| 13 | Have 30 folk | — | — | — | 25 silver |

Each errand pays 10–30 renown. Wuffa's `say` lines carry the old hints' teaching ("Farms beside water grow half again as much."). Errand chains for the later shires are four to seven steps each and introduce that shire's new building and new trouble ("Raise a minster where its bell reaches the barrow road").

### Ten shires

The first five keep their maps and roles. Five new ones follow, each with its own map, charter, errands, threats and a stronger form of an earlier terror (`ShireDef.terrorName`, `terrorMul: { hp, dmg }` multiply the terror's stats; the banner and chronicle use the name).

| # | Shire | Land | Trouble | Terror | Years |
|---|---|---|---|---|---|
| 6 | Fenwick | fen: water in channels, islets of meadow, reeds (forest) on the margins, a barrow on an island, two landings inside the fen | wights from year 1 in autumn and winter; raiders in punts each summer from year 2 | the Fen-King (Barrow-King, hp × 1.7, dmg × 1.25) | 6 |
| 7 | Holloway | deep wood with two dens, a clearing in the middle, a brook | wolves in autumn and winter from both dens; an ettin each autumn from year 3 (edge) | Greyback's Dam (Greyback, hp × 1.7, dmg × 2) | 7 |
| 8 | Twyford | a river splitting the map with two fords, landings at both ends | raiders every summer from both ends; wolves | Skarde Redsail (three boats, `TERROR_RULES.skarde.boats` + 1 via `terrorMul.boats`; hp × 2.5, dmg × 1.6) | 7 |
| 9 | Grimsdyke | an old earthwork ridge of rock across the map, a cave on each side, a barrow | ettins from both caves; wights | Grum-and-Grim (hp × 1.3, dmg × 1.05) | 7 |
| 10 | Kingsburh | the king's own burh: a river, a wood, a den, a barrow, a cave, a landing | everything from year 1 but the ettins (year 2); fuller starting stores (60 food, 80 wood, 80 silver) | Hrimfang (hp × 2) | 8 |

Every new shire offers every building (staged by its errands). Charters have three goals; goals stay of the kind a fight doesn't take away. The shire map holds ten banners on two pages.

### The Wyrdmark (`src/wyrd/`; `WYRD` in `content/wyrd.ts`)

A generated shire, opened by a bronze torc in Kingsburh. The same **seed** (a six-digit number, 000000–999999) always makes the same land, charter, troubles and terror, so players can trade seeds. The **depth** (Wyrd 1, 2, 3…) makes it harder without changing the land.

**Generation** (`generateWyrdmark(seed, depth): ShireDef`, pure, its own rng from the seed):
- Land: value-noise terrain on the 10 × 12 grid; a 2 × 2 hall near the middle on meadow, with at least 40 meadow plots in all and at least 10 within 3 plots of the hall; at least 3 forest plots and 2 water plots touching meadow; optionally a sea along one edge with one or two landings.
- Lairs: one to three of den, barrow, cave, each at least 4 plots from the hall, on fitting terrain (den in forest, cave on rock, barrow on meadow).
- Threats: the ordinary rule for each lair kind present, raiders if there are landings; at least two kinds. Terror: one of the five, by the seed (skarde only with landings).
- Charter: three goals drawn from a pool (folk, crofts, longhouses, silver, a lair cleared, rune stones) at depth-scaled numbers. Years: 7. Every building offered at once; no errands.
- A name from Old English parts ("Ashcombe", "Coldwell", "Wulfstow") and a one-line blurb from its trouble.
- If a draw fails a check it re-rolls from the same rng, so the seed still decides.

**Depth.** Ordinary party sizes +1 per two depths above 1 (to each rule's cap + 2), party intervals × 0.95 per depth (not below 0.6), terror hp × (1 + 0.15 × (depth − 1)) and damage × (1 + 0.08 × (depth − 1)), charter numbers × (1 + 0.1 × (depth − 1)), `goldRenown` from the formula `WYRD.goldBase + WYRD.goldPerDepth × (depth − 1)`. A **silver** torc at depth *d* opens depth *d + 1*. Torcs earned in the Wyrdmark don't count as torc points (the ladder is its own reward).

**The Wyrdmark screen** (from the shire map's WYRDMARK button): the seed in large digits, a 10-key pad (0–9, ⌫) and a die button (a fresh random seed), depth ◀ Wyrd 3 ▶ (up to the deepest opened), a thumbnail of the land with its name, terror and charter, and RULE. The judgement screen shows the seed, so a good land can be passed on. The four newest seeds played are listed on the screen with their depth, best renown and torc (the save keeps eight); tap one to load it.

### Meta progression, 1.1

- **Torc points** come from the ten shires: up to 30.
- **Heirlooms: ten**, unlocked at 2, 4, 7, 10, 13, 16, 19, 22, 25 and 28 torc points. The new five:

| Heirloom | Torcs | Gift |
|---|---|---|
| The Abbot's Ledger | 16 | kept oaths are worth a quarter more renown |
| The Moot-Horn | 19 | every faction starts at 60 favor |
| Linden Shields | 22 | buildings take a fifth less harm |
| The Scop's Harp | 25 | newcomers arrive a day sooner |
| The Bretwalda's Crown | 28 | begin with 40 more wood and silver |

- **Carried, not all at once.** A reign carries at most `HEIRLOOM_RULES.slots` heirlooms: 3, 4 from 15 torc points, 5 from 25. The Heirlooms screen is the loadout: tap an owned heirloom to take or leave it. A newly unlocked heirloom is taken if a slot is free.
- **Titles.** The title screen names the player by torc points: Reeve (0), High-Reeve (6), Thegn (12), Ealdorman (18), Atheling (24), Bretwalda (30); past Bretwalda, "Bretwalda, Wyrd N" with the deepest Wyrdmark opened.
- **The Wyrdmark ladder** is the endless top: deepest depth opened, best renown at each depth, and the last eight seeds.

### Save v3

`SAVE_VERSION` 3. New: `progress.shires` gains the five new shires; `progress.heirloomsTaken` (ids, at most the slots); `progress.wyrd = { depth (deepest opened, ≥ 1), best: { [depth]: renown }, recent: { seed, depth, renown, torc }[] (newest first, ≤ 8) }`. Migration from v2: shires carry over, the new ones start empty; `heirloomsTaken` is the first owned heirlooms, as many as the slots the torc points give; the Wyrdmark starts at depth 1. A test covers it.

## Out of scope for the first release

Roads and walls; fire spreading; trade ships; more hero kinds; a scrolling or larger map; an endless free-build shire (the Wyrdmark is the endless part); pathfinding around terrain; per-building upgrades other than houses; paid content.
