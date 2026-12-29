# Gondola Anemometer

Single-screen mountain aerial tramway simulation built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas stage, HUD overlay, menu & instructions
├── css/
│   └── styles.css      # Layout, theme tokens, HUD gauges, menu/guide cards
├── js/
│   ├── config.js       # Shared constants, palette, thresholds, terrain & levels
│   ├── environment.js  # Terrain, station, tower, and sagged cable geometry helpers
│   ├── state.js        # Initial state factory, zone helpers, and reset helpers
│   ├── renderer.js     # HiDPI canvas sizing and layered 2D scene rendering
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   ├── hud.js          # Live wind-gauge, rotor-angle, water, level & status HUD
│   ├── menu.js         # Main menu, instructions screen, and level selection controller
│   └── main.js         # Entry point, screen flow, telemetry update, and input
└── README.md
```

## Running the Project

Open `index.html` directly in any modern browser, or serve the folder with a static HTTP server.

## Controls

- **Main Menu**: Select a level (`Calm Valley`, `Ridge Crosswind`, or `Summit Gale`), click **Play**, or open **Instructions**.
- **Guide** (during play): Open the illustrated instructions overlay and return straight back to your run.
- **Space** or **Pause / Resume**: Toggle the simulation loop while playing
- **R** or **Reset**: Reset the current run
- **Esc** or **Menu**: Return to the previous screen / main menu

## Implemented Phases

- **Phase 1 — Core Structure**: Responsive HiDPI HTML5 `<canvas>`, decoupled `requestAnimationFrame` loop with clamped `dt`, FPS counter, and Pause/Reset controls.
- **Phase 2 — Mountain Environment**: Clear daytime alpine sky, layered snow-capped peaks, sloped foreground terrain with conifers, `VALLEY` and `SUMMIT` terminals, three steel lattice tramway towers (`T1`–`T3`), and dual connecting cables with catenary sag.
- **Phase 3 — Main Menu**: Translucent overlay menu over the live animated tramway backdrop with game title, **Play** button, **Instructions** link, and interactive 3-level selection with live preview.
- **Phase 4 — Instruction Screen**: Illustrated 2×2 field manual explaining how to adjust rotor angles, read wind gauge bands, manage water ballast, and control cable sway.
- **Phase 5 — Game HUD**: Translucent top telemetry bar displaying a live semicircular wind-speed gauge (with gust peak, direction arrow, and color zones), tilting rotor angle indicator, water ballast tank meter with optimal band, current level card, and live game status with elapsed clock.
