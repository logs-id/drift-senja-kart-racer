# 🏎️ Drift Senja — Balapan Kart Pantai Senja

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/logs-id/drift-senja-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/logs-id/drift-senja-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original sunset kart racer. Eight karts line up on the grid at
**Sirkuit Pantai Senja** — a seaside circuit of headland climbs, a
lantern-lit hairpin under the lighthouse, harbour straights and a
checkered finish line under a bulb-strung gantry. You start last, in
position 8. Three laps later, somebody crosses first. Make it you.

## The race

- **Track** — a full pseudo-3D circuit (960 segments) with curves,
  hills, rumble strips, boost pads, grandstands, palms, beach umbrellas
  and a lighthouse, all drawn in code on canvas at dusk.
- **Grid start** — 8 karts, red start lights, 3-2-1-GO. Seven named
  rivals (Raka, Sinta, Bimo, Dewi, Agus, Maya, Joko) with rubber-band AI,
  racing lines and a habit of dropping mango peels when you're close.
- **Items you pick up** — glowing `?` boxes hand out 🔥 Turbo,
  ⭐ Bintang Senja (invincible), 🛡️ Perisai (shield) and
  🥭 Kulit Mangga (drop it behind you). Trailing racers get stronger
  help. Plus 🪙 Senja coins to collect and ⚡ boost pads on corner exits.
- **Drift boost** — hold **Shift** while steering to drift and charge
  the meter, release for a burst of speed.
- **Lap counter & finish** — HUD shows LAP 1/3 → 3/3, live position
  (1–8), race clock, best lap, speedometer, item slot and a minimap
  with every kart on it. Crossing the line after lap 3 ends the race
  with a results table and confetti.

## How to play

- **↑ / W** accelerate · **↓ / S** brake · **← → / A D** steer
- **Shift + steer** drift, release for boost · **Space** use item
- **Mouse** — click *MULAI BALAPAN*, hold to accelerate and lean toward
  the side you hold, click the item slot to use an item
- **P / Esc** pause · **R** restart · **M** mute

All art is drawn in code and every sound (engine, pickups, countdown,
fanfare) is synthesized with WebAudio — no external assets, no network.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
# or just open game/index.html in a desktop browser
```

Hand-in (copies `game/` + `screenshots/` to the output dir and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/config.js` — constants, racers, item definitions
- `game/src/track.js` — circuit building, scenery, pickups, minimap
- `game/src/game.js` — race simulation: physics, AI, items, laps, finish
- `game/src/render.js` — sky, projected road, HUD, title/finish panels
- `game/src/sprites.js` — karts, item boxes, coins, scenery, gantry
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized engine and effects
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — bootstrap and main loop
- `main.ts` — hand-in program · `vendor/makefun-game.ts` — make.fun kit

MIT licensed. Built for the make.fun kart racer bounty.
