# Meridian Drift

A complete, original space exploration game. Pilot the survey skiff
*Kestrel* through the Meridian Reach: chart 5 planets, catalogue 3
anomalies, and earn 600 credits before the 6-minute mission window closes.

## How to play

- **WASD / arrows** — thrust (the ship drifts, so burn in bursts)
- **Space** — retro brake
- **E** — scan the nearest uncharted planet or anomaly in range
- **Click** — set an autopilot waypoint; click a body in scan range to scan it
- **P** — pause · **M** — mute

Dock at **Depot Meridian** to refuel and sell cargo. Scoop free helium in
the upper clouds of **Zephyrus**. Mind the asteroid belt — rocks hurt.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files.

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning, palette, the Reach itself
- `game/src/random.js` — seeded random source
- `game/src/ship.js` — thrust, drift, fuel, hull, cargo
- `game/src/world.js` — the star system and the survey rules
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas drawing, HUD, screens
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|play|survey|complete`)
- `game/src/main.js` — boot and the game loop
- `shots.json` — the four screenshots and their scenes
