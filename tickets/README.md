# Tickets

Each ticket is a self-contained brief for one subagent. Tickets inside a wave run **in parallel**, each in its own git worktree; the coordinator merges a wave before starting the next.

## Waves

```
Wave 0  T00 contracts, content tables, module stubs            (coordinator; done)

Wave 1  T01 land            T02 building art    T03 walker art
        T04 UI kit          T05 works           T06 folk
        T07 audio           T08 save            T09 content

Wave 2  T10 town view       T11 play UI         T12 moot
        T13 foes + director T14 heroes + towers T15 rules
        T16 fx + juice

Wave 3  T17 sheets          T18 terrors         T19 menus + flow

Wave 4  T20 integration, bots, balance   then   T21 PWA + ship readiness  ∥  T22 e2e + perf

Version 1.1 (docs/design.md → "Version 1.1: the long reign"; tickets/WAVE5-NOTES.md)
Wave 0  T00b contracts for 1.1                                  (coordinator)
Wave 5  T23 favor    T24 oaths    T25 errands    T26 new shires
        T27 Wyrdmark generator    T28 meta + save v3
Wave 6  T29 menus    T30 bots + balance
Wave 7  integration, e2e, docs, ship                            (coordinator)
```

| ID | Title | Depends on | Status |
|---|---|---|---|
| T00 | Contracts, content tables, module stubs | — | done |
| T01 | Land: terrain, seasons, cursor, reach | T00 | done |
| T02 | Building sprites | T00 | done |
| T03 | Folk, heroes, foes, terrors, lairs sprites | T00 | done |
| T04 | UI kit: panels, buttons, icons, sheets, logo | T00 | done |
| T05 | Works: building, staffing, production | T00 | done |
| T06 | Folk: eating, mood, arrivals, houses, tithe | T00 | done |
| T07 | Sound effects and music | T00 | done |
| T08 | Save data | T00 | done |
| T09 | Content: shires, petitions, names, lines | T00 | done |
| T10 | Town view | T01, T02, T03 | done |
| T11 | Play UI | T04, T05, T06 | done |
| T12 | Moot | T05, T06, T09 | done |
| T13 | Foes and the director | T05, T06, T09 | done |
| T14 | Heroes, bounties, fyrd, towers | T05, T06, T09 | done |
| T15 | Rules: charter, renown, endings | T05, T06, T09 | done |
| T16 | FX and juice | T01, T07 | done |
| T17 | Sheets, chronicle, counsel | T10, T11, T12, T14, T15 | done |
| T18 | The five terrors | T13, T14 | done |
| T19 | Menus and flow | T04, T08, T11, T15 | done |
| T20 | Integration, bots, balance | waves 1–3 | done |
| T21 | PWA, icons, README, ship readiness | T20 | done |
| T22 | e2e and performance | T20 | done |
| T00b | 1.1 contracts: shire in play, reign length, oaths, errands, counters | T22 | done |
| T23 | Factions that matter | T00b | done |
| T24 | Oaths | T00b | done |
| T25 | Errands and the tutorial | T00b | done |
| T26 | Five new shires (and T26b: their errand chains meet T25's rules) | T00b | done |
| T27 | The Wyrdmark generator | T00b | done |
| T28 | Meta: save v3, heirlooms, slots, titles, ladder | T00b | done |
| T29 | Menus for 1.1 | T24, T27, T28 | done |
| T30 | Bots and balance for 1.1 | wave 5 | done |

## Rules for every ticket

1. Read `CLAUDE.md`, `docs/design.md`, `docs/tech-stack.md` (especially Contracts and Rules of the road), `docs/art-direction.md` if you draw anything, your ticket, and the wave notes file it names.
2. Stay inside your ticket's **Owns** paths. Everything else is read-only. If you truly need a change elsewhere, make the smallest additive change and list it under "Contract changes" in your ticket file.
3. Code against the contracts as written. If a contract is wrong, say so in your ticket's notes rather than working around it silently.
4. Your module's stub already exists in `src/game/<name>/index.ts` and is already in `src/game/modules.ts`. Replace the stub; don't touch the module list.
5. `node` and `npm` are not on PATH on this machine. Start every shell command with `export PATH=/Users/kaiser/actions-runner/externals/node24/bin:$PATH;`. Never run `npm install`.
6. Sprite ids: `tests/ids.test.ts` skips prefixes listed in `UNDRAWN_PREFIXES` until their art lands. An art ticket removes its own prefixes from that list (a one-line edit, allowed).
7. Every sfx you emit must use an id from `docs/design.md` → Audio. An unknown id is silent, so emit it even if the preset has not merged yet.
8. Done means: `npm run build`, `npm run test` and `npm run lint` all pass (`npm run format` fixes style); the acceptance boxes are ticked (an unticked box says honestly what was not verified); the ticket's `Status:` says `done`; Notes documents the API you built for later tickets; your work is **committed** on your branch (message starting with the ticket id); and your final message lists what you built, contract changes, and follow-ups.
9. Don't push, don't touch other branches, don't install dependencies.
