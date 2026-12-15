# T04 — UI kit: vellum panels, buttons, icons, sheets, logo
Status: todo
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
- [ ] Every listed icon id exists
- [ ] `SheetHost` passes its tests and the gallery sheet slides, highlights and fires
- [ ] Title, Pause and Settings show the vellum style (check `npm run dev`, port 5104, `?mute`)
- [ ] The UI font glyphs are unchanged
- [ ] build, test, lint pass; committed

## Out of scope
The top bar, bottom bar and the actual sheets (T11, T17). New scenes (T19).

## Contracts touched
None.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
