# Store listing: Wyrdham

> **Draft, nothing submitted.** Copy for App Store Connect and the Play Console; limits are in brackets. `tools/release/asc-listing.mjs` reads the `##` sections by title (Subtitle, Promotional text, Keywords, Description, What's new, Review notes), so keep those headings.

| | |
|---|---|
| Publisher | 302 Comedy LLC |
| Bundle id / application id | `com.comedy302.wyrdham` |
| Price | Free. Version 1.0 sells nothing; whether later shires become a paid pack is undecided (brief → Business) |
| Category | Games → Strategy, secondary Simulation (`tools/release/asc-listing.mjs` still says Action / Casual: change it before running it) |
| Privacy policy URL | `https://kaiserleib.github.io/wyrdham/privacy.html` |
| Data collected | None. App Privacy: "Data Not Collected". Play Data safety: no data collected, no data shared. |
| Ads | No |
| Devices | iPhone and iPad (universal; iPad rotates freely and letterboxes); Android phones, portrait |

## Name [30]
Wyrdham

## Subtitle (App Store) [30]
A pocket Anglo-Saxon burh

## Short description (Play) [80]
Tap a plot, raise a burh, and keep the mead hall standing until Yule.

## Promotional text (App Store) [170]
Five shires, five years each, one thumb. Raise cots, farms and a minster, post silver on the wolf den, and be ready when the terror comes in the last autumn.

## Keywords (App Store) [100]
city builder,medieval,anglo saxon,village,kingdom,strategy,pixel,retro,offline,heroes,town,sim

## Description [4000]
You are the reeve of a new burh in an England that never met the Normans. Tap a plot of land and pick what to raise on it. Your folk do the rest: they move in, farm, fish, brew, pay their tithe and grumble at the moot.

A reign is five years of four short seasons, about five minutes on the clock. It ends at Yule, if the mead hall is still standing.

ONE THUMB
Tap a plot, pick a building, tap RAISE. The clock stops while you read, so it is a thinking game, not a frantic one. No dragging, no second finger, no menus inside menus.

EVERYTHING WORKS BY NEARNESS
A farm grows more beside water. A woodcutter cuts the forest that touches it. A market taxes the houses round it and an alehouse cheers them. You only ever build a cot: give it food and a well and it becomes a croft by itself, and with an alehouse and a minster close by, a longhouse.

WINTER IS PAID FOR IN AUTUMN
Farms stop, every hearth burns wood, and wolves come out of the forest edge.

HEROES YOU DON'T COMMAND
A warrior lodge or a hunter's hide brings a named hero who lives in the burh and fights for it when trouble comes close. To send them further, nail silver to a bounty post. They go if the price is right.

THE MOOT AND THE DOOMS
Each autumn the Ceorls, the Thegns or the Monks bring a petition, and you answer with one of two buttons. Four dooms are yours to proclaim: a feast, the fyrd, the geld, a double tithe.

FIVE SHIRES, FIVE TERRORS
Meadowham and Greyback the wolf-king. Barrowdown and the Barrow-King. Saltmere and Skarde Redsail. Ettinmoor and the two-headed Grum-and-Grim. Wyrmfell and Hrimfang, the frost-wyrm, who flies.

TORCS AND HEIRLOOMS
Keep the hall standing for a bronze torc, meet the king's charter for silver, and earn enough renown for gold. Torcs open the next shire and unlock five heirlooms. The hall of records keeps the name of every hero who reached the third level.

MADE IN CODE
Every sprite is drawn in code, pixel by pixel, and the music and sounds are synthesised as you play.

No ads. No accounts. No tracking. Works offline.

## What's new
First release.

## Review notes (App Store)
Purpose and audience: a single-player city-building game for a general audience. There is no user-generated content, no chat and no multiplayer.

Access: No account, login or setup. Launch the app and tap PLAY, then MEADOWHAM, then BEGIN THE REIGN. Tap a patch of meadow, tap a building, tap RAISE. A reign takes about five minutes; the other four shires open one by one as each is finished with the hall standing.

Purchases: none. The app sells nothing.

External services: none. The app makes no network requests. There are no analytics or third-party SDKs. The only link out is Settings → PRIVACY POLICY, which opens our policy page in the browser.

Regions: the app works the same in every region.

Regulated or third-party material: none. All art, music and sound are original and generated in code.

## Age rating answers
Everything "none" except:

- Cartoon or fantasy violence: infrequent/mild. Tiny pixel heroes fight wolves, raiders, giants and a wyrm; buildings burn. No blood.
- Alcohol, tobacco or drug use or references: infrequent/mild. The burh has an alehouse and a mead hall; nobody is shown drinking.
- Horror or fear themes: infrequent/mild. Barrow-wights haunt houses.

`tools/release/asc-listing.mjs` still declares all three as NONE: match it to this list before running it.

## Screenshots
`node tools/release/screenshots.mjs` (against `npx vite --port 5141`) writes `store/screenshots/ios` (1290×2796, the 6.9" slot), `store/screenshots/ipad` (2048×2732) and `store/screenshots/android` (1080×1920). The sim bot plays each shot's moment.

## Play feature graphic (1024×500)
`node tools/release/feature-graphic.mjs` (same dev server) composes `store/screenshots/feature-graphic.png` from the Android screenshots and the game's logo.
