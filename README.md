# Daju: City of a Hundred Billion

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
- **16 named landmarks**: Daju's rental, bus stop, Jinghai Tower (18 floors,
  helipad), Pawprint Café, Morning Market, Riverside Park, Rainbow Bridge,
  East Food Street, Kitten School, Grandpa's Bank, Jinghai Library,
  Paw Power Gym, Starlight Cinema, Metro Station, Riverside Harbor and
  Grandpa's Ferris Wheel — with minimap icons, discovery toasts, English display-lettered
  street signs and neon signs after dark.
- **Cross it your way**: walk, sprint (stamina), or ride Daju's bicycle
  (F to mount/park, bell included). Click to set a waypoint; scroll to zoom.
- **Living city**: 26 cars that brake for you, 7 sailboats on the river,
  16 named animal citizens who wander and talk, 24 ambient pedestrians,
cars, taxis, buses and trucks in traffic, a day/night clock with
  sunset grading, lit windows, glowing lamps and night fireworks over the
  Ferris wheel, passing rain showers, clouds, birds, drifting leaves and a
  synthesised music loop.
- **Story**: a nine-quest chain with dialogue, a golden street-route guide
  and rewards — clock in, hear the news, buy fish, deliver across the river,
  help Granny Turtle, study Grandpa's ledger, train at the gym, ride the
  Ferris wheel at dusk, and sign at the bank with the right paw.
- **Systems**: bicycle with bell and stamina sprint, click-to-walk waypoint,
  scroll zoom, metro fast-travel (E at the station), harbour fishing mini-game
  (E at the pier), landmark discovery (16), milestone toasts, pause/mute.
- **Economy**: earn yuan from quest rewards, golden fish cans and harbour
  fishing; spend it at four shops — Pawprint Café latte, gym protein shake,
  cinema popcorn, scallion noodles — for stamina refills and timed speed
  boosts. A junior clerk's budget, simulated honestly.
- **Achievements**: 12 optional goals (Fish-Can Fan, City Explorer, River
  Angler, Metro Cat, Secret Garden, The Heir…) tracked in the HUD, plus a
  graded ending (S/A/B/C day grade) from cans, landmarks, achievements
  and savings.
- **Journal & save**: Tab opens Daju's journal (quest log + achievement
  board); K saves the day to localStorage, L reloads it; quest completion
  autosaves. District entry toasts name each neighbourhood as you cross it.
- **Feel**: camera lookahead and quest-complete screen shake, footstep
  dust, bicycle speed lines, braking traffic, blinking/blushing citizens.
- **Hidden content**: Grandpa's secret garden — an unmarked flower arch in
  Riverside Park with a lucky ¥88 — rewards players who wander off-route.
- **Collectibles**: 50 golden fish cans hidden along the streets, rooftops
  routes and riverbanks.

## Controls

| Input | Action |
|---|---|
| WASD / Arrow keys | Move |
| Shift | Sprint / pedal hard |
| F | Mount or park the bicycle |
| E | Talk / advance dialogue / fish at harbour / ride metro |
| Mouse click | Set waypoint (or talk to a nearby citizen) |
| Mouse wheel | Zoom |
| Tab / J | Quest journal + achievements |
| K / L | Save / load the day |
| M | Mute |
| P / Esc | Pause |

## Code layout

- `game/index.html` — page shell; everything else is ES modules.
- `game/src/config.js` — world tuning, palette, seeded PRNG.
- `game/src/world.js` — deterministic city generation (buildings, trees,
  props, collectibles) and collision queries.
- `game/src/story.js` — quest chain, NPC cast and dialogue.
- `game/src/render.js` — 2.5D oblique-projection renderer (extruded buildings, long shadows, depth haze), HUD, minimap, overlays.
- `game/src/audio.js` — WebAudio-synthesised music and sound effects.
- `game/src/systems.js` — meta-systems: district lookup, day grade,
  save/load; achievements and shops are data in `story.js`.
- `game/src/main.js` — game loop, input, simulation, screenshot staging
  (`?shot=city|quest|bike|night`).
- `main.ts` + `vendor/makefun-game.ts` — make.fun entry program: copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.

All art, names, story and sound are original and generated in code.
MIT licensed.
