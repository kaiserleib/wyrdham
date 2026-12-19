# Wyrdham

Wyrdham is a pocket city builder. You are the reeve of a new burh in a fantasy England that never met the Normans: thatch and timber, mead halls, round shields, rune stones, and things in the barrows that should have stayed there. You tap a plot of land and pick what to raise on it. Your folk do everything else: they move in, farm, fish, brew, pay their tithe, grumble at the moot, and improve their own houses when the neighbourhood is good enough.

Heroes drink in your lodges and go out to fight what comes over the ridge, but only when they feel like it or when you nail silver to a bounty post. A reign lasts five to eight years of four short seasons, a minute a year, and ends when the shire's named terror arrives in the last autumn and has to be outlasted until Yule. What stands next to what decides whether the burh is still standing afterwards.

It is played with one thumb, in portrait, in a browser or installed to a phone's home screen. All of the art and all of the sound are generated in code: sprites are pixel maps written in the source, and the music and effects are synthesised while the game runs. The repository holds no image or audio files.

## How to play

1. **Tap a plot.** An empty patch of meadow opens the build drawer.
2. **Pick a building.** Its card says what it costs, what it does and what it wants nearby.
3. **Tap RAISE.** The clock stops while a drawer or card is open, so take your time.

Everything works by nearness. A farm grows more beside water. A woodcutter cuts the forest touching it. You only ever build a cot: when the town is fed and a well stands within two plots it becomes a croft by itself, and with an alehouse and a minster within three it becomes a longhouse. Winter stops the farms and burns wood, so it is paid for in autumn.

The bar at the bottom has three buttons:

- **DOOMS**: four laws you can proclaim, each with a cost and a wait. Feast (food for mood), Call the Fyrd (the workers fight for a while), Pay the Geld (silver turns raiders round), Double Tithe (silver now, grumbling after).
- **SPEED**: 1× or 2×.
- **CHARTER**: the king's goals for this shire, your renown, and how the Ceorls, the Thegns and the Monks feel about you.

**Bounties.** A warrior lodge or a hunter's hide brings a named hero who lives in the burh and defends it when something comes close. You don't command heroes. To send them out, tap a lair or a foe and post silver on it; they go if the price is right.

Each autumn one faction brings a petition to the moot, and you answer with one of two buttons. A promise kept pays; a promise broken costs more than saying no.

The reign is lost early if the mead hall falls or the last of the folk leave. Keep the hall standing through the terror to the last Yule and the king gives a bronze torc; meet the charter as well for silver; earn enough renown too for gold.

| | Select | In a sheet | Pause |
|---|---|---|---|
| Touch | Tap a plot, a lair, a foe or a hero | Tap a button; tap outside or ✕ to close | Pause button, top right |
| Mouse | Click | Click | Esc / P |
| Keys | Arrows or WASD move the cursor, Enter or Space selects | Arrows, Enter, or 1–9 and 0 for the nth button; Esc closes | Esc / P |

Also on keys: D opens Dooms, C the Charter, F toggles speed.

## The ten shires and the Wyrdmark

A bronze torc in one shire opens the next. The first five teach the game: each has a chain of errands from Wuffa, the old reeve, that brings its new buildings into the drawer as their troubles arrive. The next five turn those troubles against each other over longer reigns.

| Shire | The land | The trouble | The terror |
|---|---|---|---|
| Meadowham | Good river land | Wolves in winter | Greyback, the wolf-king |
| Barrowdown | Dry chalk, one pond, a barrow | Wolves and barrow-wights | The Barrow-King |
| Saltmere | The coast and a river mouth | Raiders in summer | Skarde Redsail |
| Ettinmoor | Rock, a cave, little wood | Ettins in autumn, wights | Grum-and-Grim |
| Wyrmfell | A bit of everything | All of it | Hrimfang, the frost-wyrm |
| Fenwick | Fen and channels, a barrow on an isle | Wights, then raiders | The Fen-King |
| Holloway | One clearing in deep wood | Two wolf dens, an ettin | Greyback's Dam |
| Twyford | A river with two fords | A landing at each end, wolves | Skarde Redsail |
| Grimsdyke | An old wall with one gate | Two ettin caves, wights | Grum-and-Grim |
| Kingsburh | The king's own, held eight years | Every trouble at once | Hrimfang, the frost-wyrm |

