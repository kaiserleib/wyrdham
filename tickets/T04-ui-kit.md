# T04 — UI kit: vellum panels, buttons, icons, sheets, logo
Status: done
Wave: 1 · Depends on: T00 · Blocks: T11, T17, T19

## Goal
The illuminated-manuscript interface as reusable pieces: panel and button drawing, every icon, the sheet (slide-up panel with hit-tested buttons) that all in-reign menus are built from, the restyled scaffold menus, and the title logo.

## Owns
- `src/ui/kit.ts`, `src/ui/sheet.ts` and their tests
- `src/ui/draw.ts`, `src/ui/logo.ts` (restyle)
- `src/art/icons.sprites.ts`, `src/art/ui.sprites.ts` (import from `src/art/index.ts`)
- `tools/sections/kit.ts`, `tools/sections/menus.ts`

## Read first
- `CLAUDE.md`, `tickets/README.md` → "Rules for every ticket"
- `docs/tech-stack.md` → Contracts (all of it: commands, World, modules, who owns which state)
- `docs/art-direction.md` → Palette, "Icons and UI (T04)", Typography, UI
- `docs/design.md` → Playfield (sheets), Menus and flow
- `src/ui/*` as it stands (menu model, `MenuScene`, `drawPanel`, `drawButton`), `src/gfx/font.ts`, `src/engine/scene.ts` (`ScenePointer`)

## Requirements
1. **Icons.** Define every id in art-direction → "Icons and UI (T04)": resources, mood faces, seasons, faction badges, `icon_torc_0..3`, four doom icons, five heirloom icons, `icon_bld_<kind>` for each of the 13 buildable kinds (13×13, a reduced building), controls (`icon_pause` exists; restyle to ink), `ui_knot`, `ui_shield`, `ui_logo_helm`. Keep `ui_cursor`.
2. **`src/ui/kit.ts`**: pure drawing helpers on a `Renderer` in buffer coordinates: `panel(r, x, y, w, h)`, `button(r, rect, label, state)` with states `normal | pressed | disabled | primary | danger | focus` exactly as art-direction → UI describes, `iconText(r, icon, text, x, y)`, `bar(r, x, y, w, h, frac, color)`, `wrapText(str, maxChars): string[]`, and the colours (`INK_TEXT`, etc.). Text on vellum has no shadow.
3. **`src/ui/sheet.ts`**: the building block for every in-reign menu. A `Sheet` is `{ id, height, modal?: boolean, buttons: SheetButton[], draw(r, top), onButton(id) }` where a `SheetButton` is `{ id, x, y, w, h, label, icon?, state, sub? }` positioned relative to the sheet's top-left. `class SheetHost` owns at most one open sheet: `open(sheet)`, `close()`, `current`, `top` (the animated y of its top edge; slides in over 180 ms from the bottom of the buffer, ease-out), `update(dtSeconds)`, `draw(r)`, `pointer(e: ScenePointer): boolean` (true if consumed; press-then-release on the same button fires `onButton`; a `down` outside a non-`modal` sheet closes it and returns false so the tap falls through), `nav(dx, dy)` / `confirm()` / `pick(n)` for keys with a visible focus frame, and `items()` returning `{ id, x, y, w, h }[]` in buffer px for the dev hook. Sheets are drawn with `kit.panel` plus a gold tab on the top edge and a `icon_close` ✕ button at top-right unless `modal`. Time comes from `update(dt)`, never from the world (the sim is stopped while a sheet is open).
4. **Restyle the scaffold menus** by changing `src/ui/draw.ts` (`drawPanel`, `drawButton`, colours) to the vellum look, so Title, Pause, Settings and Results change without touching the scenes. Keep every exported name and signature.
5. **Logo** (`src/ui/logo.ts`): "WYRDHAM" in hand-drawn uncial-style capitals (a sprite or a glyph table of your own; not the UI font) in `GOLDLEAF` with an `INK` outline, over `ui_logo_helm`. Keep the exported draw function's name and signature so `TitleScene` still works.
6. Gallery section `kit`: every icon at 1× and 3×, a panel, each button state, a sample sheet you can open and click (with the slide), the logo.

## Tests
Unit tests for `wrapText`, for `SheetHost` (open/close timing, hit testing, press-release semantics, outside-tap closes a non-modal sheet but not a modal one, key navigation order, `items()`), and that every icon id is defined at its size.

## Acceptance criteria
- [x] Every listed icon id exists
- [x] `SheetHost` passes its tests and the gallery sheet slides, highlights and fires
- [x] Title, Pause and Settings show the vellum style (check `npm run dev`, port 5104, `?mute`)
- [x] The UI font glyphs are unchanged
- [x] build, test, lint pass; committed

## Out of scope
The top bar, bottom bar and the actual sheets (T11, T17). New scenes (T19).

## Contracts touched
None.

