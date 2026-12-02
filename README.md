# Harbour Hairpins

[![make.fun bounty](https://img.shields.io/badge/make.fun-best--racing--game-17c3b2)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D night street-circuit racer through a container harbour. Brake
early for the hairpins, drift the corners, and hold off three rubber-banding
rivals over 3 laps. Built for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server, e.g. `python3 -m http.server` inside `game/`, and visit
http://localhost:8000). No build step, no network requests, vanilla JS + Canvas 2D.

- **↑/W** throttle · **↓/S** brake/reverse · **←/→** steer · **SPACE** handbrake
- **R** restart · **M** mute · **Enter**/click to start

## The game

- **The track:** a container-terminal street circuit with two tight hairpins,
  an S-curve and a long start straight — a shape you recognise from one
  screenshot. Red/white kerbs mark the heavy braking zones.
- **The field:** 4 cars with different silhouettes and handling. The rivals
  rubber-band to the player, so the field stays close for the whole race.
- **The feel:** drift slides leave skid marks and throw sparks, scraping the
  edge throws more, speed lines kick in at full throttle, and the race starts
  under three red countdown lights.
- **The HUD:** lap counter, position, best lap, race time, a big speed readout
  and a live minimap — all off the road, with the checkered finish gantry
  across the start straight.

## Structure

| File | Job |
| --- | --- |
| `game/src/config.js` | All tunables: circuit, cars, physics, AI |
| `game/src/track.js` | Circuit geometry: Catmull-Rom loop, nearest sample, curvature |
| `game/src/car.js` | One car's physics: throttle, braking, steering, drift |
| `game/src/ai.js` | Rival drivers: racing line, early braking, rubber-banding |
| `game/src/game.js` | Race state: countdown, laps, positions, finish, screenshot scenes |
| `game/src/render.js` | Everything drawn: harbour, track, cars, sparks, HUD, minimap |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/audio.js` | Synthesised sound (WebAudio, no audio files) |
| `game/src/main.js` | Bootstrap, game loop, `?shot=` scenes |

`main.ts` hands the game in: it copies `game/` and `screenshots/` to `/output`
and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
