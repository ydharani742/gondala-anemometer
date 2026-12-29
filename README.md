# Gondola Anemometer

Single-screen mountain aerial tramway simulation built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas container, controls, and HUD readouts
├── css/
│   └── styles.css      # Layout, theme tokens, and responsive styling
├── js/
│   ├── config.js       # Shared constants, alpine color palette, terrain & tramway layout
│   ├── environment.js  # Terrain, station, tower, and sagged cable geometry helpers
│   ├── state.js        # Initial state factory and reset helper
│   ├── renderer.js     # HiDPI canvas sizing and layered 2D scene rendering
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   └── main.js         # Entry point, update/render wiring, and input handlers
└── README.md
```

## Running the Project

Open `index.html` directly in any modern browser, or serve the folder with a static HTTP server.

## Controls

- **Space** or **Pause / Resume** button: Toggle the simulation loop
- **R** or **Reset** button: Reset elapsed time, frame counter, and state

## Implemented Phases

- **Phase 1 — Core Structure**: Responsive HiDPI HTML5 `<canvas>`, decoupled `requestAnimationFrame` loop with clamped `dt`, FPS counter, and Pause/Reset controls.
- **Phase 2 — Mountain Environment**: Clear daytime alpine sky with subtle clouds and layered snow-capped peaks, sloped foreground terrain with conifers, `VALLEY` and `SUMMIT` terminals, three steel lattice tramway towers (`T1`–`T3`), and dual connecting cables (track and haul) with quadratic catenary sag.
