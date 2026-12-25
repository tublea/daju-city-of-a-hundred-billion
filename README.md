# Daju: City of a Hundred Billion （大橘 · 百亿之城）

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/tublea/daju-city-of-a-hundred-billion/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/tublea/daju-city-of-a-hundred-billion/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world browser game built for the make.fun bounty
"Make the best open world game". No build step, no dependencies, no network
requests: serve `game/` with any static server and open it in desktop Chrome.

Daju is a fresh-graduate orange tabby clerk (white shirt, dark blue tie,
employee badge, canvas bag) who rents a room in Old Town, Jinghai City.
This morning his boss's agent told him his grandfather left him **one
hundred billion** — or he can sign the coward clause and take ten million.
He refused. Now he must pass Grandpa's trials of independent living,
starting today.

## The world

- **Jinghai City**, 3600×2600, four districts: Old Town, Office Core,
  Riverside and the East Bank, split by a river crossed at five road bridges
  (the middle one is the Rainbow Bridge).
- **10 named landmarks**: Daju's rental, bus stop, Jinghai Tower (18 floors,
  helipad), Pawprint Café, Morning Market, Riverside Park, Rainbow Bridge,
  East Food Street, Kitten School and Grandpa's Bank — with minimap icons,
  discovery toasts and street signs.
- **Cross it your way**: walk, sprint (stamina), or ride Daju's bicycle
  (F to mount/park, bell included). Click to set a waypoint; scroll to zoom.
- **Living city**: traffic that brakes for you, 8 named animal citizens who
  wander and talk, a day/night clock with lit windows and glowing lamps,
  passing rain showers, drifting leaves and a synthesised music loop.
- **Story**: a six-quest chain with dialogue, a golden street-route guide
  and rewards — clock in, hear the news, buy fish, deliver across the river,
  help Granny Turtle, and sign at the bank with the right paw.
- **Collectibles**: 30 golden fish cans hidden along the streets.

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Move |
| Shift | Sprint / pedal hard |
| F | Mount or park the bicycle |
| E | Talk / advance dialogue |
| Mouse click | Set waypoint (or talk to a nearby citizen) |
| Mouse wheel | Zoom |
| M | Mute |
| P / Esc | Pause |

## Code layout

- `game/index.html` — page shell; everything else is ES modules.
- `game/src/config.js` — world tuning, palette, seeded PRNG.
- `game/src/world.js` — deterministic city generation (buildings, trees,
  props, collectibles) and collision queries.
- `game/src/story.js` — quest chain, NPC cast and dialogue.
- `game/src/render.js` — oblique top-down renderer, HUD, minimap, overlays.
- `game/src/audio.js` — WebAudio-synthesised music and sound effects.
- `game/src/main.js` — game loop, input, simulation, screenshot staging
  (`?shot=city|quest|bike|night`).
- `main.ts` + `vendor/makefun-game.ts` — make.fun entry program: copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.

All art, names, story and sound are original and generated in code.
MIT licensed.
