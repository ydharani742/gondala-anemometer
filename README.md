# Gondola Anemometer

Single-screen mountain aerial tramway simulation built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas stage, HUD overlay, menu & instructions
├── css/
│   └── styles.css      # Layout, theme tokens, HUD gauges & slider, menu/guide cards
├── js/
│   ├── config.js       # Shared constants, palette, thresholds, rotors & levels
│   ├── environment.js  # Terrain, station, tower, and sagged cable geometry helpers
│   ├── rotors.js       # Per-tower cup-rotor physics, angle limits & hit-testing
│   ├── state.js        # Initial state factory, zone helpers, and reset helpers
│   ├── renderer.js     # HiDPI canvas sizing, tramway scene & 3-cup rotor rendering
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   ├── hud.js          # Live wind-gauge, rotor slider/controls, water & status HUD
│   ├── menu.js         # Main menu, instructions screen, and level selection controller
│   └── main.js         # Entry point, screen flow, keyboard/mouse input & telemetry
└── README.md
```

## Running the Project

Open `index.html` directly in any modern browser, or serve the folder with a static HTTP server.

## Controls

- **Main Menu**: Select a level (`Calm Valley`, `Ridge Crosswind`, or `Summit Gale`), click **Play**, or open **Instructions**.
- **Select Sheave Rotor**: Click a tower rotor (`T1`, `T2`, `T3`) on the canvas, press **`1`/`2`/`3`** or **`Tab`**, or click the **T1 / T2 / T3** pills in the HUD.
- **Adjust Rotor Angle** (clamped strictly to **`-60°` … `+60°`**):
  - **Keyboard**: Hold **`A`/`D`**, **`Q`/`E`**, or **`←`/`→`** (hold **`Shift`** for fine precision); **`0`** or **`C`** centers to `0°`; **`Home`** / **`End`** jump to `−60°` / `+60°`.
  - **Mouse**: Drag horizontally on a tower rotor (`Shift` for fine precision), scroll the **mouse wheel** (`Shift` for larger steps), **double-click** a rotor to reset to `0°`, or use the HUD **range slider**, **`−`/`+`** buttons, and **`0°`** button.
- **Guide** (during play): Open the illustrated instructions overlay and return straight back to your run.
- **Space** or **Pause / Resume**: Toggle the simulation loop while playing (angles remain adjustable while paused).
- **R** or **Reset**: Reset the current run.
- **Esc** or **Menu**: Return to the previous screen / main menu.

## Implemented Phases

- **Phase 1 — Core Structure**: Responsive HiDPI HTML5 `<canvas>`, decoupled `requestAnimationFrame` loop with clamped `dt`, FPS counter, and Pause/Reset controls.
- **Phase 2 — Mountain Environment**: Clear daytime alpine sky, layered snow-capped peaks, sloped foreground terrain with conifers, `VALLEY` and `SUMMIT` terminals, three steel lattice tramway towers (`T1`–`T3`), and dual connecting cables with catenary sag.
- **Phase 3 — Main Menu**: Translucent overlay menu over the live animated tramway backdrop with game title, **Play** button, **Instructions** link, and interactive 3-level selection.
- **Phase 4 — Instruction Screen**: Illustrated 2×2 field manual explaining how to adjust rotor angles, read wind gauge bands, manage water ballast, and control cable sway.
- **Phase 5 — Game HUD**: Translucent top telemetry bar displaying a live semicircular wind-speed gauge, tilting rotor angle indicator, water ballast tank meter, current level, and game status with elapsed clock.
- **Phase 6 — Anemometer Rotors**: Adjustable 3-cup anemometer rotors mounted on each tower's cable-sheave mechanism (`T1`–`T3`) with 3D perspective cup rendering, red index cup, tilt protractor arc, efficiency bar, and angle-driven rotation speeds.
- **Phase 7 — Rotor Angle Controls**: Full keyboard and mouse angle control suite (drag, wheel, double-click, range slider, nudge/center buttons, `A`/`D`/`Q`/`E`/`←`/`→`, `Shift` fine mode, `0`/`C`, `Home`/`End`) routed through a single limit-clamping helper with visual `-60°`/`+60°` limit stops and `LIMIT` HUD feedback.