## Contract changes
None of the five contract files changed. Outside my Owns paths, two additive edits:
- `src/ui/index.ts`: exports the kit as a namespace (`kit`), the types `ButtonState` and `Rect`, and `SheetHost`, `Sheet`, `SheetButton`, `SheetItem`, `SheetSound`, `SheetHostOpts`, `CLOSE_ID`, `CLOSE_HIT`, `SHEET_IN`, `SHEET_OUT`, `SHEET_MAX_H`. Later tickets may only import a folder's `index.ts`, so the kit has to be there.
- `src/art/index.ts`: imports `./ui.sprites` (the ticket asks for this).

Sprite ids are a contract; these differ from the table in art-direction.md and the table should be updated (I did not edit the doc, it is not mine):
- `ui_knot` has **2 frames** and is anchored at its **top-left pixel**, not its centre. The renderer can only flip in x, so frame 1 is the knot upside down for the bottom corners. Use `kit.panel`, or draw frame 0/1 at the left edge and the same with `flipX` at `x + w`.
- `ui_shield` has **3 frames**: madder, woad and green boards, so the three bottom-bar buttons can differ. Frame 0 is the one the doc describes.
- `icon_pause` is now 9×9 (was 7×7). The play UI draws it by its centre, so nothing moved.
- `ui_cursor` is redefined in `src/art/ui.sprites.ts` (madder with an ink outline). The scaffold's definition in `src/gfx/ui.ts` is still there and is overridden; nothing draws it today.

## Notes

### What to import
`import { kit, SheetHost, type Sheet, type SheetButton } from '../../ui'` (or `src/ui`). `kit.ts` and `sheet.ts` need no DOM, audio or world, so they are safe in headless tests; `src/ui/kit.test.ts` has a recording renderer you can copy to test a layout.

### `kit` (`src/ui/kit.ts`)
All coordinates are whatever the Renderer is set to. Menus, the play UI and sheets zero `r.offsetY` and the shake first, so for them it is buffer px.

| Call | What it does |
|---|---|
| `kit.panel(r, x, y, w, h, knots?)` | Ink frame, vellum fill, a fine inner rule at 2 px, `ui_knot` at the corners. `knots` is a mask of `KNOT_TL / TR / BL / BR` (default all). Under 22 px a side it draws no knots. |
| `kit.button(r, rect, label, state, opts?)` | `state`: `normal`, `pressed`, `disabled`, `primary` (gold), `danger` (madder, light text), `focus` (normal plus the madder frame). `opts`: `{ pressed, focus, icon, sub, subColor }`, which is how you press or highlight a primary or danger button. `icon` is a sprite id drawn left of the label, or centred if the label is empty. `sub` is a second line in the small font. A label too wide for the plate is drawn in the small font. A disabled button never looks pressed. |
| `kit.text(r, str, x, y, color?, align?, font?)` | Ink, no shadow. **Use this for anything on vellum**; `r.text` shadows by default. |
| `kit.iconText(r, icon, str, x, y, color?, font?)` | Icon with its top-left at (x, y), text 2 px to its right, centred on the icon. Returns the x just past the text, so a row is `x = kit.iconText(...) + 8`. |
| `kit.icon(r, id, x, y, alpha?)` | A centre-anchored sprite by its top-left. |
| `kit.bar(r, x, y, w, h, frac, color)` | Ink frame, shaded trough, fill. Any `frac` above 0 shows at least 1 px. |
| `kit.rule(r, x, y, w)` | A thin divider with a diamond in the middle. |
| `kit.wrapText(str, maxChars)` | Word wrap by character count; cuts a word longer than a line; `\n` forces a break. About 42 characters of the UI font fit a 216 px column. |