A bronze torc in Kingsburh opens **the Wyrdmark**: lands generated from a six-digit seed, the same land for the same seed on every device. Type a seed or roll one, pick a depth (each depth won with silver opens the next, harder one), and the judgement shows the seed so a good land can be passed on.

**Factions.** The Ceorls, the Thegns and the Monks each want three things, judged every season and shown on the Charter. Their favor drifts down unless it is earned; in favor they work, fight and tithe better, out of favor they do the opposite, and favor above the middle counts as renown at the end.

**Oaths.** Each spring the moot offers one oath per faction, priced in renown. A kept oath pays its price at the judgement; a broken one costs half.

Torcs unlock ten heirlooms, small standing gifts for later reigns. A reign carries three of them (four and then five as the torcs mount), chosen on the Heirlooms screen. The reeve earns a title as the torcs mount, and the hall of records keeps the name of every hero who reached the third level.

## Run it

Needs Node 22.12 or newer.

```
npm ci
npm run dev        # http://localhost:5173, also reachable from a phone on the same network
```

Other commands:

```
npm run build      # type-check and build to dist/
npm run test       # unit and headless simulation tests (Vitest), a few seconds
npm run test:sim   # only the simulation tests: bots play every shire
npm run lint       # eslint + prettier --check
npm run e2e        # Playwright smoke test in a real browser
```

To try the production build as it is hosted, under a sub-path:

```
npm run build && npx vite preview --base /wyrdham/
```

Dev pages (dev server and build): `/tools/gallery.html` (palettes, fonts, every sprite, the interface kit) and `/tools/audio.html` (every sound effect and song).

## Dev flags

Query-string flags, in dev builds only (except `?seed`):

| Flag | Effect |
|---|---|
| `?seed=XXXX` | Seed for the reign's random numbers (also works in the production build) |
| `?shire=<id>` | Start in a shire by id: `meadowham`, `barrowdown`, `saltmere`, `ettinmoor`, `wyrmfell`, `fenwick`, `holloway`, `twyford`, `grimsdyke` or `kingsburh` |
| `?wyrd=<seed>&depth=<n>` | Start in the Wyrdmark land of that seed at that depth |
| `?t=N` | Jump `N` seconds into a reign that a bot has played up to there |
| `?save=fresh` / `?save=all` | A throwaway save: a new player, or one with everything unlocked |
| `?god` | The hall can't be hurt and the folk never leave |
| `?mute` | Start silent |
| `?debug` / `?perf` | Hitboxes and the frame-time readout / the readout's numbers only |
| `?h=480` | Force the logical screen height (400 to 520) |

Moments the store screenshots and ad clips are taken from:

| URL | Moment |
|---|---|
| `?shire=meadowham&t=44` | The first winter falling |
| `?shire=meadowham&t=200` | A grown street of crofts in summer |
| `?shire=saltmere&t=140` | A summer raid landing |
| `?shire=saltmere&t=336` | Skarde Redsail ashore |
| `?shire=wyrmfell&t=336` | Hrimfang over the burh |
| `?shire=grimsdyke&t=396` | Grum-and-Grim at the dyke |
| `?wyrd=271828&depth=3&t=200` | A Wyrdmark burh in its fourth summer |

## Project layout

`docs/design.md` is the game, `docs/tech-stack.md` the architecture, contracts, flags and hooks, `docs/art-direction.md` the pixel art rules, and `docs/mobile.md` the PWA, the Capacitor shells and store release. The tickets that built it are in `tickets/`. The game's name and ids live in `game.config.json`.

The web build is an installable PWA that works offline: `tools/pwa/` renders the app icons from the game's sprites and writes the service worker. Pushing to `main` runs lint, the tests and the build, then deploys `dist/` to GitHub Pages. The privacy policy is `public/privacy.html`: no accounts, no ads, no tracking, and the save stays on the device.
