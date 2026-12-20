# Skyward Vale

An original offline flight game in plain HTML, CSS and JavaScript. Open
`game/index.html` in a desktop browser: no build step, no libraries, no
network requests and no external assets. Everything on screen, from the
propeller aircraft to the river, lake, coast, fields, village, runway and
snow-capped mountains, is drawn procedurally on a Canvas 2D pseudo-3D scene.

You start airborne in chase view over the vale, with a full HUD: compass
tape, speed and altitude tapes, throttle and fuel bars, vertical speed,
mission card with a bearing arrow, and a live minimap. Press C for the
cockpit, with window pillars, nose cowling, yoke and six working gauges
(airspeed, attitude, altitude, throttle, fuel and gear state).

## Controls

- W / Up: climb. S / Down: descend.
- A, D / Left, Right: bank and turn. Banking is how you turn, and the
  whole horizon rolls with the aircraft.
- Shift or +: throttle up. Ctrl or -: throttle down.
- Hold the mouse button and move: steer with the mouse.
- Space: drop cargo (parachute crate, lead the target).
- G: landing gear up or down. C: chase or cockpit view.
- P: pause. R: reset the sortie. H: help overlay.

Flight feel: throttle discipline matters, climbing bleeds speed, diving
gains it, slow flight stalls and sinks, turns tighten with bank and speed,
and landings are graded gentle, firm or a crash from descent rate, speed,
bank, gear and runway alignment.

## Missions

1. Ring Runner: thread five gold rings over the vale.
2. River Run: stay low through three checkpoints along the river.
3. Cargo Drop: drop a crate onto the orange target field, bonus for
   accuracy, three crates aboard.
4. Mountain Pass: climb east and clear three high rings by the peaks.
5. Bring Her Home: land gently on runway 36, gear down, wings level.

Score accumulates across the ladder, and finishing all five opens free
flight over the vale.

## Source layout

- `game/index.html`: page shell and script order.
- `game/style.css`: full-window stage styling.
- `game/js/world.js`: deterministic terrain data, field colours and the
  camera projector.
- `game/js/aircraft.js`: flight model, chase-view aircraft and cockpit shell.
- `game/js/missions.js`: mission ladder, cargo physics and landing grading.
- `game/js/hud.js`: compass, tapes, mission card, minimap and gauges.
- `game/js/main.js`: input, scene rendering, demo scenes and the game loop.
- `main.ts`: bounty hand-in program; copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

## Demo and screenshot scenes

Append a query to `game/index.html` to start in a staged scene with gentle
autopilot, for screenshots:

- `?shot=chase&seed=1` or `?demo=1&scene=chase`: chase view over the vale.
- `?shot=cockpit&seed=1`: cockpit view with gauges.
- `?shot=mission&seed=1` (also `?shot=play`): approaching the first ring.
- `?shot=landing&seed=1` (also `?shot=end`): final approach to runway 36.
- `?shot=start` maps to the chase scene. `seed` reseeds clouds, trees and
  the village. `hud=0` hides the HUD; it is on by default.

`shots.json` lists the four screenshot scenes used for the entry.

## Licence

MIT. See `LICENSE`.
