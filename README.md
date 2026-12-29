# Gondola Anemometer

Single-screen mountain aerial tramway simulation built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas stage, main menu & illustrated instructions
├── css/
│   └── styles.css      # Layout, theme tokens, menu/guide cards, and responsive styling
├── js/
│   ├── config.js       # Shared constants, palette, terrain/tramway layout, and levels
│   ├── environment.js  # Terrain, station, tower, and sagged cable geometry helpers
│   ├── state.js        # Initial state factory, level lookup, and reset helpers
│   ├── renderer.js     # HiDPI canvas sizing and layered 2D scene rendering
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   ├── menu.js         # Main menu, instructions screen, and level selection controller
│   └── main.js         # Entry point, screen flow, update/render wiring, and input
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
- **Phase 4 — Instruction Screen**: Illustrated 2×2 field manual explaining how to adjust rotor angles, read wind gauge bands, manage water ballast, and control cable sway — accessible from both the main menu and mid-run via **Guide**.