Colours: `INK_TEXT`, `INK_SOFT` (captions), `INK_FAINT` (the "ink at 40%" of disabled things), `LIGHT_TEXT` (on madder or ink), `GOLD_TEXT`, `RED_TEXT` (a cost you can't pay), `GREEN_TEXT`, `BLUE_TEXT`, plus `PANEL_FILL`, `PANEL_LINE`, `BUTTON_FILL`, `BUTTON_LIP`, `BAR_BACK`, `FOCUS`.

### Sheets (`src/ui/sheet.ts`)
A `Sheet` is `{ id, height, modal?, buttons, draw(r, top), onButton(id), onClose?() }`. A `SheetButton` is `{ id, x, y, w, h, label, icon?, state, sub?, dim? }`, positioned from the sheet's top-left.

```ts
const host = new SheetHost({ sound: (s) => sfx(MAP[s]) }); // 'open' | 'close' | 'move' | 'press'
host.layout(pfTop + 400, r.height);  // where sheets rest, and the buffer height (tall phones)
host.open(sheet); host.close(); host.current; host.top; host.settled;
host.update(dtSeconds);              // real time: the sim is stopped while a sheet is open
if (!host.pointer(e)) { /* the tap is the map's */ }
host.nav(dx, dy); host.confirm(); host.pick(n); host.items(); host.draw(r);
```

Decisions that are not in the ticket text:
- **Draw order is panel, buttons, then `sheet.draw`**, so a sheet can paint over its own buttons. A Dooms row is a button with an empty label and the row's text drawn on top in `draw`.
- **Buttons are read every frame.** Change a label or state in place (RAZE to RAZE?, a cooldown ticking) and it shows; no need to reopen.
- **`dim: true`** draws a button as disabled but leaves it pressable. The build drawer needs it: a kind you can't build is dimmed, yet tapping it must show the card that says why. `state: 'disabled'` is truly dead: no press, no focus, `pick` returns false.
- **`onClose`** fires for the ✕, a tap outside and `close()`. It does **not** fire when `open()` replaces an open sheet, so selecting another plot does not clear the selection you just made. A replaced sheet slides from the old height to the new one.
- **Input uses the resting position**, also during the 180 ms slide, so a quick tap or a bot clicking `items()` lands on the button. `items()` returns resting rects in buffer px, with the ✕ last as `{ id: 'close' }` (`CLOSE_ID`); a modal sheet lists none.
- **The ✕** is a 16×17 button at the sheet's top-right, where a non-modal sheet has no knot. Its tap target is the 28×28 corner (`CLOSE_HIT`): keep buttons and text out of it.
- **A tap outside a non-modal sheet** closes it and `pointer` returns false for that `down` and for the `up` that follows, so the same tap selects the plot under it. A modal sheet swallows everything.
- **Closing is animated** (120 ms, `SHEET_OUT`): `current` is null at once, but `top` keeps moving to the buffer's bottom and `draw` keeps drawing the sheet until it is gone. Drive the map slide from `host.top` and it eases back by itself.
- **The focus frame shows only after a key is used.** The first arrow or Enter just shows it on the first live button; it does not move or fire. A touch hides it again. `pick(n)` is 1-based in `buttons` order; pass 10 for the `0` key.
- The host makes no sound and emits nothing. Map `sound` to `sheet_open`, `sheet_close`, `ui_move`, `ui_confirm`.
- The panel is drawn down to `bufferH`, so on a tall phone the band under the playfield is vellum, not a gap.
- `SHEET_MAX_H` (210) is exported but not enforced.

### Menus (`src/ui/draw.ts`)
Every name and signature is kept. What changed in meaning:
- `drawPanel`'s `accent` and `drawButton`'s `t` are ignored.
- A focused menu item is gilded (the primary look) with the madder frame. Focus starts on a menu's first item, so PLAY, RESUME and RETRY read as the main action.
- `drawBigText` / `bigTextCanvas` draw **no outline by default** (`NO_OUTLINE`); a 1 px outline clogged the thin font on vellum. Pass a colour to get one. `BANDS_CYAN` is now woad and `BANDS_PINK` madder.
- `drawBackdrop` is a framed vellum page on ink with a 12 px ink strip at the bottom, where TitleScene's version tag sits. It does not animate.
- The scenes' neon `PINK.light` label colour is mapped to madder inside `drawButton`.

**Left for T19, and visibly wrong today:** the scenes call `r.text` directly for a few lines (Settings' reset warning, the Results labels, the title's BEST line). `r.text` shadows in black by default, so on vellum those lines look smeared. I could not fix that without touching the scenes. `DIM` is set to full ink for now because a lighter colour over a black shadow read worse. T19 should draw them with `kit.text`, then set `DIM` to `kit.INK_SOFT`. TitleScene's version tag is still the scaffold's purple.

### Logo (`src/ui/logo.ts`)
`drawLogo`, `logoCanvas`, `logoLines` and `LOGO_SCALE` keep their signatures; `LOGO_SCALE` is now 2. The canvas is 207×115: `ui_logo_helm` at 2×, with the name under it in its own 14-row capitals (`LOGO_GLYPHS`: W, Y, R, D, H, A, M), gilded, outlined in ink. The name still comes from `game.config.json`; a name with a letter outside that table falls back to the UI font at 3×.

### Icons
All 47 icon ids and the four `ui_` sprites are in the gallery's **Kit** section at 1× and 3× on vellum. Icons are outlined in ink, not in their own ramp, because they sit on cream. `icon_bld_*` were drawn from the art-direction descriptions before T02's buildings existed; whoever integrates should put them side by side and fix any that no longer match.

### Verified
- `npm run build`, `npm run test` (400 pass), `npm run lint`, `npm run e2e` (6 pass, `E2E_PORT=5154`).
- By eye, from Playwright screenshots: the gallery Kit section (widgets, every icon, the logo on three grounds), and the real Title, Settings, Settings reset, Pause and Results at 390×844.
- The gallery sheet driven by pointer and keys: tap fires, arrows move the frame, Enter and number keys fire, a tap outside and the ✕ close it. Its top edge was sampled per frame sliding in and out.

### Not verified
- No real phone: tap sizes and the look on a device are unchecked.
- A tall buffer (`?h=480`) is covered by a unit test of `layout()` only, not by eye.
- The logo fallback for another game name was not rendered.
