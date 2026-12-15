# Wyrdham

Slug: `wyrdham` · Bundle id: `com.comedy302.wyrdham` · Written: 2026-12-14

## The game in one paragraph

Wyrdham is a pocket city builder. You are the reeve of a new burh in a fantasy England that never met the Normans: thatch and timber, mead halls, round shields, rune stones, and things in the barrows that should have stayed there. You tap a plot of land and pick what to raise on it. Your folk do everything else: they move in, farm, fish, brew, pay their tithe, grumble at the moot, and improve their own houses when the neighbourhood is good enough. Heroes drink in your lodges and go out to fight what comes over the ridge, but only when they feel like it or when you nail silver to a bounty post. A reign lasts five years of four short seasons, about five minutes, and ends when the shire's named terror arrives in the last autumn and has to be outlasted until Yule. What stands next to what decides whether the burh is still standing afterwards.

## The user's description

> Use the game engine and make a cartoonish retro city builder (still the one thumb thing, so biggish buttons, menus can't be too deep) in the vein of Tropico, Caesar, SimCity or Majesty, set in a fantasy medieval realm with the aesthetics of Anglo-saxon England before the Norman conquest

## The core mechanic

**Tap a plot, pick what to raise there; the folk do the rest.** Every decision is a placement, and placement is the whole skill, because everything works by nearness.

The map is one fixed screen: 10 × 12 square plots, each 24 px, so there is no scrolling and no camera (my call). Terrain is meadow, forest, water, rock and the odd barrow. A tap on a plot selects it and opens the **build drawer** over the lower part of the screen: one flat sheet of big buttons, one per building, dimmed when you can't afford it or the ground is wrong. Tap a building to read its card (cost, what it does, what it wants nearby), tap the large **RAISE** button to build. Two taps and a confirm, never deeper (my call). The clock stops while any drawer or card is open (my call), so it is a thinking game, not a frantic one.

Each of the four games named in the description gives one thing:

- **From the grid builders: nearness.** A farm yields more beside water. A woodcutter cuts only the forest plots touching it. A market taxes the houses within two plots. An alehouse cheers them. A watchtower covers three plots around.
- **From the Roman one: houses that better themselves.** You only ever build a **cot**. If it has food and a well within two plots it becomes a **croft** by itself. Add an alehouse and a minster within three plots and it becomes a **longhouse**. Bigger houses hold more folk and pay more tithe. Take the well away and it slides back.
- **From the island one: the moot.** Three factions watch you: the **Ceorls** (free farmers), the **Thegns** (the warrior class) and the **Monks**. Every autumn one of them stands up at the moot with a petition and you answer with one of two big buttons. You can also proclaim a **doom** (the old word for a law): four of them, one flat menu, each with a cost and a cooldown.
- **From the fantasy-kingdom one: heroes you don't control.** A warrior lodge or a hunter's hide brings a named hero who lives in the burh, defends it when something comes close, levels up, and otherwise drinks. To send them out you tap a lair or a monster and post a **bounty** in silver. They go if the price is right.

Controls. Touch: tap plots and buttons; nothing needs a hold, a drag or a second finger. Mouse: click. Keys: arrows move the plot cursor, Enter selects and confirms, Esc closes, Space pauses, `1`–`9` pick drawer buttons.

A beginner plants cots and farms anywhere and survives the first winter by luck. An expert reads the map first: farms on the river meadow, the well where four cots can share it, the tower where the ford is, the minster where its bell reaches both the houses and the barrow.

## A run, minute by minute

A run is one **reign** in one shire: 5 years × 4 seasons × 15 seconds = 5 minutes of running clock (my call), longer in real time because menus stop it. A 2× button is always on the bar.

- **Year 1, spring.** A mead hall, six folk, a little food, wood and silver, and the shire's charter: two or three goals from the king ("30 folk", "a minster", "200 silver in the hoard") due by the last winter. First cots and a farm go down.
- **Year 1, winter.** Farms stop. Every house burns wood and eats from the store. Wolves come out of the forest edge. The first lesson is that winter is paid for in autumn.
- **Year 2.** Wells, the first crofts, an alehouse. The first moot petition in autumn.
- **Year 3.** A lodge and the first hero. The shire's own trouble starts in earnest: wights from the barrow, raiders up the river, depending on the shire.
- **Year 4.** Longhouses, market silver, a second hero, towers. Bounties on lairs.
- **Year 5, winter.** The **named terror** of the shire arrives (below). Survive it with the hall standing and the reign ends at Yule with the king's judgement: charter goals met or not, renown counted, a bronze, silver or gold torc.

A reign is lost early if the mead hall burns down or if the last of the folk leave (hunger and misery make them go). Losing to the terror in year 5 still counts renown, but earns no torc.

## What is in the world

**Buildings (13 to raise, plus the hall).** Mead Hall (given; the heart, the store, and the thing to protect), Cot → Croft → Longhouse (houses), Farm, Fisher's Hut, Woodcutter, Well, Alehouse, Market, Minster, Smithy (better-armed heroes and fyrd), Watchtower, Warrior Lodge (a huscarl), Hunter's Hide (an archer), Rune Stone (a costly monument: mood and renown).

**Stores.** Food, wood, silver. Plus folk (heads, each of whom works one job) and mood (0–100).

**Seasons.** Spring and summer grow; autumn brings the harvest and the moot; winter stops farms, burns wood, whitens the map and brings wolves.

**Heroes.** Huscarls (slow, tough, axe and round shield) and hunters (quick, bow). Each has an Old English name (Hild, Wulfgar, Godric, Eadgyth…), three levels, and a line in the chronicle when they do something worth remembering.

**Threats (4 kinds + 5 terrors).**
- *Wolves*: winter, from the forest; they scare off workers and eat stores.
- *Barrow-wights*: creep from a barrow at dusk in autumn and winter; houses they reach lose heart; a minster's bell turns them. The barrow is a lair and can be cleared for a bounty.
- *Sea-wolves*: raiders in dragon-prowed boats who land in summer, loot silver and set fire to thatch.
- *Ettins*: two-headed giants off the moor who walk straight at the biggest building and hit it.
- *Terrors*, one per shire: **Greyback** the wolf-king; the **Barrow-King**; **Skarde Redsail** and his three ships; **Grum-and-Grim** the ettin; **Hrimfang** the frost-wyrm, who flies.

**Moot petitions.** About 18 cards, six per faction. "The monks ask for a minster by next Yule. *Swear it* / *Not this year*." Keeping a sworn promise pays in mood and silver; breaking one costs more than refusing.

**Dooms (4).** *Feast* (food for mood), *Call the Fyrd* (workers down tools and fight for twenty seconds), *Pay the Geld* (silver makes raiders turn round), *Double Tithe* (silver now, grumbling for a year).

## Structure and progression

**Five shires**, each a hand-made map with its own charter, trouble and terror: **Meadowham** (learn to feed people; Greyback), **Barrowdown** (wights and the minster; the Barrow-King), **Saltmere** (the coast, raiders, towers; Skarde Redsail), **Ettinmoor** (little wood, much rock, giants; Grum-and-Grim), **Wyrmfell** (everything, and Hrimfang).

**Between runs.** Each shire keeps its best torc and best renown. A bronze torc opens the next shire. Total torcs unlock five **heirlooms** at 2, 4, 7, 10 and 13 torcs: small standing gifts such as *Seed-corn* (start with more food) or *The Old Sword* (your first hero arrives at level 2). The hall of records lists every hero who ever reached level 3, by name and deed.

**Menus.** Title → shire map (five big banners) → reign. Heirlooms, records and settings are one tap from the title. In a reign, the bottom bar has three buttons: **Dooms**, **Speed**, **Charter**.

**Silent help.** If the stores are empty in the first two winters, the abbey down the road sends a cart of grain, once, and says nothing about why. The population never falls below two while the hall stands. Nothing is labelled as help.

## Look and sound

Cartoon pixel art, top-down plots with buildings drawn front-on and a little too tall, so roofs overlap the plot behind: fat thatch, crooked timber, smoke curls, dark one-pixel outlines, bright flat colour. Folk are six-pixel people with big heads. The palette is meadow green, thatch gold, oak brown, river blue and madder red, turning to blue-white in winter. The interface is vellum and gold: panels like a page from an illuminated gospel, interlace knots at the corners, round-shield buttons, futhorc runes as ornament. The logo is the name in uncial-style capitals over a Sutton-Hoo-style helmet. The UI font stays the scaffold's thin monospace.

Music: lyre-and-drum in a Dorian mode, plucked pulse waves over a hand-drum pattern, about 96 bpm in 6/8 for building; a sparse, slower winter variant; a driving battle theme for raids and the terror. Sounds: wooden knocks for building, a bell for the minster, a horn for raiders, a warm chord when a house betters itself, coins for tithe.

## Showpiece moments

1. **Winter falls.** A line of snow sweeps down the map, the thatch goes white, hearth smoke rises from every house, and eyes appear at the forest edge.
2. **Redsail lands.** Three dragon-prowed boats nose up the river, the horn sounds, towers loose arrows, and Hild the Bold meets them on the bank.
3. **A street grows up.** Place a well and an alehouse and watch four cots pop into crofts and longhouses one after another.
4. **Hrimfang.** The wyrm's shadow crosses the burh before the wyrm does.

## First release

Version 1.0: all five shires, 13 buildings, two hero kinds, four threats and five terrors, 18 petitions, four dooms, five heirlooms, the hall of records, three songs. The web build is the whole game.

Left for later: roads and walls, trade ships, more hero kinds (a scop, a priest), fire spreading between roofs, an endless free-build shire, a scrolling map.

## Business

Free on the web. For the stores: free to start with no ads and no tracking; whether later shires are a paid pack is the user's decision at stage 7 (my call to leave it open).

## Calls I made

- The name *Wyrdham* (wyrd, fate + ham, homestead) and the slug.
- One fixed screen of 10 × 12 plots at 24 px; no scrolling. Plots are about 39 CSS px on a phone, slightly under the 44 px guide, so selecting a plot only highlights it and never commits anything.
- Tap plot → flat drawer → card with a big RAISE button. No nested menus anywhere.
- The clock stops while a drawer, card or petition is open; a 2× button.
- A reign is 5 years of 15-second seasons, about five minutes, ending in a named terror.
- Three stores (food, wood, silver) plus folk and mood. No roads; everything works by distance in plots.
- You build only cots; houses upgrade and downgrade themselves by what is near.
- Three factions that speak through one autumn petition a year, and four dooms.
- Heroes are autonomous and steered only by bounties; two kinds, three levels, named.
- Lose by the hall burning or the folk all leaving.
- Five shires, torcs as the rating, heirlooms as the meta progress, a hall of records for heroes.
- The fantasy stand-ins: sea-wolves for Vikings, ettins, wights, a frost-wyrm. Monks and a minster rather than an invented religion.
- Silent help: one grain cart, a population floor.
- Free, no ads; pricing of later content left open.
